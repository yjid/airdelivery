import { describe, expect, test } from 'bun:test';
import { isRelayCandidate, stripRelayCandidates } from './peer';

function candidate(value: string, type?: RTCIceCandidateType): RTCIceCandidate {
  return { candidate: value, type } as RTCIceCandidate;
}

describe('relay candidate gating', () => {
  test('detects relay candidates by type or SDP text', () => {
    expect(isRelayCandidate(candidate('candidate:1 1 udp typ host', 'host'))).toBe(false);
    expect(isRelayCandidate(candidate('candidate:1 1 udp typ relay', 'relay'))).toBe(true);
    expect(isRelayCandidate(candidate('candidate:1 1 udp 1 1.2.3.4 9 typ relay raddr 0.0.0.0'))).toBe(
      true,
    );
  });

  test('strips only relay lines from an SDP', () => {
    const sdp = [
      'v=0',
      'a=candidate:1 1 udp 2122260223 192.168.1.2 5000 typ host generation 0',
      'a=candidate:2 1 udp 1686052607 203.0.113.5 6000 typ srflx raddr 0.0.0.0 rport 0',
      'a=candidate:3 1 udp 41885439 198.51.100.9 3478 typ relay raddr 0.0.0.0 rport 0',
      'a=end-of-candidates',
      '',
    ].join('\r\n');

    const stripped = stripRelayCandidates(sdp);
    expect(stripped).not.toContain('typ relay');
    expect(stripped).toContain('typ host');
    expect(stripped).toContain('typ srflx');
    expect(stripped).not.toContain('a=end-of-candidates');
  });

  test('leaves an SDP without relay candidates untouched', () => {
    const sdp = [
      'v=0',
      'a=candidate:1 1 udp 2122260223 192.168.1.2 5000 typ host generation 0',
      'a=end-of-candidates',
      '',
    ].join('\r\n');

    expect(stripRelayCandidates(sdp)).toBe(sdp);
  });
});
