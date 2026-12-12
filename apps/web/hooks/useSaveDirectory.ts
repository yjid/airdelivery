'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  clearSaveDirectory,
  requestSaveDirectory,
  saveDirectoryName,
  subscribeSaveDirectory,
  supportsFSAccess,
} from '@/lib/fsAccess';

function getServerSnapshot() {
  return null;
}

/** Shared receive-folder state: the tip, ConnectedView and TransferView agree. */
export function useSaveDirectory() {
  const name = useSyncExternalStore(subscribeSaveDirectory, saveDirectoryName, getServerSnapshot);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(supportsFSAccess());
  }, []);

  return {
    name,
    supported,
    choose: requestSaveDirectory,
    clear: clearSaveDirectory,
  };
}
