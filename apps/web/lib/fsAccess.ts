'use client';

import { dedupeName, sanitizeRelativePath } from '@airdelivery/protocol/paths';

// File System Access API wrapper.
// When the receiver picks a save directory, incoming files are written straight
// to disk (no RAM cap, no third-party service worker). Chromium-only.

type DirHandle = any;

let saveDirectory: DirHandle | null = null;
const saveDirectoryListeners = new Set<() => void>();

function notifySaveDirectory() {
  for (const listener of saveDirectoryListeners) listener();
}

export function supportsFSAccess(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export function hasSaveDirectory(): boolean {
  return saveDirectory !== null;
}

export function saveDirectoryName(): string | null {
  return saveDirectory?.name ?? null;
}

/** Subscribe to save-folder changes so every receive UI stays in sync. */
export function subscribeSaveDirectory(listener: () => void): () => void {
  saveDirectoryListeners.add(listener);
  return () => {
    saveDirectoryListeners.delete(listener);
  };
}

export async function requestSaveDirectory(): Promise<string | null> {
  if (!supportsFSAccess()) return null;
  try {
    saveDirectory = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
    notifySaveDirectory();
    return saveDirectory.name;
  } catch {
    return null;
  }
}

export function clearSaveDirectory() {
  saveDirectory = null;
  notifySaveDirectory();
}

async function existingFileNames(dir: DirHandle): Promise<Set<string>> {
  const names = new Set<string>();
  try {
    for await (const [name, handle] of dir.entries()) {
      if (handle?.kind === 'file') names.add(String(name).toLowerCase());
    }
  } catch {
    // Some implementations do not expose entries(); overwrite protection is
    // still applied by the OS in that case.
  }
  return names;
}

export type FsWriter = {
  writer: WritableStreamDefaultWriter<Uint8Array>;
  verify: () => Promise<File | null>;
  fileName: string;
  directoryPath: string;
};

export async function createFileWriter(directoryPath: string): Promise<FsWriter | null> {
  if (!saveDirectory) return null;

  const safePath = sanitizeRelativePath(directoryPath);
  if (!safePath) return null;

  try {
    const segments = safePath.split('/');
    const requestedName = segments.pop() || 'file';
    let dir = saveDirectory;

    for (const segment of segments) {
      dir = await dir.getDirectoryHandle(segment, { create: true });
    }

    const taken = await existingFileNames(dir);
    const fileName = dedupeName(requestedName, taken);
    const fileHandle = await dir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();

    return {
      writer: writable.getWriter(),
      verify: async () => {
        try {
          return await fileHandle.getFile();
        } catch {
          return null;
        }
      },
      fileName,
      directoryPath: [...segments, fileName].join('/'),
    };
  } catch {
    return null;
  }
}
