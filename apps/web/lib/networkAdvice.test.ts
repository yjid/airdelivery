import { describe, expect, test } from 'bun:test';
import type { ConnectionInfo } from './peer';
import type { RecvTransfer } from '@/hooks/useFileTransfer';
import { buildSpeedAdvice, type SpeedAdviceInput } from './networkAdvice';

const MB = 1024 * 1024;

const base: SpeedAdviceInput = {
  permission: 'granted',
  connection: { path: 'unknown' },
  queue: [],
  recvQueue: [],
  saveFolder: null,
  fsSupported: true,
  network: { saveData: false },
  storage: null,
  touch: false,
  wakeLockSupported: true,
};

function relay(patch: Partial<ConnectionInfo>): ConnectionInfo {
  return { path: 'relay', ...patch };
}

function recv(size: number): RecvTransfer {
  return {
    type: 'receive',
    transferId: 't1',
    streamId: 1,
    directoryPath: 'big.bin',
    name: 'big.bin',
    size,
    received: 0,
    progress: 0,
    status: 'receiving',
  };
}

describe('buildSpeedAdvice priority', () => {
  test('stays quiet on a direct connection with nothing to fix', () => {
    expect(buildSpeedAdvice({ ...base, connection: { path: 'direct' } })).toBeNull();
  });

  test('flags blocked UDP before local-network permission', () => {
    const advice = buildSpeedAdvice({
      ...base,
      permission: 'denied',
      connection: relay({
        localCandidates: { host: 0, srflx: 0, prflx: 0, relay: 1, total: 1 },
        remoteCandidates: { host: 0, srflx: 0, prflx: 0, relay: 1, total: 1 },
      }),
    });
    expect(advice?.id).toBe('relay-udp-blocked');
  });

  test('flags local network permission denial', () => {
    expect(buildSpeedAdvice({ ...base, permission: 'denied' })?.id).toBe('local-network-denied');
  });

  test('distinguishes unreachable host candidates from NAT failure', () => {
    const host = buildSpeedAdvice({
      ...base,
      connection: relay({
        localCandidates: { host: 1, srflx: 1, prflx: 0, relay: 1, total: 3 },
        remoteCandidates: { host: 1, srflx: 1, prflx: 0, relay: 1, total: 3 },
      }),
    });
    expect(host?.id).toBe('relay-host-blocked');

    const nat = buildSpeedAdvice({
      ...base,
      connection: relay({
        localCandidates: { host: 0, srflx: 1, prflx: 0, relay: 1, total: 2 },
        remoteCandidates: { host: 0, srflx: 1, prflx: 0, relay: 1, total: 2 },
      }),
    });
    expect(nat?.id).toBe('relay-nat');
  });

  test('suggests a save folder for large incoming files on Chromium', () => {
    const advice = buildSpeedAdvice({
      ...base,
      connection: { path: 'direct' },
      recvQueue: [recv(200 * MB)],
    });
    expect(advice?.id).toBe('save-folder');
    expect(advice?.action?.type).toBe('choose-save-folder');
  });

  test('warns when origin storage is too small for a large OPFS receive', () => {
    const advice = buildSpeedAdvice({
      ...base,
      connection: { path: 'direct' },
      recvQueue: [recv(400 * MB)],
      storage: { quota: 500 * MB, usage: 450 * MB },
    });
    expect(advice?.id).toBe('low-storage');
  });

  test('recommends Chrome/Edge when the browser cannot stream large files', () => {
    const advice = buildSpeedAdvice({
      ...base,
      connection: { path: 'direct' },
      fsSupported: false,
      recvQueue: [recv(300 * MB)],
    });
    expect(advice?.id).toBe('browser-large-file');
    expect(advice?.tone).toBe('warning');
  });

  test('flags cellular for large transfers', () => {
    const advice = buildSpeedAdvice({
      ...base,
      connection: { path: 'direct' },
      saveFolder: 'Downloads',
      network: { saveData: false, type: 'cellular' },
      recvQueue: [recv(200 * MB)],
    });
    expect(advice?.id).toBe('cellular');
  });

  test('reminds touch devices without Wake Lock to stay awake', () => {
    const advice = buildSpeedAdvice({
      ...base,
      connection: { path: 'direct' },
      saveFolder: 'Downloads',
      touch: true,
      wakeLockSupported: false,
      recvQueue: [recv(200 * MB)],
    });
    expect(advice?.id).toBe('keep-screen-on');
  });
});
