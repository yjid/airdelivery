/// <reference lib="webworker" />

import { dedupeName, sanitizeRelativePath } from '@airdelivery/protocol/paths';

type Request =
  | { id: number; type: 'open'; path: string }
  | { id: number; type: 'write'; buffer: ArrayBuffer }
  | { id: number; type: 'close' }
  | { id: number; type: 'abort' };

type Response =
  | { id: number; type: 'opened'; fileName: string; directoryPath: string }
  | { id: number; type: 'written' }
  | { id: number; type: 'closed' }
  | { id: number; type: 'aborted' }
  | { id: number; type: 'error'; message: string };

let access: FileSystemSyncAccessHandle | null = null;
let dirHandle: FileSystemDirectoryHandle | null = null;
let fileName = '';
let position = 0;

type IterableDirectory = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
};

async function existingNames(dir: FileSystemDirectoryHandle): Promise<Set<string>> {
  const names = new Set<string>();
  try {
    for await (const [name, handle] of (dir as IterableDirectory).entries()) {
      if (handle?.kind === 'file') names.add(String(name).toLowerCase());
    }
  } catch {
    // entries() is unavailable in a few older Chromium builds.
  }
  return names;
}

function reply(message: Response) {
  self.postMessage(message);
}

async function open(path: string, id: number) {
  const safePath = sanitizeRelativePath(path);
  if (!safePath) throw new Error('Unsafe file path');

  const root = await navigator.storage.getDirectory();
  const segments = safePath.split('/');
  const requestedName = segments.pop() || 'file';

  let dir = root;
  for (const segment of segments) {
    dir = await dir.getDirectoryHandle(segment, { create: true });
  }

  const taken = await existingNames(dir);
  fileName = dedupeName(requestedName, taken);
  dirHandle = dir;

  try {
    const fileHandle = await dir.getFileHandle(fileName, { create: true });
    access = await fileHandle.createSyncAccessHandle();
  } catch (error) {
    // Do not leave an empty file behind when the worker path is unsupported.
    await dir.removeEntry(fileName).catch(() => undefined);
    throw error;
  }

  position = 0;
  reply({ id, type: 'opened', fileName, directoryPath: [...segments, fileName].join('/') });
}

async function write(buffer: ArrayBuffer, id: number) {
  if (!access) throw new Error('OPFS writer is not open');

  const bytes = new Uint8Array(buffer);
  const written = access.write(bytes, { at: position });
  position += written;

  if (written !== bytes.byteLength) {
    throw new Error('OPFS wrote fewer bytes than expected');
  }

  reply({ id, type: 'written' });
}

self.onmessage = async (event: MessageEvent<Request>) => {
  const message = event.data;

  try {
    if (message.type === 'open') {
      await open(message.path, message.id);
      return;
    }

    if (message.type === 'write') {
      await write(message.buffer, message.id);
      return;
    }

    if (message.type === 'close') {
      access?.flush();
      access?.close();
      access = null;
      reply({ id: message.id, type: 'closed' });
      self.close();
      return;
    }

    access?.close();
    access = null;
    if (dirHandle && fileName) {
      await dirHandle.removeEntry(fileName).catch(() => undefined);
    }
    reply({ id: message.id, type: 'aborted' });
    self.close();
  } catch (error) {
    reply({
      id: message.id,
      type: 'error',
      message: error instanceof Error ? error.message : 'OPFS write failed',
    });
  }
};

export {};
