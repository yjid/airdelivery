'use client';

type Pending = {
  resolve: (hash: string | undefined) => void;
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

    worker.onmessage = (event: MessageEvent<{ id: number; hash?: string; error?: string }>) => {
      const entry = pending.get(event.data.id);
      if (!entry) return;
      pending.delete(event.data.id);
      if (event.data.error) entry.reject(new Error(event.data.error));
      else entry.resolve(event.data.hash);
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

async function hashOnMainThread(blob: Blob): Promise<string> {
  const { createBLAKE3 } = await import('hash-wasm');
  const hasher = await createBLAKE3();
  hasher.init();
  const reader = blob.stream().getReader();

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) hasher.update(value);
  }

  return hasher.digest('hex');
}

/**
 * BLAKE3 that never reads a Blob on the main thread when a Worker is
 * available. BLAKE3 is several times faster than SHA-256, so the digest is
 * ready sooner after the last byte. Returns undefined on failure so a transfer
 * can still complete (shown as "unverified" instead of silently claiming
 * integrity).
 */
export async function hashBlob(blob: Blob): Promise<string | undefined> {
  const active = getWorker();

  if (!active) {
    try {
      return await hashOnMainThread(blob);
    } catch {
      return undefined;
    }
  }

  return new Promise<string | undefined>((resolve) => {
    const id = nextId++;
    pending.set(id, {
      resolve: (hash) => resolve(hash),
      reject: () => resolve(undefined),
    });

    try {
      active.postMessage({ id, blob });
    } catch {
      pending.delete(id);
      resolve(undefined);
    }
  });
}
