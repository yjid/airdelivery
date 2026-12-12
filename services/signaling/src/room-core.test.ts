import { describe, expect, test } from 'bun:test';
import {
  createRoomState,
  isExpired,
  joinRoom,
  markDisconnected,
  pruneDisconnected,
  publicPeers,
  removePeer,
} from './room-core';

const HOST = 'host-session-1234';
const GUEST = 'guest-session-5678';

function room(now = 1_000) {
  return createRoomState({
    code: '7KQ2-M9XA',
    hostSessionId: HOST,
    name: 'Host',
    iceServers: [],
    now,
    ttlMs: 60_000,
  });
}

describe('room state', () => {
  test('starts with an offline host slot', () => {
    const state = room();
    expect(state.peers[HOST]?.connected).toBe(false);
    expect(publicPeers(state)).toHaveLength(1);
  });

  test('lets the host join then a guest join', () => {
    const state = room();
    const host = joinRoom(state, HOST, 'Host', 1_001);
    const guest = joinRoom(state, GUEST, 'Guest', 1_002);

    expect(host.ok).toBe(true);
    expect(guest.ok).toBe(true);
    if (!guest.ok) return;
    expect(guest.isHost).toBe(false);
    expect(publicPeers(state)).toHaveLength(2);
  });

  test('reconnects the same session without using a new slot', () => {
    const state = room();
    joinRoom(state, HOST, 'Host', 1_001);
    joinRoom(state, GUEST, 'Guest', 1_002);
    markDisconnected(state, GUEST);

    const again = joinRoom(state, GUEST, 'Guest', 1_003);
    expect(again.ok).toBe(true);
    expect(publicPeers(state)).toHaveLength(2);
    expect(state.peers[GUEST]?.connected).toBe(true);
  });

  test('rejects expired rooms', () => {
    const state = room(1_000);
    expect(isExpired(state, 61_001)).toBe(true);
    expect(joinRoom(state, GUEST, 'Guest', 61_001)).toEqual({
      ok: false,
      reason: 'ROOM_EXPIRED',
    });
  });

  test('prunes stale offline guests, never the host', () => {
    const state = room();
    joinRoom(state, HOST, 'Host', 1_001);
    joinRoom(state, GUEST, 'Guest', 1_002);
    markDisconnected(state, GUEST);

    pruneDisconnected(state, 200_000, 60_000);
    expect(state.peers[GUEST]).toBeUndefined();
    expect(state.peers[HOST]).toBeDefined();
  });

  test('explicit leave removes the peer', () => {
    const state = room();
    joinRoom(state, HOST, 'Host', 1_001);
    joinRoom(state, GUEST, 'Guest', 1_002);
    removePeer(state, GUEST);
    expect(publicPeers(state)).toHaveLength(1);
  });
});
