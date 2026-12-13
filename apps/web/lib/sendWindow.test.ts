import { describe, expect, test } from 'bun:test';
import { sendWindowBounds, sendWindowForRtt } from './sendWindow';

const MB = 1024 * 1024;

describe('sendWindowForRtt', () => {
  test('uses the floor when RTT is unknown or local', () => {
    expect(sendWindowForRtt()).toBe(sendWindowBounds.min);
    expect(sendWindowForRtt(0)).toBe(sendWindowBounds.min);
    expect(sendWindowForRtt(10)).toBe(sendWindowBounds.min);
  });

  test('scales with RTT for long-distance direct links', () => {
    expect(sendWindowForRtt(20)).toBe(5 * MB);
    expect(sendWindowForRtt(32)).toBe(8 * MB);
  });

  test('never exceeds the memory cap or the browser send queue limit', () => {
    expect(sendWindowForRtt(250)).toBe(sendWindowBounds.max);
    expect(sendWindowForRtt(2_000)).toBe(sendWindowBounds.max);
    // Chromium and Firefox throw once the queued data would pass 16 MB.
    expect(sendWindowBounds.max).toBeLessThan(16 * MB);
  });
});
