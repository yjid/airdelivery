const MIN_SEND_WINDOW = 8 * 1024 * 1024;
const MAX_SEND_WINDOW = 32 * 1024 * 1024;

/**
 * How many bytes the sender may queue ahead before waiting for the DataChannel
 * to drain. A fixed window caps throughput on high-RTT links, so scale it with
 * the measured round-trip time. The target is roughly 2 Gbps of in-flight data:
 *
 *   window = RTT × 250 MB/s
 *
 * Locally (RTT < ~32 ms) this stays at the 8 MB floor; a 100 ms direct link
 * gets ~25 MB. The cap keeps memory bounded on very high-latency paths.
 */
export function sendWindowForRtt(rttMs?: number): number {
  if (!rttMs || rttMs <= 0) return MIN_SEND_WINDOW;

  const bytes = (rttMs / 1000) * 250 * 1024 * 1024;
  return Math.min(MAX_SEND_WINDOW, Math.max(MIN_SEND_WINDOW, Math.round(bytes)));
}

export const sendWindowBounds = { min: MIN_SEND_WINDOW, max: MAX_SEND_WINDOW };
