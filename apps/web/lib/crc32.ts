/**
 * CRC-32 (ISO-HDLC / zlib) in plain JavaScript.
 *
 * This is a transport-integrity cross-check that runs next to BLAKE3. It is
 * computed over the same bytes but does not depend on WebAssembly or any
 * SIMD/CPU feature, so a misbehaving hash implementation on one device cannot
 * turn a complete transfer into a false "checksum mismatch".
 *
 * It is not a cryptographic digest: a peer that wanted to lie already controls
 * the expected hash, so this only strengthens integrity detection, not
 * authenticity.
 */

const TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index++) {
    let value = index;
    for (let bit = 0; bit < 8; bit++) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

/** Start with 0xffffffff, feed every chunk, then call `crc32Hex`. */
export function crc32Update(state: number, bytes: Uint8Array): number {
  let crc = state;
  for (let index = 0; index < bytes.length; index++) {
    crc = TABLE[(crc ^ bytes[index]!) & 0xff]! ^ (crc >>> 8);
  }
  return crc;
}

export const CRC32_INITIAL = 0xffffffff;

export function crc32Hex(state: number): string {
  return ((state ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}
