import { describe, expect, test } from 'bun:test';
import { directOnlyIceServers, isTurnServer } from './ice';

describe('direct-first ICE servers', () => {
  test('removes TURN servers from a STUN + TURN list', () => {
    expect(
      directOnlyIceServers([
        { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
        {
          urls: ['turn:turn.cloudflare.com:3478?transport=udp'],
          username: 'user',
          credential: 'secret',
        },
      ]),
    ).toEqual([{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }]);
  });

  test('keeps STUN URLs inside a mixed server and drops its credentials', () => {
    expect(
      directOnlyIceServers([
        {
          urls: ['stun:stun.example.com:3478', 'turn:turn.example.com:3478'],
          username: 'user',
          credential: 'secret',
        },
      ]),
    ).toEqual([{ urls: ['stun:stun.example.com:3478'] }]);
  });

  test('returns an empty list when only TURN is configured', () => {
    expect(
      directOnlyIceServers([
        { urls: ['turn:turn.example.com:3478'], username: 'user', credential: 'secret' },
      ]),
    ).toEqual([]);
  });

  test('detects turn and turns URLs case-insensitively', () => {
    expect(isTurnServer({ urls: ['TURN:turn.example.com:3478'] })).toBe(true);
    expect(isTurnServer({ urls: ['TURNS:turn.example.com:5349'] })).toBe(true);
    expect(isTurnServer({ urls: ['stun:stun.example.com:3478'] })).toBe(false);
  });
});
