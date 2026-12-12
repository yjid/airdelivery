'use client';

import { useMemo } from 'react';
import { MEMORY_LIMIT } from '@/lib/constants';
import { buildSpeedAdvice, type SpeedAdvice, type SpeedAdviceInput } from '@/lib/networkAdvice';
import { useStorageEstimate } from './useStorageEstimate';

type Input = Omit<SpeedAdviceInput, 'storage' | 'touch' | 'wakeLockSupported'>;

export function useNetworkAdvice(input: Input): SpeedAdvice | null {
  const needsStorage = useMemo(
    () =>
      !input.saveFolder &&
      input.recvQueue.some(
        (item) =>
          item.size > MEMORY_LIMIT &&
          item.status !== 'done' &&
          item.status !== 'error' &&
          item.status !== 'canceled',
      ),
    [input.saveFolder, input.recvQueue],
  );

  const storage = useStorageEstimate(needsStorage);
  const touch = useMemo(
    () =>
      typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches),
    [],
  );
  const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

  return useMemo(
    () =>
      buildSpeedAdvice({
        permission: input.permission,
        connection: input.connection,
        queue: input.queue,
        recvQueue: input.recvQueue,
        saveFolder: input.saveFolder,
        fsSupported: input.fsSupported,
        network: input.network,
        storage,
        touch,
        wakeLockSupported,
      }),
    [
      input.permission,
      input.connection,
      input.queue,
      input.recvQueue,
      input.saveFolder,
      input.fsSupported,
      input.network,
      storage,
      touch,
      wakeLockSupported,
    ],
  );
}
