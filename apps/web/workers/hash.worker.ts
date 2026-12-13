/// <reference lib="webworker" />

import { createBLAKE3, createSHA256 } from 'hash-wasm';
import { CRC32_INITIAL, crc32Hex, crc32Update } from '../lib/crc32';

export type HashAlgorithm = 'blake3' | 'sha256';

type HashRequest = { id: number; blob: Blob; algorithm?: HashAlgorithm };

type HashResponse = { id: number; hash?: string; crc32?: string; error?: string };

self.onmessage = async (event: MessageEvent<HashRequest>) => {
  const { id, blob, algorithm } = event.data;

  try {
    const hasher = algorithm === 'sha256' ? await createSHA256() : await createBLAKE3();
    hasher.init();
    const reader = blob.stream().getReader();
    let crc = CRC32_INITIAL;

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      hasher.update(value);
      crc = crc32Update(crc, value);
    }

    const response: HashResponse = { id, hash: hasher.digest('hex'), crc32: crc32Hex(crc) };
    self.postMessage(response);
  } catch (error) {
    const response: HashResponse = {
      id,
      error: error instanceof Error ? error.message : 'Hash failed',
    };
    self.postMessage(response);
  }
};

export {};
