'use client';

import { dedupeName, sanitizeRelativePath } from '@airdelivery/protocol/paths';
import { createFileWriter, hasSaveDirectory } from './fsAccess';

export const MEMORY_LIMIT = 256 * 1024 * 1024;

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

async function createOpfsWriter(path: string) {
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
    throw new ReceiveTargetError(
      'This file is too large for in-memory download. Use Chrome or Edge and choose a save folder.',
      'TOO_LARGE',
    );
  }

  if (hasSaveDirectory()) {
    const fs = await createFileWriter(safePath);
    if (fs) {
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
  }

  if (size > MEMORY_LIMIT) {
    if (!supportsOpfs()) {
      throw new ReceiveTargetError(
        'Large files need Chrome or Edge with OPFS, or a chosen save folder.',
        'NO_STORAGE',
      );
    }

    const opfs = await createOpfsWriter(safePath);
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
