'use client';

import { useEffect, useState } from 'react';

export type NetworkInfo = {
  type?: string;
  effectiveType?: string;
  saveData: boolean;
  downlink?: number;
  rtt?: number;
};

type NetworkConnection = {
  type?: string;
  effectiveType?: string;
  saveData?: boolean;
  downlink?: number;
  rtt?: number;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
};

const EMPTY: NetworkInfo = { saveData: false };

function readConnection(connection?: NetworkConnection): NetworkInfo {
  if (!connection) return EMPTY;
  return {
    type: connection.type,
    effectiveType: connection.effectiveType,
    saveData: connection.saveData ?? false,
    downlink: connection.downlink,
    rtt: connection.rtt,
  };
}

/**
 * Reads the browser's Network Information API when available. It is coarse and
 * not implemented everywhere, so every consumer treats it as a hint.
 */
export function useNetworkInfo(): NetworkInfo {
  const [info, setInfo] = useState<NetworkInfo>(EMPTY);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: NetworkConnection }).connection;
    if (!connection) return;

    const update = () => setInfo(readConnection(connection));
    update();
    connection.addEventListener?.('change', update);

    return () => connection.removeEventListener?.('change', update);
  }, []);

  return info;
}
