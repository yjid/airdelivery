import type { NearbyPeer, PresencePeer } from '@airdelivery/protocol';
import { httpBase } from './signaling';

export type { NearbyPeer };

export function mergeAvailablePeers(
  nearbyPeers: NearbyPeer[],
  recentPeers: NearbyPeer[],
): NearbyPeer[] {
  const unique = new Map<string, NearbyPeer>();
  for (const peer of recentPeers) unique.set(peer.sessionId, peer);
  // Prefer same-network results when the same browser is present in both lists.
  for (const peer of nearbyPeers) unique.set(peer.sessionId, peer);
  return [...unique.values()];
}

export type PresenceInput = {
  sessionId: string;
  name: string;
  code: string;
  enabled: boolean;
  knownSessionIds: string[];
};

type NearbyInput = {
  sessionId: string;
  name: string;
  code: string;
  visible: boolean;
};

/**
 * Presence lookups run in the background on a short timer. A request that
 * hangs must not clog the serialized queue, so every call gets its own
 * timeout. The next beat simply tries again.
 */
const REQUEST_TIMEOUT_MS = 4_000;

function withTimeout(ms = REQUEST_TIMEOUT_MS): { signal: AbortSignal; clear: () => void } {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return { signal: AbortSignal.timeout(ms), clear: () => undefined };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

/**
 * Updates this device's same-network visibility and returns other visible
 * devices on that network. The server never stores the raw IP.
 */
export async function listNearby(input: NearbyInput): Promise<NearbyPeer[]> {
  const timeout = withTimeout();
  try {
    const response = await fetch(`${httpBase()}/nearby`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: timeout.signal,
    });

    if (!response.ok) throw new Error('Nearby is unavailable right now.');
    const data = (await response.json()) as { peers?: NearbyPeer[] };
    return data.peers ?? [];
  } finally {
    timeout.clear();
  }
}

export async function leaveNearby(sessionId: string, code?: string): Promise<void> {
  const timeout = withTimeout(2_000);
  try {
    await fetch(`${httpBase()}/nearby/leave`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, code }),
      keepalive: true,
      signal: timeout.signal,
    });
  } catch {
    // Leaving is best-effort; the entry expires on its own.
  } finally {
    timeout.clear();
  }
}

/** Publishes optional online availability and looks up this browser's recent peers. */
export async function syncRecentPresence(
  input: PresenceInput,
  keepalive = false,
): Promise<PresencePeer[]> {
  const timeout = withTimeout();
  try {
    const response = await fetch(`${httpBase()}/presence/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      keepalive,
      signal: timeout.signal,
    });

    if (!response.ok) throw new Error('Recent-device status is unavailable right now.');
    const data = (await response.json()) as { peers?: PresencePeer[] };
    return data.peers ?? [];
  } finally {
    timeout.clear();
  }
}

export async function leaveRecentPresence(sessionId: string): Promise<void> {
  await syncRecentPresence(
    {
      sessionId,
      name: 'Guest',
      code: '0000',
      enabled: false,
      knownSessionIds: [],
    },
    true,
  ).catch(() => undefined);
}
