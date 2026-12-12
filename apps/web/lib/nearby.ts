import type { NearbyPeer } from '@airdelivery/protocol';
import { httpBase } from './signaling';

export type { NearbyPeer };

type NearbyInput = {
  sessionId: string;
  name: string;
  code: string;
};

/**
 * Registers this device in the short-lived, same-network presence list and
 * returns the other waiting devices. The server never sees the raw IP.
 */
export async function listNearby(input: NearbyInput): Promise<NearbyPeer[]> {
  const response = await fetch(`${httpBase()}/nearby`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!response.ok) throw new Error('Nearby is unavailable right now.');
  const data = (await response.json()) as { peers?: NearbyPeer[] };
  return data.peers ?? [];
}

export async function leaveNearby(sessionId: string, code?: string): Promise<void> {
  await fetch(`${httpBase()}/nearby/leave`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, code }),
    keepalive: true,
  }).catch(() => undefined);
}
