'use client';

import { dedupeName, sanitizeRelativePath } from '@airdelivery/protocol/paths';
import { createFileWriter, hasSaveDirectory } from './fsAccess';
import { MEMORY_LIMIT } from './constants';
import { logger } from './debug';

const log = logger('receive');

export { MEMORY_LIMIT };

type TargetWriter = {
  write: (chunk: Uint8Array) => Promise<void>;
  close: () => Promise<void>;
  abort: () => Promise<void>;
};

export type ReceiveTarget = {
  kind: 'fs' | 'opfs' | 'memory';
  directoryPath: string;
  fileName: string;
  writer: TargetWriter;
  finalize: () => Promise<{ url?: string; downloaded: boolean; source: Blob | null }>;
  abort: () => Promise<void>;
};

export class ReceiveTargetError extends Error {
  constructor(
    message: string,
    readonly code: 'TOO_LARGE' | 'UNSAFE_PATH' | 'NO_STORAGE' | 'WRITE_FAILED',
  ) {
    super(message);
    this.name = 'ReceiveTargetError';
  }
}

function supportsOpfs(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.storage !== 'undefined' &&
    typeof navigator.storage.getDirectory === 'function'
  );
}

async function existingNames(dir: FileSystemDirectoryHandle): Promise<Set<string>> {
  const names = new Set<string>();
  try {
    for await (const [name, handle] of (dir as any).entries()) {
      if (handle?.kind === 'file') names.add(String(name).toLowerCase());
    }
  } catch {
    // entries() is unavailable in a few older Chromium builds.
  }
  return names;
}

/**
 * Main-thread OPFS fallback for browsers without sync access handles in a
 * worker. Slower than the worker path, but keeps Firefox/Safari working.
 */
async function createOpfsWriterFallback(path: string) {
  const safePath = sanitizeRelativePath(path);
  if (!safePath) throw new ReceiveTargetError('Unsafe file path', 'UNSAFE_PATH');

  const root = await navigator.storage.getDirectory();
  const segments = safePath.split('/');
  const requestedName = segments.pop() || 'file';
  let dir: FileSystemDirectoryHandle = root;

  for (const segment of segments) {
    dir = await dir.getDirectoryHandle(segment, { create: true });
  }

  const taken = await existingNames(dir);
  const fileName = dedupeName(requestedName, taken);
  const fileHandle = await dir.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  const writer = writable.getWriter();

  return {
    fileName,
    directoryPath: [...segments, fileName].join('/'),
    writer: {
      write: (chunk: Uint8Array) => writer.write(chunk),
      close: () => writer.close(),
      abort: () => writer.abort(),
    } satisfies TargetWriter,
    getFile: () => fileHandle.getFile(),
    remove: () => dir.removeEntry(fileName).catch(() => undefined),
  };
}

async function directoryForPath(path: string): Promise<{
  dir: FileSystemDirectoryHandle;
  name: string;
}> {
  const segments = path.split('/');
  const name = segments.pop() || 'file';
  let dir = await navigator.storage.getDirectory();
  for (const segment of segments) {
    dir = await dir.getDirectoryHandle(segment);
  }
  return { dir, name };
}

type OpfsWorkerRequest =
  | { type: 'open'; path: string }
  | { type: 'write'; buffer: ArrayBuffer }
  | { type: 'close' }
  | { type: 'abort' };

type OpfsWorkerResponse =
  | { id: number; type: 'opened'; fileName: string; directoryPath: string }
  | { id: number; type: 'written' | 'closed' | 'aborted' }
  | { id: number; type: 'error'; message: string };

/**
 * OPFS through a dedicated worker with a synchronous access handle. Writing
 * disk-backed files on the main thread is the slowest part of a large receive;
 * this keeps the SCTP receive loop and the UI responsive.
 */
async function createOpfsWriterWorker(path: string) {
  if (typeof Worker === 'undefined') throw new Error('Web Workers unavailable');

  const worker = new Worker(new URL('../workers/opfsWriter.worker.ts', import.meta.url), {
    type: 'module',
  });

  const pending = new Map<
    number,
    { resolve: (value: OpfsWorkerResponse) => void; reject: (error: Error) => void }
  >();
  let nextId = 1;
  let failed: Error | null = null;

  const failAll = (error: Error) => {
    failed = error;
    for (const entry of pending.values()) entry.reject(error);
    pending.clear();
  };

  worker.onmessage = (event: MessageEvent<OpfsWorkerResponse>) => {
    const message = event.data;
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    if (message.type === 'error') entry.reject(new Error(message.message));
    else entry.resolve(message);
  };
  worker.onerror = (event) => failAll(new Error(event.message || 'OPFS worker failed'));

  const request = (
    message: OpfsWorkerRequest,
    transfer: Transferable[] = [],
  ): Promise<OpfsWorkerResponse> =>
    new Promise((resolve, reject) => {
      if (failed) {
        reject(failed);
        return;
      }
      const id = nextId++;
      pending.set(id, { resolve, reject });
      worker.postMessage({ ...message, id }, transfer);
    });

  try {
    const opened = (await request({ type: 'open', path })) as Extract<
      OpfsWorkerResponse,
      { type: 'opened' }
    >;

    return {
      fileName: opened.fileName,
      directoryPath: opened.directoryPath,
      writer: {
        write: async (chunk: Uint8Array) => {
          // Merged batches own their whole buffer, so hand it to the worker
          // without another copy. A lone frame view still needs a copy.
          if (chunk.byteOffset === 0 && chunk.byteLength === chunk.buffer.byteLength) {
            await request({ type: 'write', buffer: chunk.buffer as ArrayBuffer }, [chunk.buffer]);
            return;
          }

          const copy = chunk.slice();
          await request({ type: 'write', buffer: copy.buffer }, [copy.buffer]);
        },
        close: async () => {
          await request({ type: 'close' });
          worker.terminate();
        },
        abort: async () => {
          await request({ type: 'abort' }).catch(() => undefined);
          worker.terminate();
        },
      } satisfies TargetWriter,
      getFile: async () => {
        const { dir, name } = await directoryForPath(opened.directoryPath);
        return (await dir.getFileHandle(name)).getFile();
      },
      remove: async () => {
        const { dir, name } = await directoryForPath(opened.directoryPath);
        await dir.removeEntry(name).catch(() => undefined);
      },
    };
  } catch (error) {
    failAll(error instanceof Error ? error : new Error('OPFS worker failed'));
    worker.terminate();
    throw error;
  }
}

async function createOpfsWriter(path: string) {
  try {
    return await createOpfsWriterWorker(path);
  } catch (error) {
    log.warn('OPFS worker unavailable; using the main-thread fallback', error);
    return createOpfsWriterFallback(path);
  }
}

function createMemoryWriter() {
  const chunks: Uint8Array[] = [];
  let closed = false;

  const writer: TargetWriter = {
    write: async (chunk) => {
      if (closed) throw new Error('Writer closed');
      chunks.push(chunk);
    },
    close: async () => {
      closed = true;
    },
    abort: async () => {
      closed = true;
      chunks.length = 0;
    },
  };

  return { writer, chunks };
}

/**
 * Creates a receive sink in this order:
 * 1. A folder the user explicitly picked (File System Access API).
 * 2. OPFS staging for large files (disk-backed, Chromium).
 * 3. In-memory Blob for small files (all browsers).
 *
 * Keeps memory bounded and avoids third-party download workers.
 */
export async function createReceiveTarget(path: string, size: number): Promise<ReceiveTarget> {
  const safePath = sanitizeRelativePath(path);
  if (!safePath) throw new ReceiveTargetError('Unsafe file path', 'UNSAFE_PATH');

  if (!hasSaveDirectory() && size > MEMORY_LIMIT && !supportsOpfs()) {
    log.error('No disk-backed receive target is available for a large file', {
      size,
      memoryLimit: MEMORY_LIMIT,
      saveFolder: false,
      opfs: false,
    });
    throw new ReceiveTargetError(
      'This file is too large for in-memory download. Use Chrome or Edge and choose a save folder.',
      'TOO_LARGE',
    );
  }

  if (hasSaveDirectory()) {
    const fs = await createFileWriter(safePath);
    if (fs) {
      log.info('Receiving straight to the chosen folder', { path: fs.directoryPath, size });
      return {
        kind: 'fs',
        directoryPath: fs.directoryPath,
        fileName: fs.fileName,
        writer: {
          write: (chunk) => fs.writer.write(chunk),
          close: () => fs.writer.close(),
          abort: () => fs.writer.abort(),
        },
        finalize: async () => {
          await fs.writer.close();
          const file = await fs.verify();
          return { downloaded: true, source: file };
        },
        abort: async () => {
          await fs.writer.abort().catch(() => undefined);
        },
      };
    }
    log.warn('Chosen save folder was not writable; falling back', { path: safePath });
  }

  if (size > MEMORY_LIMIT) {
    if (!supportsOpfs()) {
      log.error('OPFS is unavailable for a large file', { size });
      throw new ReceiveTargetError(
        'Large files need Chrome or Edge with OPFS, or a chosen save folder.',
        'NO_STORAGE',
      );
    }

    // Ask for persistent storage so the OS does not evict a large staged file.
    void navigator.storage?.persist?.().catch(() => undefined);

    const opfs = await createOpfsWriter(safePath);
    log.info('Receiving to OPFS staging', { path: opfs.directoryPath, size });
    return {
      kind: 'opfs',
      directoryPath: opfs.directoryPath,
      fileName: opfs.fileName,
      writer: opfs.writer,
      finalize: async () => {
        await opfs.writer.close();
        const file = await opfs.getFile();
        return {
          url: URL.createObjectURL(file),
          downloaded: false,
          source: file,
        };
      },
      abort: async () => {
        await opfs.writer.abort().catch(() => undefined);
        await opfs.remove();
      },
    };
  }

  const memory = createMemoryWriter();
  log.info('Receiving into memory', { path: safePath, size, memoryLimit: MEMORY_LIMIT });
  return {
    kind: 'memory',
    directoryPath: safePath,
    fileName: safePath.split('/').pop() || 'file',
    writer: memory.writer,
    finalize: async () => {
      await memory.writer.close();
      const blob = new Blob(memory.chunks as BlobPart[], { type: 'application/octet-stream' });
      return {
        url: URL.createObjectURL(blob),
        downloaded: false,
        source: blob,
      };
    },
    abort: async () => {
      await memory.writer.abort().catch(() => undefined);
    },
  };
}
