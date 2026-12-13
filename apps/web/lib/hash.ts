'use client';

import { CRC32_INITIAL, crc32Hex, crc32Update } from './crc32';

export type HashAlgorithm = 'blake3' | 'sha256';

export type BlobDigest = {
  /** Hex digest from the requested algorithm, or undefined when hashing failed. */
  hash?: string;
  /**
   * CRC-32 of the same bytes. Computed in the same pass with plain JavaScript,
   * so it stays independent of the WebAssembly digest above.
   */
  crc32?: string;
};

type Pending = {
  resolve: (digest: BlobDigest) => void;
  reject: (error: Error) => void;
};

let worker: Worker | null = null;
let workerUnavailable = false;
let nextId = 1;
const pending = new Map<number, Pending>();

function getWorker(): Worker | null {
  if (workerUnavailable || typeof Worker === 'undefined') return null;
  if (worker) return worker;

  try {
    worker = new Worker(new URL('../workers/hash.worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (
      event: MessageEvent<{ id: number; hash?: string; crc32?: string; error?: string }>,
    ) => {
      const entry = pending.get(event.data.id);
      if (!entry) return;
      pending.delete(event.data.id);
      if (event.data.error) entry.reject(new Error(event.data.error));
      else entry.resolve({ hash: event.data.hash, crc32: event.data.crc32 });
    };

    worker.onerror = () => {
      workerUnavailable = true;
      for (const entry of pending.values()) entry.reject(new Error('Hash worker failed'));
      pending.clear();
      worker?.terminate();
      worker = null;
    };

    return worker;
  } catch {
    workerUnavailable = true;
    return null;
  }
}

async function digestOnMainThread(blob: Blob, algorithm: HashAlgorithm): Promise<BlobDigest> {
  const { createBLAKE3, createSHA256 } = await import('hash-wasm');
  const hasher = await (algorithm === 'sha256' ? createSHA256() : createBLAKE3());
  hasher.init();
  const reader = blob.stream().getReader();
  let crc = CRC32_INITIAL;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    hasher.update(value);
    crc = crc32Update(crc, value);
  }

  return { hash: hasher.digest('hex'), crc32: crc32Hex(crc) };
}

/**
 * Hashes a Blob in a Worker, never on the main thread unless workers are
 * unavailable. Returns an empty object on failure so a transfer can still
 * complete (shown as "unverified" instead of silently claiming integrity).
 *
 * BLAKE3 is the default; SHA-256 is only used to verify transfers from peers
 * that still run an older build of the app.
 */
export async function hashBlob(
  blob: Blob,
  algorithm: HashAlgorithm = 'blake3',
): Promise<BlobDigest> {
  const active = getWorker();

  if (!active) {
    try {
      return await digestOnMainThread(blob, algorithm);
    } catch {
      return {};
    }
  }

  return new Promise<BlobDigest>((resolve) => {
    const id = nextId++;
    pending.set(id, {
      resolve: (digest) => resolve(digest),
      reject: () => resolve({}),
    });

    try {
      active.postMessage({ id, blob, algorithm });
    } catch {
      pending.delete(id);
      resolve({});
    }
  });
}
