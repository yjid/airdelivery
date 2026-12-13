import { DisplayNameSchema, SessionIdSchema } from '@airdelivery/protocol';

const HISTORY_KEY = 'airdelivery.device-history.v1';
const NEARBY_VISIBILITY_KEY = 'airdelivery.nearby-visible.v1';
const RECENT_VISIBILITY_KEY = 'airdelivery.presence-enabled.v1';
export const MAX_RECENT_DEVICES = 50;

export type RecentDevice = {
  sessionId: string;
  name: string;
  lastConnectedAt: number;
};

function storage(): Storage | null {
  return typeof window === 'undefined' ? null : window.localStorage;
}

function parseHistory(raw: string | null): RecentDevice[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (value): value is RecentDevice =>
          typeof value === 'object' &&
          value !== null &&
          SessionIdSchema.safeParse((value as RecentDevice).sessionId).success &&
          DisplayNameSchema.safeParse((value as RecentDevice).name).success &&
          Number.isFinite((value as RecentDevice).lastConnectedAt),
      )
      .slice(0, MAX_RECENT_DEVICES);
  } catch {
    return [];
  }
}

export function getRecentDevices(): RecentDevice[] {
  return parseHistory(storage()?.getItem(HISTORY_KEY) ?? null);
}

export function rememberDevice(
  device: Pick<RecentDevice, 'sessionId' | 'name'>,
  now = Date.now(),
): RecentDevice[] {
  const parsed = {
    sessionId: SessionIdSchema.safeParse(device.sessionId),
    name: DisplayNameSchema.safeParse(device.name),
  };
  if (!parsed.sessionId.success || !parsed.name.success) return getRecentDevices();

  const devices = [
    {
      sessionId: parsed.sessionId.data,
      name: parsed.name.data,
      lastConnectedAt: now,
    },
    ...getRecentDevices().filter((item) => item.sessionId !== device.sessionId),
  ].slice(0, MAX_RECENT_DEVICES);
  storage()?.setItem(HISTORY_KEY, JSON.stringify(devices));
  return devices;
}

export function clearRecentDevices(): void {
  storage()?.removeItem(HISTORY_KEY);
}

export function getNearbyVisibility(): boolean {
  const value = storage()?.getItem(NEARBY_VISIBILITY_KEY);
  return value !== 'false';
}

export function setNearbyVisibility(visible: boolean): void {
  storage()?.setItem(NEARBY_VISIBILITY_KEY, String(visible));
}

export function getRecentVisibility(): boolean {
  return storage()?.getItem(RECENT_VISIBILITY_KEY) !== 'false';
}

export function setRecentVisibility(visible: boolean): void {
  storage()?.setItem(RECENT_VISIBILITY_KEY, String(visible));
}
