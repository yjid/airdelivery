/// <reference lib="webworker" />

import { createSHA256 } from 'hash-wasm';

type HashRequest = { id: number; blob: Blob };

type HashResponse = { id: number; hash?: string; error?: string };

self.onmessage = async (event: MessageEvent<HashRequest>) => {
  const { id, blob } = event.data;

  try {
    const hasher = await createSHA256();
    hasher.init();
    const reader = blob.stream().getReader();

    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) hasher.update(value);
    }

    const response: HashResponse = { id, hash: hasher.digest('hex') };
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
