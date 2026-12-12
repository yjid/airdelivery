import { describe, expect, test } from 'bun:test';
import {
  FRAME_HEADER_SIZE,
  FrameError,
  FrameType,
  crc16,
  dataFrame,
  decodeFrame,
  encodeFrame,
  maxPayloadSize,
} from './frames';

describe('frame codec', () => {
  test('round-trips a data frame', () => {
    const payload = new Uint8Array(1024).fill(7);
    const encoded = dataFrame(1234, 9, 12_345_678, payload);
    const decoded = decodeFrame(encoded);

    expect(decoded.type).toBe(FrameType.DATA);
    expect(decoded.streamId).toBe(1234);
    expect(decoded.seq).toBe(9);
    expect(decoded.offset).toBe(12_345_678);
    expect(decoded.payload).toEqual(payload);
  });

  test('supports offsets beyond 4 GiB', () => {
    const offset = 8 * 1024 ** 3 + 42;
    const decoded = decodeFrame(
      encodeFrame({
        type: FrameType.DATA,
        streamId: 1,
        seq: 1,
        offset,
        flags: 0,
        payload: new Uint8Array([1, 2, 3]),
      }),
    );
    expect(decoded.offset).toBe(offset);
  });

  test('rejects a corrupted header', () => {
    const encoded = dataFrame(1, 1, 0, new Uint8Array([1, 2, 3]));
    encoded[4] = (encoded[4] ?? 0) ^ 0xff;
    expect(() => decodeFrame(encoded)).toThrow(FrameError);
  });

  test('rejects a bad magic value', () => {
    const encoded = dataFrame(1, 1, 0, new Uint8Array([1]));
    encoded[0] = 0;
    expect(() => decodeFrame(encoded)).toThrow('Bad frame magic');
  });

  test('rejects truncated frames', () => {
    const encoded = dataFrame(1, 1, 0, new Uint8Array([1, 2, 3]));
    expect(() => decodeFrame(encoded.subarray(0, FRAME_HEADER_SIZE + 1))).toThrow(
      'Truncated frame',
    );
  });

  test('checksum of the zeroed header is stable', () => {
    const header = new Uint8Array(26).fill(3);
    expect(crc16(header)).toBe(crc16(header));
    expect(crc16(header)).not.toBe(0);
  });

  test('negotiates a safe payload size', () => {
    expect(maxPayloadSize(65_536)).toBe(65_536 - FRAME_HEADER_SIZE);
    expect(maxPayloadSize(256 * 1024)).toBe(256 * 1024 - FRAME_HEADER_SIZE);
    expect(maxPayloadSize(0)).toBe(16 * 1024);
    expect(maxPayloadSize(20)).toBe(16 * 1024);
  });
});
