'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { FrameType, dataFrame, decodeFrame, maxPayloadSize } from '@airdelivery/protocol/frames';
import { baseName, displayName, sanitizeRelativePath } from '@airdelivery/protocol/paths';
import { flattenFileList } from '@/utils/flattenFilelist';
import { generateThumbnail } from '@/lib/generateThumbnail';
import { hashBlob } from '@/lib/hash';
import { CRC32_INITIAL, crc32Hex, crc32Update } from '@/lib/crc32';
import { logger } from '@/lib/debug';
import {
  MEMORY_LIMIT,
  ReceiveTargetError,
  createReceiveTarget,
  type ReceiveTarget,
} from '@/lib/receiveTarget';
import { sendWindowForRtt } from '@/lib/sendWindow';

const log = logger('transfer');

const PROGRESS_MS = 150;
const LOW_WATER = 2 * 1024 * 1024;
const WRITE_BATCH_BYTES = 4 * 1024 * 1024;
/** Smallest frame payload the sender will fall back to if messages are rejected. */
const MIN_CHUNK_BYTES = 16 * 1024;
/** A data channel that stays full this long is treated as a real failure. */
const SEND_RETRY_LIMIT_MS = 30_000;
/** Give up waiting for a peer resume after this long so a stalled peer cannot
 * freeze the transfer forever; the send window still throttles the send rate. */
const REMOTE_PAUSE_LIMIT_MS = 60_000;
/**
 * How long the sender waits for the receiver's confirmation. The receiver only
 * acks after writing and verifying every byte, which on a slow link can be
 * minutes after the last frame was queued.
 */
const RECEIVE_ACK_TIMEOUT_MS = 10 * 60_000;
/**
 * Older builds do not advertise confirmation support. Wait this long for a
 * peer to say it can ack before completing the old way, so a mixed-version
 * transfer does not appear stuck in "Finishing".
 */
const ACK_CAPABILITY_GRACE_MS = 3_000;
/** A receive that sees no data for this long is treated as a stalled transfer. */
const RECEIVE_STALL_MS = 60_000;
const STALL_CHECK_MS = 5_000;
/**
 * How long a completed receive waits for the sender's digest. The sender hashes
 * in a worker that can start slowly, and an intact file must not be finalized
 * as "unverified" (or rejected) just because the digest is a few seconds late.
 */
const RECEIVE_DIGEST_TIMEOUT_MS = 30_000;
/**
 * Ask the sender to pause once this many received bytes are waiting for disk
 * writes, then resume when the backlog drains. Without this a slow receiver
 * would buffer the whole file in memory.
 */
const RECEIVE_BACKLOG_HIGH = 24 * 1024 * 1024;
const RECEIVE_BACKLOG_LOW = 6 * 1024 * 1024;
const MAX_ORPHAN_FRAMES = 64;
const MAX_ORPHAN_BYTES = 32 * 1024 * 1024;
const MAX_THUMBNAIL_LENGTH = 32 * 1024;

function safeThumbnail(value: unknown): string | undefined {
  if (
    typeof value !== 'string' ||
    value.length > MAX_THUMBNAIL_LENGTH ||
    !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    return undefined;
  }

  return value;
}

export type TransferStatus =
  | 'queued'
  | 'sending'
  /** Every byte is queued; waiting for the receiver to write and verify them. */
  | 'finishing'
  | 'paused'
  | 'done'
  | 'error'
  | 'canceled'
  | 'receiving';

export type SendTransfer = {
  type: 'send';
  file: File;
  transferId: string;
  streamId: number;
  directoryPath: string;
  name: string;
  progress: number;
  speedBps: number;
  status: TransferStatus;
  thumbnail?: string;
  error?: string;
};

export type RecvTransfer = {
  type: 'receive';
  transferId: string;
  streamId: number;
  directoryPath: string;
  name: string;
  size: number;
  received: number;
  progress: number;
  status: TransferStatus;
  thumbnail?: string;
  blobUrl?: string;
  downloaded?: boolean;
  verified?: boolean;
  /** Which digest confirmed the bytes. */
  verifiedBy?: 'blake3' | 'crc32' | 'sha256';
  error?: string;
  savedToFolder?: boolean;
};

type Meta = {
  totalSent: number;
  totalReceived: number;
  sendSpeedBps: number;
  receiveSpeedBps: number;
};

type SendAck = { ok: boolean; error?: string; unconfirmed?: boolean };

type SendControl = {
  paused: boolean;
  canceled: boolean;
  /** Why the receiver canceled, so the sender can show the real reason. */
  cancelReason?: string;
  autoPaused?: boolean;
  pausePromise?: Promise<void>;
  resume?: () => void;
  /** Set when the receiver's write queue is full and it asked us to back off. */
  remotePaused?: boolean;
  remoteWaiters: Set<() => void>;
  /** True once the receiver says it will confirm a completed file. */
  ackSupported?: boolean;
  /** Called when a late `ready` arrives after the sender started waiting. */
  ackStart?: () => void;
  /** Resolves a pending `done` with the receiver's verdict. */
  ackResolve?: (ack: SendAck) => void;
};

type Incoming = {
  transferId: string;
  streamId: number;
  size: number;
  received: number;
  expectedOffset: number;
  directoryPath: string;
  thumbnail?: string;
  target: ReceiveTarget | null;
  queue: Uint8Array[];
  /** Bytes sitting in `queue`, not yet handed to the writer. */
  queuedBytes: number;
  /** True while we have asked the sender to pause for backpressure. */
  senderPaused: boolean;
  /** True while the sending device has paused the transfer itself. */
  paused: boolean;
  writing: boolean;
  expectedHash?: string;
  expectedCrc32?: string;
  /** True when the sender said it will deliver BLAKE3/CRC32 digests. */
  expectsDigest: boolean;
  /**
   * CRC32 of the bytes written to the target, computed here in plain JS while
   * they arrive. It never depends on the hash worker, so a BLAKE3 difference
   * between devices can always be cross-checked.
   */
  crc32State: number;
  /** When the last byte landed; bounds the wait for the sender's digest. */
  completedAt: number;
  doneReceived: boolean;
  finalized: boolean;
  lastProgress: number;
  /** Last time a data frame arrived, used by the stall watchdog. */
  lastActivity: number;
  /** Last time a verbose progress snapshot was written to the log. */
  lastStats: number;
  error?: string;
};

class CanceledError extends Error {
  constructor() {
    super('Canceled');
    this.name = 'CanceledError';
  }
}

function randomStreamId(): number {
  const value = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
  return value || 1;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** True when the browser rejected a message because it is larger than allowed. */
function isMessageTooLarge(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /too (?:big|large)|message size|maxmessagesize|exceeds/i.test(message);
}

function describeError(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

async function waitForDrain(channel: RTCDataChannel, highWater: number): Promise<void> {
  // Refill as soon as the queue is three-quarters drained instead of letting
  // it fall to a quarter. For a file transfer, keeping the SCTP pipe busy
  // matters more than a few MB of extra latency.
  const lowWater = Math.max(2 * 1024 * 1024, Math.floor(highWater * 0.75));

  while (channel.readyState === 'open' && channel.bufferedAmount > highWater) {
    channel.bufferedAmountLowThreshold = lowWater;

    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        channel.removeEventListener('bufferedamountlow', onLow);
        channel.removeEventListener('close', onClose);
        resolve();
      };
      const onLow = () => finish();
      const onClose = () => finish();
      // Wake up periodically too: some browsers miss the low-water event
      // under heavy SCTP load, and a lost event must never stall a transfer.
      const timer = setTimeout(finish, 50);
      channel.addEventListener('bufferedamountlow', onLow);
      channel.addEventListener('close', onClose);
    });
  }
}

/**
 * `send()` throws once the browser's own SCTP send queue is full (16 MB in
 * Chromium/Firefox). Waiting on `bufferedAmount` normally prevents that, but a
 * browser that reports an inaccurate `bufferedAmount` (or a very small queue)
 * would still fail a multi-gigabyte transfer. Retrying after a short wait keeps
 * a large file alive instead of marking it failed.
 */
async function sendWithRetry(
  channel: RTCDataChannel,
  frame: ArrayBuffer,
  highWater: number,
  onRetry: (error: unknown) => void,
): Promise<void> {
  const started = Date.now();

  for (;;) {
    await waitForDrain(channel, highWater);
    if (channel.readyState !== 'open') throw new Error('Connection closed');

    try {
      channel.send(frame);
      return;
    } catch (error) {
      if (isMessageTooLarge(error)) throw error;

      onRetry(error);
      if (Date.now() - started > SEND_RETRY_LIMIT_MS) {
        throw new Error(
          `The data channel send queue stayed full for ${Math.round(
            (Date.now() - started) / 1000,
          )}s (buffered ${channel.bufferedAmount} bytes).`,
          { cause: error },
        );
      }

      await sleep(100);
    }
  }
}

/** Wait while the receiver has asked us to pause for backpressure. */
async function waitForRemoteResume(control: SendControl, channel: RTCDataChannel): Promise<void> {
  const started = Date.now();

  while (control.remotePaused) {
    if (control.canceled) throw new CanceledError();
    if (channel.readyState !== 'open') throw new Error('Connection closed');

    if (Date.now() - started > REMOTE_PAUSE_LIMIT_MS) {
      log.warn('Receiver never resumed; continuing with the local send window', {
        pausedForMs: Date.now() - started,
        bufferedAmount: channel.bufferedAmount,
      });
      control.remotePaused = false;
      for (const wake of control.remoteWaiters) wake();
      control.remoteWaiters.clear();
      return;
    }

    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        control.remoteWaiters.delete(finish);
        resolve();
      };
      const timer = setTimeout(finish, 250);
      control.remoteWaiters.add(finish);
    });
  }
}

/**
 * Wait for the receiver to confirm it wrote and verified the file.
 *
 * The timeout is a safety net only: the sender has queued every byte, but the
 * receiver may legitimately need a while to drain a slow link and hash a large
 * file. A closed channel or a cancel resolves the wait immediately.
 */
function waitForAck(control: SendControl): Promise<SendAck> {
  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = (ack: SendAck) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      control.ackResolve = undefined;
      control.ackStart = undefined;
      resolve(ack);
    };

    const startFullTimeout = () => {
      if (settled) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        log.warn('No receiver confirmation; marking the send complete anyway');
        finish({ ok: true, unconfirmed: true });
      }, RECEIVE_ACK_TIMEOUT_MS);
    };

    if (control.ackSupported) {
      startFullTimeout();
    } else {
      // No `ready` yet: an older build never sends one. Give the receiver a
      // moment to advertise support, then complete the way older builds did.
      timer = setTimeout(() => {
        log.warn('Peer did not advertise confirmation; completing without an ack');
        finish({ ok: true, unconfirmed: true });
      }, ACK_CAPABILITY_GRACE_MS);
    }

    control.ackStart = startFullTimeout;
    control.ackResolve = finish;
    if (control.canceled) finish({ ok: false, error: control.cancelReason ?? 'Canceled' });
  });
}

function clickDownload(url: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function useFileTransfer(
  dataChannel: RTCDataChannel | null,
  controlChannel: RTCDataChannel | null,
  options: { onConnectionLost?: () => void; rttMs?: number } = {},
) {
  const { onConnectionLost, rttMs } = options;
  const [queue, setQueue] = useState<SendTransfer[]>([]);
  const [recvQueue, setRecvQueue] = useState<RecvTransfer[]>([]);
  const [autoDownload, setAutoDownload] = useState(false);
  const [channelReady, setChannelReady] = useState(false);
  const [meta, setMeta] = useState<Meta>({
    totalSent: 0,
    totalReceived: 0,
    sendSpeedBps: 0,
    receiveSpeedBps: 0,
  });

  const dataRef = useRef<RTCDataChannel | null>(null);
  const controlRef = useRef<RTCDataChannel | null>(null);
  const autoDownloadRef = useRef(false);
  const statsRef = useRef({
    sent: 0,
    received: 0,
    sentWindow: 0,
    receivedWindow: 0,
  });

  const controls = useRef<Map<string, SendControl>>(new Map());
  const incoming = useRef<Map<number, Incoming>>(new Map());
  /** Digests that raced ahead of the file header on the control channel. */
  const earlyDigests = useRef<Map<string, { hash?: string; crc32?: string; done?: boolean }>>(
    new Map(),
  );
  const orphanFrames = useRef<Map<number, Uint8Array[]>>(new Map());
  const orphanBytes = useRef<Map<number, number>>(new Map());
  const orphanOverflow = useRef<Set<number>>(new Set());
  const activeTransfer = useRef<string | null>(null);
  const usedStreamIds = useRef<Set<number>>(new Set());
  const handleMessageRef = useRef<(event: MessageEvent) => void>(() => undefined);
  const onConnectionLostRef = useRef(onConnectionLost);
  const highWaterRef = useRef(sendWindowForRtt(rttMs));

  highWaterRef.current = sendWindowForRtt(rttMs);
  dataRef.current = dataChannel;
  controlRef.current = controlChannel;
  autoDownloadRef.current = autoDownload;
  onConnectionLostRef.current = onConnectionLost;

  useEffect(() => {
    const timer = setInterval(() => {
      setMeta({
        totalSent: statsRef.current.sent,
        totalReceived: statsRef.current.received,
        sendSpeedBps: statsRef.current.sentWindow,
        receiveSpeedBps: statsRef.current.receivedWindow,
      });
      statsRef.current.sentWindow = 0;
      statsRef.current.receivedWindow = 0;
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const sendControl = useCallback((message: unknown): boolean => {
    const control = controlRef.current;
    const data = dataRef.current;
    const channel = control?.readyState === 'open' ? control : data;
    if (!channel || channel.readyState !== 'open') return false;
    try {
      channel.send(JSON.stringify(message));
      return true;
    } catch {
      return false;
    }
  }, []);

  const updateSend = useCallback((transferId: string, patch: Partial<SendTransfer>) => {
    setQueue((items) =>
      items.map((item) => (item.transferId === transferId ? { ...item, ...patch } : item)),
    );
  }, []);

  const updateRecv = useCallback((transferId: string, patch: Partial<RecvTransfer>) => {
    setRecvQueue((items) =>
      items.map((item) => (item.transferId === transferId ? { ...item, ...patch } : item)),
    );
  }, []);

  const sendOne = useCallback(
    async (item: SendTransfer) => {
      const channel = dataRef.current;
      if (!channel || channel.readyState !== 'open') throw new Error('Connection closed');

      const control = controls.current.get(item.transferId);
      if (!control) throw new Error('Missing transfer control');

      const advertised =
        (
          channel as RTCDataChannel & {
            maxMessageSize?: number;
            __airdeliveryMaxMessageSize?: number;
          }
        ).__airdeliveryMaxMessageSize ||
        (channel as RTCDataChannel & { maxMessageSize?: number }).maxMessageSize ||
        64 * 1024;
      let chunkSize = maxPayloadSize(advertised);
      const digestPromise = hashBlob(item.file);

      // Publish the digest as soon as it is ready. Hashing in a worker can take
      // longer than a small transfer, and a digest that only arrives with
      // `done` (after the last byte) would reach the receiver late.
      void digestPromise.then((digest) => {
        if (!digest.hash && !digest.crc32) return;
        sendControl({
          type: 'hash',
          transferId: item.transferId,
          hash: digest.hash,
          crc32: digest.crc32,
          size: item.file.size,
        });
      });

      log.info('Send start', {
        transferId: item.transferId,
        name: item.name,
        size: item.file.size,
        chunkSize,
        advertisedMaxMessage: advertised,
        sendWindow: highWaterRef.current,
      });

      sendControl({
        type: 'init',
        transferId: item.transferId,
        streamId: item.streamId,
        directoryPath: item.directoryPath,
        name: item.name,
        size: item.file.size,
        thumbnail: item.thumbnail,
        // Tells a current receiver to expect a digest, so it waits for
        // verification instead of finalizing as soon as the last byte lands.
        hashing: true,
      });

      let offset = 0;
      let seq = 0;
      let lastProgress = 0;
      let lastStats = Date.now();
      let retries = 0;
      const startedAt = Date.now();
      const reader = item.file.stream().getReader();

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value || value.byteLength === 0) continue;

          let cursor = 0;
          while (cursor < value.byteLength) {
            if (control.canceled) throw new CanceledError();

            if (control.paused) {
              sendControl({ type: 'pause', transferId: item.transferId });
              await control.pausePromise;
              sendControl({ type: 'resume', transferId: item.transferId });
              if (control.canceled) throw new CanceledError();
            }

            await waitForDrain(channel, highWaterRef.current);
            if (channel.readyState !== 'open') throw new Error('Connection closed');

            if (control.remotePaused) {
              log.debug('Pausing send at receiver request', {
                transferId: item.transferId,
                sent: offset,
                bufferedAmount: channel.bufferedAmount,
              });
              await waitForRemoteResume(control, channel);
              if (control.canceled) throw new CanceledError();
              continue;
            }

            const end = Math.min(cursor + chunkSize, value.byteLength);
            const payload = value.subarray(cursor, end);
            const frame = dataFrame(item.streamId, seq, offset, payload);

            try {
              await sendWithRetry(
                channel,
                frame.buffer as ArrayBuffer,
                highWaterRef.current,
                () => retries++,
              );
            } catch (error) {
              if (isMessageTooLarge(error) && chunkSize > MIN_CHUNK_BYTES) {
                chunkSize = Math.max(MIN_CHUNK_BYTES, Math.floor(chunkSize / 2));
                log.warn('Data channel rejected a frame as too large; retrying smaller', {
                  transferId: item.transferId,
                  chunkSize,
                  error: describeError(error),
                });
                continue;
              }
              throw error;
            }

            seq += 1;
            cursor = end;
            offset += payload.byteLength;
            statsRef.current.sent += payload.byteLength;
            statsRef.current.sentWindow += payload.byteLength;

            const now = Date.now();
            if (now - lastProgress > PROGRESS_MS || offset === item.file.size) {
              lastProgress = now;
              updateSend(item.transferId, {
                progress: Math.round((offset / item.file.size) * 100),
                status: 'sending',
              });
            }

            if (now - lastStats > 2000) {
              lastStats = now;
              log.debug('Send progress', {
                transferId: item.transferId,
                sent: offset,
                size: item.file.size,
                chunkSize,
                bufferedAmount: channel.bufferedAmount,
                sendWindow: highWaterRef.current,
                retries,
              });
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      log.info('All bytes queued; hashing to verify', {
        transferId: item.transferId,
        sent: offset,
        expected: item.file.size,
        elapsedMs: Date.now() - startedAt,
        retries,
      });

      const digest = await digestPromise;
      if (control.canceled) throw new CanceledError();

      // `done` only means every byte has been handed to the browser's SCTP
      // queue — not that it reached the other device. Keep the file in
      // `finishing` until the receiver confirms it wrote and verified it.
      if (
        !sendControl({
          type: 'done',
          transferId: item.transferId,
          hash: digest.hash,
          crc32: digest.crc32,
          size: item.file.size,
        })
      ) {
        throw new Error('Connection closed');
      }

      updateSend(item.transferId, { progress: 100, status: 'finishing' });
      log.info('Send queued; waiting for the receiver to confirm', {
        transferId: item.transferId,
        hash: digest.hash ? 'ok' : 'unavailable',
        crc32: digest.crc32 ?? 'unavailable',
        bufferedAmount: channel.bufferedAmount,
      });

      const confirmed = await waitForAck(control);
      if (control.canceled) throw new CanceledError();
      if (!confirmed.ok) {
        throw new Error(confirmed.error ?? 'The receiver rejected the file.');
      }
      if (confirmed.unconfirmed) {
        log.warn('Send completed without receiver confirmation', {
          transferId: item.transferId,
          note: 'The other device may be on an older build.',
        });
      }

      updateSend(item.transferId, { progress: 100, status: 'done', speedBps: 0 });
      log.info('Send complete', {
        transferId: item.transferId,
        hash: digest.hash ? 'ok' : 'unavailable',
        crc32: digest.crc32 ?? 'unavailable',
      });
    },
    [sendControl, updateSend],
  );

  const markSendError = useCallback(
    (item: SendTransfer, error: unknown) => {
      if (error instanceof CanceledError) {
        const control = controls.current.get(item.transferId);
        if (control?.cancelReason) {
          log.warn('Send canceled by the receiver', {
            transferId: item.transferId,
            name: item.name,
            reason: control.cancelReason,
          });
          updateSend(item.transferId, { status: 'error', error: control.cancelReason });
          return;
        }

        log.info('Send canceled', { transferId: item.transferId, name: item.name });
        updateSend(item.transferId, { status: 'canceled' });
        return;
      }

      const message = error instanceof Error ? error.message : 'Transfer failed';
      if (/closed/i.test(message)) {
        const control = controls.current.get(item.transferId);
        if (control) control.autoPaused = true;
        log.warn('Send paused: connection lost', {
          transferId: item.transferId,
          name: item.name,
          progress: item.progress,
          error,
        });
        updateSend(item.transferId, {
          status: 'paused',
          error: 'Connection lost — resume when ready.',
        });
        return;
      }

      log.error('Send failed', {
        transferId: item.transferId,
        name: item.name,
        size: item.file.size,
        progress: item.progress,
        error,
      });
      updateSend(item.transferId, { status: 'error', error: message });
    },
    [updateSend],
  );

  // RTCDataChannel is a mutable object: its identity does not change when it
  // opens. Track readiness explicitly so the queue starts on the open event.
  useEffect(() => {
    if (!dataChannel) {
      setChannelReady(false);
      return;
    }

    const update = () => setChannelReady(dataChannel.readyState === 'open');
    update();
    dataChannel.addEventListener('open', update);
    dataChannel.addEventListener('close', update);

    return () => {
      dataChannel.removeEventListener('open', update);
      dataChannel.removeEventListener('close', update);
    };
  }, [dataChannel]);

  // Sending queue: one file at a time keeps ordering and backpressure simple.
  useEffect(() => {
    const channel = dataChannel;
    if (!channel || !channelReady || channel.readyState !== 'open') return;
    if (activeTransfer.current) return;

    const next = queue.find((item) => {
      if (item.status !== 'queued') return false;
      const control = controls.current.get(item.transferId);
      return !control?.paused;
    });
    if (!next) return;

    activeTransfer.current = next.transferId;
    updateSend(next.transferId, { status: 'sending', error: undefined });

    void sendOne(next)
      .catch((error) => markSendError(next, error))
      .finally(() => {
        activeTransfer.current = null;
        setQueue((items) => [...items]);
      });
  }, [queue, dataChannel, channelReady, sendOne, markSendError, updateSend]);

  // A new channel means the WebRTC session recovered: restart auto-paused items.
  useEffect(() => {
    if (!dataChannel || dataChannel.readyState !== 'open') return;
    for (const control of controls.current.values()) {
      if (control.autoPaused) {
        control.autoPaused = false;
        control.paused = false;
      }
    }
    setQueue((items) =>
      items.map((item) =>
        item.status === 'paused' && !controls.current.get(item.transferId)?.paused
          ? { ...item, status: 'queued', error: undefined }
          : item,
      ),
    );
  }, [dataChannel]);

  const finalizeIncoming = useCallback(
    async (record: Incoming) => {
      if (record.finalized) return;
      if (!record.target) return;
      if (record.received < record.size) return;
      if (record.writing || record.queue.length > 0) return;

      record.finalized = true;
      const startedAt = Date.now();

      try {
        const result = await record.target.finalize();
        let verified: boolean | undefined;
        let verifiedBy: RecvTransfer['verifiedBy'];

        // The CRC32 is computed in plain JS while the bytes are written, so it
        // is always available and never depends on the hash worker. BLAKE3 is
        // still preferred, but a digest that differs between two devices (or a
        // worker that fails) can no longer turn an intact file into an error.
        const actualCrc32 = crc32Hex(record.crc32State);
        const source = result.source;
        let actualHash: string | undefined;

        if (record.expectedHash && source) {
          const digest = await hashBlob(source);
          actualHash = digest.hash;
        }

        if (record.expectedHash && actualHash) {
          if (actualHash === record.expectedHash) {
            verified = true;
            verifiedBy = 'blake3';
          } else if (record.expectedCrc32 && actualCrc32 === record.expectedCrc32) {
            // Same bytes, different digest: a hash implementation on one of the
            // devices produced a different value. The CRC proves the transfer.
            verified = true;
            verifiedBy = 'crc32';
            log.warn('BLAKE3 differed but CRC32 matched; the file is intact', {
              transferId: record.transferId,
              expected: record.expectedHash,
              actual: actualHash,
              crc32: actualCrc32,
            });
          } else if (!record.expectedCrc32) {
            // Peers from before the CRC32 cross-check may still be using the
            // legacy SHA-256 digest.
            const legacy = source ? await hashBlob(source, 'sha256') : {};
            if (legacy.hash && legacy.hash === record.expectedHash) {
              verified = true;
              verifiedBy = 'sha256';
              log.warn('Hash matched legacy SHA-256; the peer runs an older build', {
                transferId: record.transferId,
              });
            } else {
              verified = false;
            }
          } else {
            verified = false;
          }
        } else if (record.expectedCrc32) {
          // No BLAKE3 from either side (the worker failed or the sender could
          // not hash), but the transport CRC32 still proves the bytes landed.
          verified = actualCrc32 === record.expectedCrc32;
          if (verified) {
            verifiedBy = 'crc32';
            log.warn('Verified with the transport CRC32 only', {
              transferId: record.transferId,
              hash: record.expectedHash ? 'unavailable' : 'missing',
            });
          }
        } else {
          verified = undefined;
        }

        const failureMessage = 'Checksum mismatch — the file was corrupted in transit.';
        const failed = verified === false;
        updateRecv(record.transferId, {
          received: record.size,
          progress: 100,
          status: failed ? 'error' : 'done',
          error: failed ? failureMessage : undefined,
          verified,
          verifiedBy,
          blobUrl: result.url,
          downloaded: result.downloaded,
          savedToFolder: record.target.kind === 'fs',
        });

        // Tell the sender the bytes really landed. Without this it would mark
        // the file as sent as soon as its local SCTP queue accepted the last
        // frame, which can be megabytes before delivery.
        sendControl({
          type: 'ack',
          transferId: record.transferId,
          ok: !failed,
          verified: verified === true,
          error: failed ? failureMessage : undefined,
        });

        if (failed) {
          log.error('Receive checksum mismatch', {
            transferId: record.transferId,
            name: record.directoryPath,
            size: record.size,
            assembledSize: result.source?.size ?? null,
            target: record.target.kind,
            expectedHash: record.expectedHash,
            actualHash: actualHash ?? null,
            expectedCrc32: record.expectedCrc32 ?? null,
            actualCrc32: actualCrc32 ?? null,
            elapsedMs: Date.now() - startedAt,
          });
        } else {
          log.info('Receive complete', {
            transferId: record.transferId,
            name: record.directoryPath,
            size: record.size,
            assembledSize: result.source?.size ?? null,
            target: record.target.kind,
            verified,
            verifiedBy: verifiedBy ?? null,
            crc32: actualCrc32 ?? null,
            copiedToFolder: result.downloaded,
            elapsedMs: Date.now() - startedAt,
          });
        }

        if (!failed && result.url && autoDownloadRef.current) {
          clickDownload(result.url, record.directoryPath);
          updateRecv(record.transferId, { downloaded: true });
        }

        if (failed && result.url) URL.revokeObjectURL(result.url);
      } catch (error) {
        log.error('Could not finalize received file', {
          transferId: record.transferId,
          name: record.directoryPath,
          target: record.target.kind,
          error,
        });
        const message = error instanceof Error ? error.message : 'Could not finalize file';
        sendControl({
          type: 'ack',
          transferId: record.transferId,
          ok: false,
          error: message,
        });
        updateRecv(record.transferId, {
          status: 'error',
          error: message,
        });
      } finally {
        incoming.current.delete(record.streamId);
      }
    },
    [sendControl, updateRecv],
  );

  const pump = useCallback(
    async (record: Incoming) => {
      if (record.writing || !record.target) return;
      record.writing = true;

      const target = record.target;
      // Blob/memory writes are cheap and already copy; disk-backed targets do
      // better with fewer, larger writes.
      const batchWrites = target.kind !== 'memory';
      let pending: Uint8Array[] = [];
      let pendingBytes = 0;

      const bumpProgress = (queued = 0) => {
        const now = Date.now();
        if (now - record.lastProgress <= PROGRESS_MS) return;
        record.lastProgress = now;
        const received = Math.min(record.size, record.received + queued);
        updateRecv(record.transferId, {
          received,
          progress: Math.min(99, Math.round((received / record.size) * 100)),
          status: 'receiving',
        });

        // The counter lives on the record, not in this invocation: memory
        // receives drain and return in milliseconds, so a per-call timer would
        // never reach the snapshot interval.
        if (now - record.lastStats > 2000) {
          record.lastStats = now;
          log.debug('Receive progress', {
            transferId: record.transferId,
            received: record.received,
            pending: queued,
            size: record.size,
            queuedBytes: record.queuedBytes,
            target: target.kind,
            senderPaused: record.senderPaused,
          });
        }
      };

      const releaseBackpressure = () => {
        if (!record.senderPaused || record.queuedBytes > RECEIVE_BACKLOG_LOW) return;
        record.senderPaused = false;
        sendControl({ type: 'resume', transferId: record.transferId });
        log.info('Receiver backlog drained; asked sender to resume', {
          transferId: record.transferId,
          queuedBytes: record.queuedBytes,
          received: record.received,
        });
      };

      const commit = async (chunk: Uint8Array, bytes: number) => {
        await target.writer.write(chunk);
        // Track the CRC here, on the main thread, as the bytes are committed.
        // This is the only integrity check that cannot be affected by a broken
        // or stale hash worker.
        record.crc32State = crc32Update(record.crc32State, chunk);
        record.received += bytes;
        statsRef.current.received += bytes;
        statsRef.current.receivedWindow += bytes;
        bumpProgress();
        releaseBackpressure();
      };

      const flush = async () => {
        if (pendingBytes === 0) return;

        let chunk: Uint8Array;
        if (pending.length === 1) {
          chunk = pending[0]!;
        } else {
          chunk = new Uint8Array(pendingBytes);
          let cursor = 0;
          for (const part of pending) {
            chunk.set(part, cursor);
            cursor += part.byteLength;
          }
        }

        const bytes = pendingBytes;
        pending = [];
        pendingBytes = 0;
        await commit(chunk, bytes);
      };

      try {
        // Keep draining until the queue is genuinely empty. A frame can arrive
        // while a write is awaiting; that call returns early because `writing`
        // is set, so this loop is the only place that may pick it up.
        for (;;) {
          while (record.queue.length > 0) {
            const chunk = record.queue.shift();
            if (!chunk) continue;

            record.queuedBytes = Math.max(0, record.queuedBytes - chunk.byteLength);

            if (!batchWrites) {
              await commit(chunk, chunk.byteLength);
              continue;
            }

            pending.push(chunk);
            pendingBytes += chunk.byteLength;
            bumpProgress(pendingBytes);
            if (pendingBytes >= WRITE_BATCH_BYTES) await flush();
          }

          await flush();
          if (record.queue.length === 0) break;
        }
      } catch (error) {
        record.error = error instanceof Error ? error.message : 'Could not write file';
        log.error('Could not write received file', {
          transferId: record.transferId,
          name: record.directoryPath,
          target: target.kind,
          received: record.received,
          size: record.size,
          error,
        });
        updateRecv(record.transferId, { status: 'error', error: record.error });
        await target.abort().catch(() => undefined);
        incoming.current.delete(record.streamId);
        sendControl({ type: 'cancel', transferId: record.transferId, message: record.error });
        return;
      } finally {
        record.writing = false;
      }

      if (record.received >= record.size) {
        record.completedAt = record.completedAt || Date.now();
        if (record.doneReceived || record.expectedHash || !record.expectsDigest) {
          await finalizeIncoming(record);
        } else {
          // Hashing runs in a worker and can finish well after the last byte.
          // Hold the file open for the digest instead of finalizing unverified
          // (or rejecting it) — the watchdog below bounds the wait.
          log.debug('All bytes written; waiting for the sender digest', {
            transferId: record.transferId,
          });
        }
      }
    },
    [finalizeIncoming, sendControl, updateRecv],
  );

  const failIncoming = useCallback(
    (streamId: number, message: string, notifyPeer = true) => {
      const record = incoming.current.get(streamId);
      if (!record) return;
      record.error = message;
      log.error('Receive failed', {
        transferId: record.transferId,
        name: record.directoryPath,
        received: record.received,
        size: record.size,
        expectedOffset: record.expectedOffset,
        message,
      });
      void record.target?.abort().catch(() => undefined);
      updateRecv(record.transferId, { status: 'error', error: message });
      incoming.current.delete(streamId);
      if (notifyPeer) {
        sendControl({ type: 'cancel', transferId: record.transferId, message });
      }
    },
    [sendControl, updateRecv],
  );

  // The sender's `done` only says every byte was queued. Everything left is
  // already in the browser's SCTP queue, so no sender-side JavaScript is needed
  // to drain it — a long silence here means the tail is genuinely stuck. Before
  // `done`, a quiet sender may just be backgrounded; leave the receive alone so
  // it can resume.
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();

      for (const record of incoming.current.values()) {
        if (record.finalized) continue;

        if (record.received >= record.size) {
          // Complete, but the sender's digest has not shown up. Finalize
          // unverified once the wait is clearly not a slow hash.
          if (record.doneReceived || record.expectedHash) continue;
          if (!record.expectsDigest || !record.completedAt) continue;
          if (now - record.completedAt <= RECEIVE_DIGEST_TIMEOUT_MS) continue;

          log.warn('Sender digest never arrived; finalizing unverified', {
            transferId: record.transferId,
            waitedMs: now - record.completedAt,
          });
          void finalizeIncoming(record);
          continue;
        }

        if (!record.doneReceived) continue;
        if (record.senderPaused || record.paused) continue;
        if (now - record.lastActivity <= RECEIVE_STALL_MS) continue;

        log.error('Receive stalled', {
          transferId: record.transferId,
          received: record.received,
          size: record.size,
          idleMs: now - record.lastActivity,
        });
        failIncoming(
          record.streamId,
          `No data arrived for ${Math.round(RECEIVE_STALL_MS / 1000)}s — the transfer stalled.`,
        );
      }
    }, STALL_CHECK_MS);

    return () => clearInterval(timer);
  }, [failIncoming, finalizeIncoming]);

  const handleControl = useCallback(
    (message: Record<string, unknown>) => {
      const type = message.type;
      const transferId = message.transferId;
      if (typeof type !== 'string' || typeof transferId !== 'string' || transferId.length > 128)
        return;

      if (type === 'init') {
        const streamId = message.streamId;
        const size = message.size;
        const directoryPath = message.directoryPath;
        if (
          typeof streamId !== 'number' ||
          typeof size !== 'number' ||
          typeof directoryPath !== 'string'
        ) {
          log.warn('Ignoring malformed init message', message);
          return;
        }

        log.info('Receive start', {
          transferId,
          streamId,
          name: directoryPath,
          size,
          hasThumbnail: typeof message.thumbnail === 'string',
          expectsDigest: message.hashing === true,
        });

        if (orphanOverflow.current.has(streamId)) {
          // Data arrived before this header and the early buffer overflowed, so
          // the stream cannot be reassembled from byte zero. Tell the sender to
          // stop instead of failing later with a confusing offset error.
          orphanOverflow.current.delete(streamId);
          orphanFrames.current.delete(streamId);
          orphanBytes.current.delete(streamId);
          log.error('Early data overflowed before the file header arrived', {
            transferId,
            streamId,
            size,
          });
          sendControl({
            type: 'cancel',
            transferId,
            message: 'Incoming data arrived before the file header. Please send the file again.',
          });
          return;
        }

        const safePath = sanitizeRelativePath(directoryPath);
        if (!safePath) {
          log.error('Rejected unsafe receive path', { transferId, directoryPath });
          sendControl({ type: 'error', transferId, message: 'Unsafe file path rejected.' });
          return;
        }

        const thumbnail = safeThumbnail(message.thumbnail);
        const record: Incoming = {
          transferId,
          streamId,
          size,
          received: 0,
          expectedOffset: 0,
          directoryPath: safePath,
          thumbnail,
          target: null,
          queue: [],
          queuedBytes: 0,
          senderPaused: false,
          paused: false,
          writing: false,
          expectsDigest: message.hashing === true,
          crc32State: CRC32_INITIAL,
          completedAt: 0,
          doneReceived: false,
          finalized: false,
          lastProgress: 0,
          lastActivity: Date.now(),
          lastStats: Date.now(),
        };
        incoming.current.set(streamId, record);

        // The sender may publish its digest before the header reaches us (the
        // control and file channels are independent). Apply it so the file is
        // still verified.
        const earlyDigest = earlyDigests.current.get(transferId);
        if (earlyDigest) {
          if (earlyDigest.hash) record.expectedHash = earlyDigest.hash;
          if (earlyDigest.crc32) record.expectedCrc32 = earlyDigest.crc32;
          if (earlyDigest.done) record.doneReceived = true;
          earlyDigests.current.delete(transferId);
          log.debug('Applied digest that arrived before the file header', {
            transferId,
            hash: earlyDigest.hash ? 'present' : 'missing',
            crc32: earlyDigest.crc32 ?? 'missing',
          });
        }

        // Advertise that this build confirms completed files, so the sender
        // knows whether to wait for an `ack` or use the old behaviour.
        sendControl({ type: 'ready', transferId, streamId });

        // Data can beat the `init` message (the control and file channels are
        // independent). Queue those early frames immediately and advance the
        // expected offset so live frames that arrive while the target is being
        // created still validate and append in the right order.
        const early = orphanFrames.current.get(streamId);
        if (early) {
          const earlyBytes = orphanBytes.current.get(streamId) ?? 0;
          for (const frame of early) record.queue.push(frame);
          record.queuedBytes = earlyBytes;
          record.expectedOffset = earlyBytes;
          orphanFrames.current.delete(streamId);
          orphanBytes.current.delete(streamId);
          log.debug('Replaying early frames', {
            transferId,
            frames: early.length,
            bytes: earlyBytes,
          });
        }

        setRecvQueue((items) =>
          items.some((item) => item.transferId === transferId)
            ? items
            : [
                ...items,
                {
                  type: 'receive',
                  transferId,
                  streamId,
                  directoryPath: safePath,
                  name: displayName(safePath),
                  size,
                  received: 0,
                  progress: 0,
                  status: 'receiving',
                  thumbnail,
                },
              ],
        );

        void createReceiveTarget(safePath, size)
          .then((target) => {
            record.target = target;
            log.info('Receive target ready', {
              transferId,
              target: target.kind,
              path: target.directoryPath,
              size,
              queuedBytes: record.queuedBytes,
            });
            void pump(record);
          })
          .catch((error) => {
            const message =
              error instanceof ReceiveTargetError
                ? error.message
                : 'Could not prepare local storage for this file.';
            log.error('Could not create a receive target', {
              transferId,
              name: safePath,
              size,
              error,
            });
            failIncoming(streamId, message);
          });
        return;
      }

      if (type === 'done' || type === 'hash') {
        const hash = typeof message.hash === 'string' ? message.hash : undefined;
        const crc32 = typeof message.crc32 === 'string' ? message.crc32 : undefined;
        let matched = false;
        for (const record of incoming.current.values()) {
          if (record.transferId !== transferId) continue;
          matched = true;
          if (hash) record.expectedHash = hash;
          if (crc32) record.expectedCrc32 = crc32;
          if (type === 'done') record.doneReceived = true;
          log.debug('Receive control', {
            transferId,
            type,
            hash: hash ? 'present' : 'missing',
            crc32: crc32 ?? 'missing',
            received: record.received,
            size: record.size,
          });
          if (record.received >= record.size) void finalizeIncoming(record);
        }

        if (!matched) {
          // The digest can overtake the `init` header because control and file
          // messages share no ordering. Hold it until the header arrives.
          const held = earlyDigests.current.get(transferId) ?? {};
          if (hash) held.hash = hash;
          if (crc32) held.crc32 = crc32;
          if (type === 'done') held.done = true;
          if (earlyDigests.current.size >= 32 && !earlyDigests.current.has(transferId)) {
            earlyDigests.current.clear();
          }
          earlyDigests.current.set(transferId, held);
          log.debug('Digest arrived before the file header', {
            transferId,
            type,
            hash: hash ? 'present' : 'missing',
            crc32: crc32 ?? 'missing',
          });
        }
        return;
      }

      if (type === 'ready') {
        const control = controls.current.get(transferId);
        if (!control) return;
        control.ackSupported = true;
        control.ackStart?.();
        return;
      }

      if (type === 'ack') {
        const control = controls.current.get(transferId);
        if (!control) return;

        const ok = message.ok !== false;
        const error =
          typeof message.error === 'string' && message.error.length <= 300
            ? message.error
            : undefined;

        if (control.canceled) {
          control.ackResolve?.({ ok: false, error: control.cancelReason ?? 'Canceled' });
          return;
        }

        if (ok) {
          log.info('Receiver confirmed the file', {
            transferId,
            verified: message.verified === true,
          });
          updateSend(transferId, {
            progress: 100,
            status: 'done',
            speedBps: 0,
            error: undefined,
          });
        } else {
          log.error('Receiver rejected the file', { transferId, error });
          updateSend(transferId, {
            status: 'error',
            error: error ?? 'The receiver rejected the file.',
          });
        }

        control.ackResolve?.({ ok, error });
        return;
      }

      if (type === 'pause') {
        const control = controls.current.get(transferId);
        if (control && !control.remotePaused) {
          control.remotePaused = true;
          log.info('Receiver asked to pause (write backlog)', {
            transferId,
            bufferedAmount: dataRef.current?.bufferedAmount,
          });
        }
        for (const record of incoming.current.values()) {
          if (record.transferId === transferId) record.paused = true;
        }
        updateRecv(transferId, { status: 'paused' });
        return;
      }

      if (type === 'resume') {
        const control = controls.current.get(transferId);
        if (control?.remotePaused) {
          control.remotePaused = false;
          for (const wake of control.remoteWaiters) wake();
          control.remoteWaiters.clear();
          log.info('Receiver asked to resume', { transferId });
        }
        for (const record of incoming.current.values()) {
          if (record.transferId === transferId) record.paused = false;
        }
        updateRecv(transferId, { status: 'receiving' });
        return;
      }

      if (type === 'cancel') {
        const reason = typeof message.message === 'string' ? message.message : undefined;
        log.warn('Remote canceled the transfer', { transferId, reason });

        for (const record of incoming.current.values()) {
          if (record.transferId !== transferId) continue;
          void record.target?.abort().catch(() => undefined);
          incoming.current.delete(record.streamId);
          updateRecv(transferId, { status: 'canceled' });
        }

        const control = controls.current.get(transferId);
        if (control) {
          control.canceled = true;
          control.cancelReason = reason;
          control.resume?.();
          control.pausePromise = undefined;
          control.resume = undefined;
          control.remotePaused = false;
          for (const wake of control.remoteWaiters) wake();
          control.remoteWaiters.clear();
          control.ackResolve?.({ ok: false, error: reason ?? 'The receiver canceled the file.' });
        }
        updateSend(
          transferId,
          reason ? { status: 'error', error: reason } : { status: 'canceled' },
        );
        return;
      }

      if (type === 'error') {
        const text = typeof message.message === 'string' ? message.message : 'Remote error';
        log.error('Remote reported an error', { transferId, message: text });
        updateRecv(transferId, { status: 'error', error: text });
        updateSend(transferId, { status: 'error', error: text });

        // Stop pushing bytes at a peer that already rejected the file.
        const control = controls.current.get(transferId);
        if (control) {
          control.canceled = true;
          control.cancelReason = text;
          control.resume?.();
          control.pausePromise = undefined;
          control.resume = undefined;
          control.remotePaused = false;
          for (const wake of control.remoteWaiters) wake();
          control.remoteWaiters.clear();
          control.ackResolve?.({ ok: false, error: text });
        }
      }
    },
    [failIncoming, finalizeIncoming, pump, sendControl, updateRecv, updateSend],
  );

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      if (typeof event.data === 'string') {
        if (event.data.length > 128 * 1024) {
          log.warn('Dropping oversized control message', { length: event.data.length });
          return;
        }
        try {
          handleControl(JSON.parse(event.data) as Record<string, unknown>);
        } catch (error) {
          log.warn('Ignoring malformed control message', error);
        }
        return;
      }

      let frame;
      try {
        frame = decodeFrame(event.data as ArrayBuffer);
      } catch (error) {
        log.warn('Dropping undecodable data frame', error);
        return;
      }

      if (frame.type !== FrameType.DATA) return;

      const record = incoming.current.get(frame.streamId);
      if (!record) {
        // Data can beat the `init` control message because the two channels are
        // independent. Hold a bounded amount and replay it once the header
        // arrives; anything beyond that can never be reassembled.
        const orphans = orphanFrames.current.get(frame.streamId) ?? [];
        const bytes = orphanBytes.current.get(frame.streamId) ?? 0;
        if (
          orphans.length < MAX_ORPHAN_FRAMES &&
          bytes + frame.payload.byteLength <= MAX_ORPHAN_BYTES
        ) {
          orphans.push(frame.payload.slice());
          orphanFrames.current.set(frame.streamId, orphans);
          orphanBytes.current.set(frame.streamId, bytes + frame.payload.byteLength);
        } else if (!orphanOverflow.current.has(frame.streamId)) {
          orphanOverflow.current.add(frame.streamId);
          log.error('Early frame buffer overflowed', {
            streamId: frame.streamId,
            frames: orphans.length,
            bytes,
            offset: frame.offset,
          });
        }
        return;
      }

      if (frame.offset !== record.expectedOffset) {
        log.error('Out-of-order chunk', {
          transferId: record.transferId,
          streamId: frame.streamId,
          expectedOffset: record.expectedOffset,
          receivedOffset: frame.offset,
          received: record.received,
          size: record.size,
        });
        failIncoming(frame.streamId, 'Chunk arrived out of order.');
        return;
      }

      record.expectedOffset += frame.payload.byteLength;
      record.lastActivity = Date.now();
      record.queue.push(frame.payload);
      record.queuedBytes += frame.payload.byteLength;

      if (record.queuedBytes > RECEIVE_BACKLOG_HIGH && !record.senderPaused) {
        record.senderPaused = true;
        sendControl({ type: 'pause', transferId: record.transferId });
        log.info('Receiver backlog high; asked sender to pause', {
          transferId: record.transferId,
          queuedBytes: record.queuedBytes,
          received: record.received,
          size: record.size,
        });
      }

      if (record.target) void pump(record);
    },
    [failIncoming, pump, sendControl],
  );

  handleMessageRef.current = handleMessage;

  useEffect(() => {
    const channels = [dataChannel, controlChannel].filter((channel): channel is RTCDataChannel =>
      Boolean(channel),
    );
    if (channels.length === 0) return;

    const cleanups: Array<() => void> = [];

    for (const channel of channels) {
      const messageListener = (event: Event) => handleMessageRef.current(event as MessageEvent);
      channel.binaryType = 'arraybuffer';
      channel.bufferedAmountLowThreshold = LOW_WATER;
      channel.addEventListener('message', messageListener);

      // Drain messages that arrived between channel open and this commit.
      const buffered = (channel as RTCDataChannel & { __airdeliveryBuffer?: MessageEvent[] })
        .__airdeliveryBuffer;
      channel.onmessage = null;
      if (buffered) {
        for (const event of buffered.splice(0)) messageListener(event);
        delete (channel as RTCDataChannel & { __airdeliveryBuffer?: MessageEvent[] })
          .__airdeliveryBuffer;
      }

      cleanups.push(() => channel.removeEventListener('message', messageListener));
    }

    const onClose = () => {
      log.warn('Data channel closed; pausing active transfers', {
        sending: [...controls.current.values()].filter((control) => !control.canceled).length,
        receiving: incoming.current.size,
        states: channels.map((channel) => `${channel.label}:${channel.readyState}`),
      });

      for (const control of controls.current.values()) {
        control.autoPaused = true;
        // A close resolves every backpressure wait so the send loop can see the
        // closed channel and pause instead of hanging forever.
        control.remotePaused = false;
        for (const wake of control.remoteWaiters) wake();
        control.remoteWaiters.clear();
        // Unblock a sender waiting for a completion ack; `markSendError` maps
        // the "closed" message back to the paused state.
        control.ackResolve?.({ ok: false, error: 'Connection closed' });
      }

      setQueue((items) =>
        items.map((item) =>
          item.status === 'sending' || item.status === 'finishing'
            ? { ...item, status: 'paused', error: 'Connection lost — resume when ready.' }
            : item,
        ),
      );
      setRecvQueue((items) =>
        items.map((item) =>
          item.status === 'receiving' || item.status === 'paused'
            ? { ...item, status: 'error', error: 'Connection closed before the file was complete.' }
            : item,
        ),
      );
      onConnectionLostRef.current?.();
    };

    for (const channel of channels) channel.addEventListener('close', onClose);

    return () => {
      for (const channel of channels) channel.removeEventListener('close', onClose);
      for (const cleanup of cleanups) cleanup();
    };
  }, [dataChannel, controlChannel]);

  const handleFileSelect = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || event.target.files.length === 0) return;
    const files = await flattenFileList(event.target.files);
    if (files.length === 0) return;

    const prepared: SendTransfer[] = files.map((file) => {
      let streamId = randomStreamId();
      for (let i = 0; i < 5 && usedStreamIds.current.has(streamId); i++) {
        streamId = randomStreamId();
      }
      usedStreamIds.current.add(streamId);

      const transferId = crypto.randomUUID();
      const directoryPath =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;

      controls.current.set(transferId, {
        paused: false,
        canceled: false,
        remoteWaiters: new Set(),
      });

      return {
        type: 'send' as const,
        file,
        transferId,
        streamId,
        directoryPath,
        name: baseName(directoryPath),
        progress: 0,
        speedBps: 0,
        status: 'queued' as const,
      };
    });

    log.info('Files queued to send', {
      files: prepared.length,
      totalBytes: prepared.reduce((sum, item) => sum + item.file.size, 0),
      names: prepared.map((item) => item.name).slice(0, 20),
    });

    // Queue immediately. Thumbnails are decorative and must never delay the
    // first byte, so they are generated in the background.
    setQueue((items) => [...items, ...prepared]);

    const thumbnailQueue = prepared.filter(
      (item) => item.file.type.startsWith('image/') || item.file.type.startsWith('video/'),
    );
    let thumbnailIndex = 0;
    const thumbnailWorker = async () => {
      for (;;) {
        const item = thumbnailQueue[thumbnailIndex++];
        if (!item) return;
        const thumbnail = safeThumbnail(await generateThumbnail(item.file).catch(() => ''));
        if (thumbnail) updateSend(item.transferId, { thumbnail });
      }
    };
    void Promise.all([thumbnailWorker(), thumbnailWorker()]);
  }, []);

  const pauseTransfer = useCallback(
    (transferId: string) => {
      const control = controls.current.get(transferId);
      if (control) {
        control.paused = true;
        control.autoPaused = false;
        control.pausePromise = new Promise<void>((resolve) => {
          control.resume = resolve;
        });
      }
      log.info('User paused send', { transferId });
      updateSend(transferId, { status: 'paused' });
    },
    [updateSend],
  );

  const resumeTransfer = useCallback(
    (transferId: string) => {
      const control = controls.current.get(transferId);
      if (control) {
        control.paused = false;
        control.autoPaused = false;
        control.resume?.();
        control.pausePromise = undefined;
        control.resume = undefined;
      }
      log.info('User resumed send', { transferId });
      updateSend(transferId, {
        status: activeTransfer.current === transferId ? 'sending' : 'queued',
        error: undefined,
      });
    },
    [updateSend],
  );

  const cancelTransfer = useCallback(
    (transferId: string) => {
      const control = controls.current.get(transferId);
      if (control) {
        control.canceled = true;
        control.resume?.();
        control.pausePromise = undefined;
        control.resume = undefined;
        control.remotePaused = false;
        for (const wake of control.remoteWaiters) wake();
        control.remoteWaiters.clear();
        control.ackResolve?.({ ok: false, error: 'Canceled' });
      }
      log.info('User canceled send', { transferId });
      sendControl({ type: 'cancel', transferId });
      updateSend(transferId, { status: 'canceled' });
    },
    [sendControl, updateSend],
  );

  const cancelReceive = useCallback(
    (transferId: string) => {
      for (const record of incoming.current.values()) {
        if (record.transferId !== transferId) continue;
        void record.target?.abort().catch(() => undefined);
        incoming.current.delete(record.streamId);
      }
      log.info('User canceled receive', { transferId });
      sendControl({ type: 'cancel', transferId });
      updateRecv(transferId, { status: 'canceled' });
    },
    [sendControl, updateRecv],
  );

  const removeTransfer = useCallback(
    (item: SendTransfer | RecvTransfer) => {
      const active = !['done', 'error', 'canceled'].includes(item.status);
      if (active) {
        if (item.type === 'send') cancelTransfer(item.transferId);
        else cancelReceive(item.transferId);
      }

      setQueue((items) => items.filter((queued) => queued.transferId !== item.transferId));
      setRecvQueue((items) => items.filter((queued) => queued.transferId !== item.transferId));
      if (item.type === 'receive' && item.blobUrl) URL.revokeObjectURL(item.blobUrl);
    },
    [cancelReceive, cancelTransfer],
  );

  const downloadFile = useCallback(
    (file: { transferId: string; blobUrl: string; directoryPath?: string }) => {
      clickDownload(file.blobUrl, file.directoryPath || 'file');
      setTimeout(() => URL.revokeObjectURL(file.blobUrl), 2000);
      updateRecv(file.transferId, { downloaded: true });
    },
    [updateRecv],
  );

  const downloadAll = useCallback(async () => {
    for (const file of recvQueue) {
      if (file.status === 'done' && file.blobUrl && !file.downloaded) {
        clickDownload(file.blobUrl, file.directoryPath);
        updateRecv(file.transferId, { downloaded: true });
        setTimeout(() => URL.revokeObjectURL(file.blobUrl!), 2000);
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    }
  }, [recvQueue, updateRecv]);

  const resetTransfer = useCallback(() => {
    log.info('Resetting transfer state');
    for (const control of controls.current.values()) {
      control.canceled = true;
      control.resume?.();
      control.remotePaused = false;
      for (const wake of control.remoteWaiters) wake();
      control.remoteWaiters.clear();
      control.ackResolve?.({ ok: false, error: 'Canceled' });
    }
    controls.current.clear();
    for (const record of incoming.current.values()) {
      void record.target?.abort().catch(() => undefined);
    }
    incoming.current.clear();
    earlyDigests.current.clear();
    orphanFrames.current.clear();
    orphanBytes.current.clear();
    orphanOverflow.current.clear();
    usedStreamIds.current.clear();
    activeTransfer.current = null;
    statsRef.current = { sent: 0, received: 0, sentWindow: 0, receivedWindow: 0 };
    setQueue([]);
    setRecvQueue([]);
    setMeta({ totalSent: 0, totalReceived: 0, sendSpeedBps: 0, receiveSpeedBps: 0 });
  }, []);

  return {
    queue,
    recvQueue,
    meta,
    autoDownload,
    setAutoDownload,
    handleFileSelect,
    pauseTransfer,
    resumeTransfer,
    cancelTransfer,
    cancelReceive,
    removeTransfer,
    downloadFile,
    downloadAll,
    resetTransfer,
    memoryLimit: MEMORY_LIMIT,
  };
}
