import { describe, expect, it } from 'bun:test';
import { mergeAvailablePeers } from './nearby';

describe('mergeAvailablePeers', () => {
  it('shows a session only once when it is both nearby and recent', () => {
    const peers = mergeAvailablePeers(
      [
        { sessionId: 'device_one', name: 'Nearby name', code: 'near' },
        { sessionId: 'device_two', name: 'Nearby only', code: 'local' },
      ],
      [
        { sessionId: 'device_one', name: 'Recent name', code: 'remote' },
        { sessionId: 'device_three', name: 'Recent only', code: 'away' },
      ],
    );

    expect(peers).toHaveLength(3);
    expect(peers.filter((peer) => peer.sessionId === 'device_one')).toHaveLength(1);
    expect(peers.find((peer) => peer.sessionId === 'device_one')).toEqual({
      sessionId: 'device_one',
      name: 'Nearby name',
      code: 'near',
    });
  });
});
