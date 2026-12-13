import { afterEach, describe, expect, it } from 'bun:test';
import {
  clearRecentDevices,
  getNearbyVisibility,
  getRecentVisibility,
  getRecentDevices,
  rememberDevice,
  setNearbyVisibility,
  setRecentVisibility,
} from './device-history';

const originalWindow = globalThis.window;

function useMemoryStorage() {
  const values = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { localStorage },
  });
}

afterEach(() => {
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: originalWindow,
  });
});

describe('device history', () => {
  it('keeps the most recently connected 50 devices without duplicates', () => {
    useMemoryStorage();
    for (let index = 0; index < 51; index++) {
      rememberDevice({ sessionId: `device_${index}`, name: `Device ${index}` }, index);
    }

    expect(getRecentDevices()).toHaveLength(50);
    expect(getRecentDevices()[0]?.sessionId).toBe('device_50');
    expect(getRecentDevices().some((device) => device.sessionId === 'device_0')).toBe(false);

    rememberDevice({ sessionId: 'device_25', name: 'Renamed' }, 100);
    expect(getRecentDevices()).toHaveLength(50);
    expect(getRecentDevices()[0]).toEqual({
      sessionId: 'device_25',
      name: 'Renamed',
      lastConnectedAt: 100,
    });
  });

  it('clears history and stores visibility preferences locally', () => {
    useMemoryStorage();
    expect(getNearbyVisibility()).toBe(true);
    expect(getRecentVisibility()).toBe(true);

    rememberDevice({ sessionId: 'device_1', name: 'Device' }, 1);
    setNearbyVisibility(false);
    setRecentVisibility(true);
    expect(getNearbyVisibility()).toBe(false);
    expect(getRecentVisibility()).toBe(true);

    clearRecentDevices();
    setNearbyVisibility(true);
    setRecentVisibility(false);
    expect(getRecentDevices()).toEqual([]);
    expect(getNearbyVisibility()).toBe(true);
    expect(getRecentVisibility()).toBe(false);
  });
});
