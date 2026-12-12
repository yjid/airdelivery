'use client';

import { useEffect, useState } from 'react';

export type StorageEstimateInfo = {
  quota?: number;
  usage?: number;
};

/** Best-effort origin storage estimate, used to warn before a large OPFS receive. */
export function useStorageEstimate(enabled: boolean): StorageEstimateInfo | null {
  const [estimate, setEstimate] = useState<StorageEstimateInfo | null>(null);

  useEffect(() => {
    if (!enabled) {
      setEstimate(null);
      return;
    }

    let cancelled = false;
    void navigator.storage
      ?.estimate?.()
      .then((value) => {
        if (!cancelled) setEstimate({ quota: value.quota, usage: value.usage });
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return estimate;
}
