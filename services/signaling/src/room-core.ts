import {
  DEFAULT_ROOM_TTL_MS,
  MAX_PEERS,
  type IceServer,
  type PeerInfo,
} from '@airdelivery/protocol';

export type PeerState = {
  sessionId: string;
  name: string;
  connected: boolean;
  joinedAt: number;
  /** Identifies the current socket so a late close cannot disconnect a reconnect. */
  connectionId?: string;
};

export type RoomState = {
  code: string;
  hostSessionId: string;
  peers: Record<string, PeerState>;
  iceServers: IceServer[];
  createdAt: number;
  expiresAt: number;
};

export type JoinResult =
  | { ok: true; peer: PeerState; isHost: boolean; peers: PeerInfo[] }
  | { ok: false; reason: 'ROOM_FULL' | 'ROOM_EXPIRED' };

export function createRoomState(input: {
  code: string;
  hostSessionId: string;
  name: string;
  iceServers: IceServer[];
  now?: number;
  ttlMs?: number;
}): RoomState {
  const now = input.now ?? Date.now();
  const expiresAt = now + (input.ttlMs ?? DEFAULT_ROOM_TTL_MS);

  return {
    code: input.code,
    hostSessionId: input.hostSessionId,
    peers: {
      [input.hostSessionId]: {
        sessionId: input.hostSessionId,
        name: input.name,
        connected: false,
        joinedAt: now,
      },
    },
    iceServers: input.iceServers,
    createdAt: now,
    expiresAt,
  };
}

export function isExpired(room: RoomState, now = Date.now()): boolean {
  return now >= room.expiresAt;
}

/** Drop stale peers that have been offline for a while, never the host. */
export function pruneDisconnected(room: RoomState, now = Date.now(), staleMs = 60_000): void {
  for (const peer of Object.values(room.peers)) {
    if (peer.sessionId === room.hostSessionId) continue;
    if (!peer.connected && now - peer.joinedAt > staleMs) {
      delete room.peers[peer.sessionId];
    }
  }
}

export function joinRoom(
  room: RoomState,
  sessionId: string,
  name: string,
  now = Date.now(),
  maxPeers = MAX_PEERS,
): JoinResult {
  if (isExpired(room, now)) return { ok: false, reason: 'ROOM_EXPIRED' };

  const existing = room.peers[sessionId];
  if (existing) {
    existing.connected = true;
    existing.name = name;
    return {
      ok: true,
      peer: existing,
      isHost: sessionId === room.hostSessionId,
      peers: publicPeers(room),
    };
  }

  pruneDisconnected(room, now);

  if (Object.keys(room.peers).length >= maxPeers) {
    return { ok: false, reason: 'ROOM_FULL' };
  }

  const peer: PeerState = {
    sessionId,
    name,
    connected: true,
    joinedAt: now,
  };
  room.peers[sessionId] = peer;

  return {
    ok: true,
    peer,
    isHost: sessionId === room.hostSessionId,
    peers: publicPeers(room),
  };
}

/** Socket closed but the peer may reconnect: keep the slot reserved. */
export function markDisconnected(room: RoomState, sessionId: string): void {
  const peer = room.peers[sessionId];
  if (peer) peer.connected = false;
}

/** Explicit leave: remove the peer entirely. */
export function removePeer(room: RoomState, sessionId: string): void {
  delete room.peers[sessionId];
}

export function publicPeers(room: RoomState): PeerInfo[] {
  return Object.values(room.peers).map((peer) => ({
    sessionId: peer.sessionId,
    name: peer.name,
    connected: peer.connected,
  }));
}

export function serializeRoom(room: RoomState): string {
  return JSON.stringify(room);
}

export function deserializeRoom(raw: string | null): RoomState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as RoomState;
    if (!parsed.code || !parsed.hostSessionId || !parsed.peers) return null;
    return parsed;
  } catch {
    return null;
  }
}
