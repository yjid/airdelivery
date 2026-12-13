/**
 * Browsers hard-cap their SCTP data-channel send queue at 16 MB (Chromium and
 * Firefox). `RTCDataChannel.send()` throws `OperationError` as soon as the
 * queue would exceed that, which used to fail long transfers on high-latency
 * (relayed) links because the window grew past the cap.
 *
 * Keep the window safely below 16 MB:
 *
 *   window = clamp(RTT × 250 MB/s, 4 MB, 8 MB)
 *
 * 8 MB of in-flight data is 80 MB/s at 100 ms RTT, which is well above any
 * real link this app runs on. The floor keeps short-RTT LAN transfers from
 * refilling the pipe too eagerly.
 */
const MIN_SEND_WINDOW = 4 * 1024 * 1024;
const MAX_SEND_WINDOW = 8 * 1024 * 1024;

export function sendWindowForRtt(rttMs?: number): number {
  if (!rttMs || rttMs <= 0) return MIN_SEND_WINDOW;

  const bytes = (rttMs / 1000) * 250 * 1024 * 1024;
  return Math.min(MAX_SEND_WINDOW, Math.max(MIN_SEND_WINDOW, Math.round(bytes)));
}

export const sendWindowBounds = { min: MIN_SEND_WINDOW, max: MAX_SEND_WINDOW };
