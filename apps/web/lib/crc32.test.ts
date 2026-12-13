import { describe, expect, test } from 'bun:test';
import { CRC32_INITIAL, crc32Hex, crc32Update } from './crc32';

function crc32(bytes: Uint8Array): string {
  return crc32Hex(crc32Update(CRC32_INITIAL, bytes));
}

describe('crc32', () => {
  test('matches the standard ISO-HDLC vector', () => {
    expect(crc32(new TextEncoder().encode('hello'))).toBe('3610a686');
    expect(crc32(new Uint8Array())).toBe('00000000');
  });

  test('chunk boundaries do not change the result', () => {
    const bytes = new Uint8Array(10_000);
    for (let index = 0; index < bytes.length; index++) bytes[index] = (index * 37) & 0xff;

    const oneShot = crc32(bytes);
    let state = CRC32_INITIAL;
    for (let offset = 0; offset < bytes.length; offset += 997) {
      state = crc32Update(state, bytes.subarray(offset, Math.min(offset + 997, bytes.length)));
    }

    expect(crc32Hex(state)).toBe(oneShot);
  });

  test('a single flipped byte is detected', () => {
    const bytes = new TextEncoder().encode('the quick brown fox');
    const original = crc32(bytes);
    bytes[3] = bytes[3]! ^ 0x01;
    expect(crc32(bytes)).not.toBe(original);
  });
});
