'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { FrameType, dataFrame, decodeFrame, maxPayloadSize } from '@airdelivery/protocol/frames';
import { baseName, displayName, sanitizeRelativePath } from '@airdelivery/protocol/paths';
import { flattenFileList } from '@/utils/flattenFilelist';
import { generateThumbnail } from '@/lib/generateThumbnail';
import { hashBlob } from '@/lib/hash';
import {
  MEMORY_LIMIT,
  ReceiveTargetError,
  createReceiveTarget,
  type ReceiveTarget,
} from '@/lib/receiveTarget';
import { sendWindowForRtt } from '@/lib/sendWindow';

const PROGRESS_MS = 150;
const LOW_WATER = 2 * 1024 * 1024;
const WRITE_BATCH_BYTES = 4 * 1024 * 1024;
const MAX_ORPHAN_FRAMES = 64;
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
  error?: string;
  savedToFolder?: boolean;
};

type Meta = {
  totalSent: number;
  totalReceived: number;
  sendSpeedBps: number;
  receiveSpeedBps: number;
};

type SendControl = {
  paused: boolean;
  canceled: boolean;
  autoPaused?: boolean;
  pausePromise?: Promise<void>;
  resume?: () => void;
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
  writing: boolean;
  expectedHash?: string;
  doneReceived: boolean;
  finalized: boolean;
  lastProgress: number;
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
  const orphanFrames = useRef<Map<number, Uint8Array[]>>(new Map());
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
      const chunkSize = maxPayloadSize(advertised);
      const hashPromise = hashBlob(item.file);

      sendControl({
        type: 'init',
        transferId: item.transferId,
        streamId: item.streamId,
        directoryPath: item.directoryPath,
        name: item.name,
        size: item.file.size,
        thumbnail: item.thumbnail,
      });

      let offset = 0;
      let seq = 0;
      let lastProgress = 0;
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

            const end = Math.min(cursor + chunkSize, value.byteLength);
            const payload = value.subarray(cursor, end);
            const frame = dataFrame(item.streamId, seq++, offset, payload);
            channel.send(frame.buffer as ArrayBuffer);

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
          }
        }
      } finally {
        reader.releaseLock();
      }

      const hash = await hashPromise;
      if (control.canceled) throw new CanceledError();
      sendControl({ type: 'done', transferId: item.transferId, hash });
      updateSend(item.transferId, { progress: 100, status: 'done', speedBps: 0 });
    },
    [sendControl, updateSend],
  );

  const markSendError = useCallback(
    (item: SendTransfer, error: unknown) => {
      if (error instanceof CanceledError) {
        updateSend(item.transferId, { status: 'canceled' });
        return;
      }

      const message = error instanceof Error ? error.message : 'Transfer failed';
      if (/closed/i.test(message)) {
        const control = controls.current.get(item.transferId);
        if (control) control.autoPaused = true;
        updateSend(item.transferId, {
          status: 'paused',
          error: 'Connection lost — resume when ready.',
        });
        return;
      }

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

      try {
        const result = await record.target.finalize();
        let verified: boolean | undefined;

        if (record.expectedHash && result.source) {
          const actual = await hashBlob(result.source);
          verified = actual ? actual === record.expectedHash : undefined;
        }

        const failed = verified === false;
        updateRecv(record.transferId, {
          received: record.size,
          progress: 100,
          status: failed ? 'error' : 'done',
          error: failed ? 'Checksum mismatch — the file was corrupted in transit.' : undefined,
          verified,
          blobUrl: result.url,
          downloaded: result.downloaded,
          savedToFolder: record.target.kind === 'fs',
        });

        if (!failed && result.url && autoDownloadRef.current) {
          clickDownload(result.url, record.directoryPath);
          updateRecv(record.transferId, { downloaded: true });
        }

        if (failed && result.url) URL.revokeObjectURL(result.url);
      } catch (error) {
        updateRecv(record.transferId, {
          status: 'error',
          error: error instanceof Error ? error.message : 'Could not finalize file',
        });
      } finally {
        incoming.current.delete(record.streamId);
      }
    },
    [updateRecv],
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
      };

      const commit = async (chunk: Uint8Array, bytes: number) => {
        await target.writer.write(chunk);
        record.received += bytes;
        statsRef.current.received += bytes;
        statsRef.current.receivedWindow += bytes;
        bumpProgress();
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
        while (record.queue.length > 0) {
          const chunk = record.queue.shift();
          if (!chunk) continue;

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
      } catch (error) {
        record.error = error instanceof Error ? error.message : 'Could not write file';
        updateRecv(record.transferId, { status: 'error', error: record.error });
        await target.abort().catch(() => undefined);
        incoming.current.delete(record.streamId);
        return;
      } finally {
        record.writing = false;
      }

      if (record.received >= record.size) {
        if (record.doneReceived) {
          await finalizeIncoming(record);
        } else {
          setTimeout(() => {
            if (!record.finalized && record.received >= record.size) {
              void finalizeIncoming(record);
            }
          }, 2000);
        }
      }
    },
    [finalizeIncoming, updateRecv],
  );

  const failIncoming = useCallback(
    (streamId: number, message: string) => {
      const record = incoming.current.get(streamId);
      if (!record) return;
      record.error = message;
      void record.target?.abort().catch(() => undefined);
      updateRecv(record.transferId, { status: 'error', error: message });
      incoming.current.delete(streamId);
    },
    [updateRecv],
  );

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
          return;
        }

        const safePath = sanitizeRelativePath(directoryPath);
        if (!safePath) {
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
          writing: false,
          doneReceived: false,
          finalized: false,
          lastProgress: 0,
        };
        incoming.current.set(streamId, record);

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
            const orphans = orphanFrames.current.get(streamId);
            if (orphans) {
              for (const frame of orphans) record.queue.push(frame);
              orphanFrames.current.delete(streamId);
            }
            void pump(record);
          })
          .catch((error) => {
            const message =
              error instanceof ReceiveTargetError
                ? error.message
                : 'Could not prepare local storage for this file.';
            failIncoming(streamId, message);
            sendControl({ type: 'cancel', transferId });
          });
        return;
      }

      if (type === 'done' || type === 'hash') {
        const hash = typeof message.hash === 'string' ? message.hash : undefined;
        for (const record of incoming.current.values()) {
          if (record.transferId !== transferId) continue;
          if (hash) record.expectedHash = hash;
          if (type === 'done') record.doneReceived = true;
          if (record.received >= record.size) void finalizeIncoming(record);
        }
        return;
      }

      if (type === 'pause') {
        updateRecv(transferId, { status: 'paused' });
        return;
      }

      if (type === 'resume') {
        updateRecv(transferId, { status: 'receiving' });
        return;
      }

      if (type === 'cancel') {
        for (const record of incoming.current.values()) {
          if (record.transferId !== transferId) continue;
          void record.target?.abort().catch(() => undefined);
          incoming.current.delete(record.streamId);
          updateRecv(transferId, { status: 'canceled' });
        }

        const control = controls.current.get(transferId);
        if (control) {
          control.canceled = true;
          control.resume?.();
          control.pausePromise = undefined;
          control.resume = undefined;
        }
        updateSend(transferId, { status: 'canceled' });
        return;
      }

      if (type === 'error') {
        const text = typeof message.message === 'string' ? message.message : 'Remote error';
        updateRecv(transferId, { status: 'error', error: text });
      }
    },
    [failIncoming, finalizeIncoming, pump, sendControl, updateRecv, updateSend],
  );

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      if (typeof event.data === 'string') {
        if (event.data.length > 128 * 1024) return;
        try {
          handleControl(JSON.parse(event.data) as Record<string, unknown>);
        } catch {
          // Ignore malformed control frames.
        }
        return;
      }

      let frame;
      try {
        frame = decodeFrame(event.data as ArrayBuffer);
      } catch {
        return;
      }

      if (frame.type !== FrameType.DATA) return;

      const record = incoming.current.get(frame.streamId);
      if (!record) {
        const orphans = orphanFrames.current.get(frame.streamId) ?? [];
        if (orphans.length < MAX_ORPHAN_FRAMES) {
          orphans.push(frame.payload.slice());
          orphanFrames.current.set(frame.streamId, orphans);
        }
        return;
      }

      if (frame.offset !== record.expectedOffset) {
        failIncoming(frame.streamId, 'Chunk arrived out of order.');
        return;
      }

      record.expectedOffset += frame.payload.byteLength;
      record.queue.push(frame.payload);

      if (record.target) void pump(record);
    },
    [failIncoming, pump],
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
      for (const control of controls.current.values()) control.autoPaused = true;
      setQueue((items) =>
        items.map((item) =>
          item.status === 'sending'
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

      controls.current.set(transferId, { paused: false, canceled: false });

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
      }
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
    for (const control of controls.current.values()) {
      control.canceled = true;
      control.resume?.();
    }
    controls.current.clear();
    for (const record of incoming.current.values()) {
      void record.target?.abort().catch(() => undefined);
    }
    incoming.current.clear();
    orphanFrames.current.clear();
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
