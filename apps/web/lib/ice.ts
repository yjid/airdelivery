import type { IceServer } from '@airdelivery/protocol';

/**
 * How long relay candidates are held back while ICE tries a direct
 * (host/STUN) path. TURN is gathered from the start, so releasing these
 * candidates later only costs a trickle — no second ICE gathering pass or
 * renegotiation. Keeping the window short makes relay-only networks connect
 * faster without letting a relay pair win on a working direct network.
 */
export const TURN_FALLBACK_DELAY_MS = 3000;

export function serverUrls(server: IceServer): string[] {
  return Array.isArray(server.urls) ? server.urls : [server.urls];
}

export function isTurnUrl(url: string): boolean {
  return /^turns?:/i.test(url);
}

export function isTurnServer(server: IceServer): boolean {
  return serverUrls(server).some(isTurnUrl);
}

/**
 * Keep every non-TURN URL so the first ICE pass can only discover host and
 * server-reflexive candidates. TURN is added later by the peer session.
 */
export function directOnlyIceServers(servers: IceServer[]): IceServer[] {
  const direct: IceServer[] = [];
  for (const server of servers) {
    const urls = serverUrls(server).filter((url) => !isTurnUrl(url));
    if (urls.length === 0) continue;
    direct.push(isTurnServer(server) ? { urls } : { ...server, urls });
  }
  return direct;
}
