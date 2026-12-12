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
    expect(sendWindowForRtt(50)).toBe(Math.round(12.5 * MB));
    expect(sendWindowForRtt(100)).toBe(25 * MB);
  });

  test('never exceeds the memory cap', () => {
    expect(sendWindowForRtt(250)).toBe(sendWindowBounds.max);
    expect(sendWindowForRtt(2_000)).toBe(sendWindowBounds.max);
  });
});
