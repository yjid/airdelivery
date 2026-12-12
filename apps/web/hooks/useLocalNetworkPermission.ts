'use client';

import { useEffect, useState } from 'react';

export type LocalNetworkPermission = 'granted' | 'prompt' | 'denied' | 'unsupported';

/**
 * Reads Chrome's Local Network Access permission.
 *
 * WebRTC host candidates use mDNS `.local` names. When `local-network` is
 * denied the browser drops those candidates, leaving only STUN/TURN — which is
 * why two devices on the same Wi-Fi can still end up on a relay.
 */
export function useLocalNetworkPermission(): LocalNetworkPermission {
  const [state, setState] = useState<LocalNetworkPermission>('unsupported');

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;

    let cancelled = false;
    let status: PermissionStatus | null = null;

    const onChange = () => {
      if (!cancelled && status) setState(status.state as LocalNetworkPermission);
    };

    navigator.permissions
      .query({ name: 'local-network' as PermissionName })
      .then((result) => {
        if (cancelled) return;
        status = result;
        setState(result.state as LocalNetworkPermission);
        result.addEventListener('change', onChange);
      })
      .catch(() => {
        if (!cancelled) setState('unsupported');
      });

    return () => {
      cancelled = true;
      status?.removeEventListener('change', onChange);
      status = null;
    };
  }, []);

  return state;
}
