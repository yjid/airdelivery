/**
 * AirDelivery binary data-channel framing.
 *
 * All integers are little-endian. The header is deliberately fixed-size so the
 * receive loop never has to parse variable-length strings per chunk.
 *
 *   0..1   magic 0xAD1F
 *   2      version (1)
 *   3      type (see FrameType)
 *   4..7   streamId
 *   8..11  sequence number
 *   12..15 offset low 32 bits
 *   16..19 offset high 32 bits
 *   20..23 payload length
 *   24..25 flags
 *   26..27 header CRC16-CCITT (computed with these bytes zeroed)
 *   28..   payload
 */

export const FRAME_MAGIC = 0xad1f;
export const FRAME_VERSION = 1;
export const FRAME_HEADER_SIZE = 28;

export const FrameType = {
  DATA: 1,
} as const;

export type FrameType = (typeof FrameType)[keyof typeof FrameType];

export type Frame = {
  type: FrameType;
  streamId: number;
  seq: number;
  offset: number;
  flags: number;
  payload: Uint8Array;
};

export class FrameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FrameError';
  }
}

export function crc16(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let crc = 0xffff;
  for (let i = start; i < end; i++) {
    crc ^= bytes[i]! << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

export function maxPayloadSize(maxMessageSize: number | undefined): number {
  if (!maxMessageSize || maxMessageSize <= FRAME_HEADER_SIZE) return 16 * 1024;
  return Math.max(1024, Math.min(256 * 1024, maxMessageSize - FRAME_HEADER_SIZE));
}

export function encodeFrame(frame: Frame): Uint8Array {
  const { type, streamId, seq, offset, flags, payload } = frame;

  if (payload.byteLength > 0xffffffff) throw new FrameError('Payload too large');
  if (streamId < 0 || streamId > 0xffffffff) throw new FrameError('Invalid stream id');
  if (offset < 0 || !Number.isSafeInteger(offset)) throw new FrameError('Invalid offset');

  const out = new Uint8Array(FRAME_HEADER_SIZE + payload.byteLength);
  const view = new DataView(out.buffer);

  view.setUint16(0, FRAME_MAGIC, true);
  view.setUint8(2, FRAME_VERSION);
  view.setUint8(3, type);
  view.setUint32(4, streamId >>> 0, true);
  view.setUint32(8, seq >>> 0, true);
  view.setUint32(12, offset >>> 0, true);
  view.setUint32(16, Math.floor(offset / 0x1_0000_0000) >>> 0, true);
  view.setUint32(20, payload.byteLength, true);
  view.setUint16(24, flags, true);
  view.setUint16(26, 0, true);
  view.setUint16(26, crc16(out, 0, 26), true);

  out.set(payload, FRAME_HEADER_SIZE);
  return out;
}

export function decodeFrame(input: ArrayBuffer | ArrayBufferView): Frame {
  const bytes =
    input instanceof Uint8Array
      ? input
      : input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);

  if (bytes.byteLength < FRAME_HEADER_SIZE) throw new FrameError('Frame too short');

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (view.getUint16(0, true) !== FRAME_MAGIC) throw new FrameError('Bad frame magic');
  if (view.getUint8(2) !== FRAME_VERSION) throw new FrameError('Unsupported frame version');

  const expectedCrc = view.getUint16(26, true);
  if (expectedCrc !== 0 && crc16(bytes, 0, 26) !== expectedCrc) {
    throw new FrameError('Header checksum mismatch');
  }

  const type = view.getUint8(3) as FrameType;
  const streamId = view.getUint32(4, true);
  const seq = view.getUint32(8, true);
  const offset = view.getUint32(12, true) + view.getUint32(16, true) * 0x1_0000_0000;
  const length = view.getUint32(20, true);
  const flags = view.getUint16(24, true);

  if (FRAME_HEADER_SIZE + length > bytes.byteLength) throw new FrameError('Truncated frame');

  return {
    type,
    streamId,
    seq,
    offset: Number.isSafeInteger(offset) ? offset : -1,
    flags,
    payload: bytes.subarray(FRAME_HEADER_SIZE, FRAME_HEADER_SIZE + length),
  };
}

export function dataFrame(
  streamId: number,
  seq: number,
  offset: number,
  payload: Uint8Array,
  flags = 0,
): Uint8Array {
  return encodeFrame({ type: FrameType.DATA, streamId, seq, offset, flags, payload });
}
