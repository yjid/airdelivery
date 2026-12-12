'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Keeps the screen awake while bytes are moving. Mobile browsers can suspend a
 * hidden or sleeping tab, which stalls WebRTC transfers even though both peers
 * are still online.
 */
export function useWakeLock(active: boolean): { supported: boolean } {
  const [supported, setSupported] = useState(false);
  const lockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    setSupported(typeof navigator !== 'undefined' && 'wakeLock' in navigator);
  }, []);

  useEffect(() => {
    if (!active || !supported) return;

    let cancelled = false;

    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await lock.release().catch(() => undefined);
          return;
        }
        lock.addEventListener('release', () => {
          if (lockRef.current === lock) lockRef.current = null;
        });
        lockRef.current = lock;
      } catch {
        // Wake Lock can be denied by battery saver or the OS; transfers still work.
      }
    };

    void request();

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !lockRef.current) void request();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      const lock = lockRef.current;
      lockRef.current = null;
      void lock?.release().catch(() => undefined);
    };
  }, [active, supported]);

  return { supported };
}
