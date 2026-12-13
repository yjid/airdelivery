'use client';

/**
 * In-app debug log.
 *
 * Everything is kept in a bounded ring buffer in this tab and mirrored to the
 * browser console when verbose logging is on. Nothing is ever sent to a server,
 * so it is safe to capture file names, byte offsets and ICE details here.
 *
 * Open the panel with the floating **Logs** capsule after enabling it in the
 * Nerd? connection panel (the choice is remembered), or load the page with
 * `?debug=1` to show it for that visit. Verbose mode is on by default during
 * development.
 */

export type DebugLevel = 'debug' | 'info' | 'warn' | 'error';

export type DebugEntry = {
  id: number;
  time: number;
  level: DebugLevel;
  scope: string;
  message: string;
  detail?: string;
};

export type DebugSnapshot = {
  version: number;
  entries: readonly DebugEntry[];
  verbose: boolean;
  /** Whether the floating Logs capsule is enabled (opt-in, persisted). */
  capsule: boolean;
  open: boolean;
  errors: number;
  warnings: number;
};

const MAX_ENTRIES = 1200;
const MAX_DETAIL_LENGTH = 4000;
const VERBOSE_KEY = 'airdelivery.debug.verbose';
const CAPSULE_KEY = 'airdelivery.debug.capsule';

let nextId = 1;
let entries: DebugEntry[] = [];
let version = 0;
let verbose = readInitialVerbose();
// Starts hidden so the server and first client render agree. The persisted
// choice is applied by `applyDebugPreferences()` after hydration.
let capsule = false;
let panelOpen = false;
let installed = false;

const listeners = new Set<() => void>();

let snapshot: DebugSnapshot = buildSnapshot();

function readStoredCapsule(): boolean {
  if (typeof window === 'undefined') return false;

  // Loading the page with `?debug` is an explicit, one-off request: show the
  // capsule for this visit even if it was previously turned off.
  try {
    if (new URLSearchParams(window.location.search).has('debug')) return true;
  } catch {
    // ignore
  }

  try {
    const stored = window.localStorage.getItem(CAPSULE_KEY);
    if (stored === '1') return true;
    if (stored === '0') return false;
  } catch {
    // Private mode can throw; fall through to the default.
  }

  return false;
}

/**
 * Applies the persisted capsule choice. Called after the first render so the
 * server HTML and the hydrated client agree on whether the capsule is shown.
 */
export function applyDebugPreferences(): void {
  if (typeof window === 'undefined') return;
  const next = readStoredCapsule();
  if (next === capsule) return;
  capsule = next;
  publish();
}

function readInitialVerbose(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const stored = window.localStorage.getItem(VERBOSE_KEY);
    if (stored === '1') return true;
    if (stored === '0') return false;
  } catch {
    // Private mode can throw; fall through to the defaults.
  }

  try {
    if (new URLSearchParams(window.location.search).has('debug')) return true;
  } catch {
    // ignore
  }

  return process.env.NODE_ENV !== 'production';
}

function truncate(value: string): string {
  return value.length > MAX_DETAIL_LENGTH ? `${value.slice(0, MAX_DETAIL_LENGTH)}…` : value;
}

function formatDetail(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (value === null) return 'null';
  if (typeof value === 'string') return truncate(value);

  if (value instanceof Error) {
    const stack = value.stack?.split('\n').slice(0, 6).join('\n');
    return truncate(`${value.name}: ${value.message}${stack ? `\n${stack}` : ''}`);
  }

  try {
    const seen = new WeakSet<object>();
    return truncate(
      JSON.stringify(value, (_key, current: unknown) => {
        if (typeof current === 'bigint') return current.toString();
        if (current instanceof Error) return `${current.name}: ${current.message}`;
        if (typeof current === 'object' && current !== null) {
          if (seen.has(current)) return '[circular]';
          seen.add(current);
        }
        return current;
      }),
    );
  } catch {
    return truncate(String(value));
  }
}

function buildSnapshot(): DebugSnapshot {
  let errors = 0;
  let warnings = 0;
  for (const entry of entries) {
    if (entry.level === 'error') errors += 1;
    else if (entry.level === 'warn') warnings += 1;
  }

  return {
    version,
    entries,
    verbose,
    capsule,
    open: panelOpen,
    errors,
    warnings,
  };
}

function publish(): void {
  version += 1;
  snapshot = buildSnapshot();
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // A broken listener must never take the logger down.
    }
  }
}

function mirrorToConsole(entry: DebugEntry): void {
  if (typeof console === 'undefined') return;
  if (!verbose && entry.level !== 'warn' && entry.level !== 'error') return;

  const stamp = new Date(entry.time).toTimeString().slice(0, 8);
  const prefix = `[airdelivery:${entry.scope}] ${stamp}`;
  const write =
    entry.level === 'error'
      ? console.error
      : entry.level === 'warn'
        ? console.warn
        : entry.level === 'info'
          ? console.info
          : console.debug;

  if (entry.detail === undefined) write(`${prefix} ${entry.message}`);
  else write(`${prefix} ${entry.message}`, entry.detail);
}

function write(level: DebugLevel, scope: string, message: string, detail?: unknown): void {
  if (level === 'debug' && !verbose) return;

  const entry: DebugEntry = {
    id: nextId++,
    time: Date.now(),
    level,
    scope,
    message,
    detail: formatDetail(detail),
  };

  entries = [...(entries.length >= MAX_ENTRIES ? entries.slice(1) : entries), entry];

  mirrorToConsole(entry);
  publish();
}

export type Logger = {
  debug: (message: string, detail?: unknown) => void;
  info: (message: string, detail?: unknown) => void;
  warn: (message: string, detail?: unknown) => void;
  error: (message: string, detail?: unknown) => void;
};

export function logger(scope: string): Logger {
  return {
    debug: (message, detail) => write('debug', scope, message, detail),
    info: (message, detail) => write('info', scope, message, detail),
    warn: (message, detail) => write('warn', scope, message, detail),
    error: (message, detail) => write('error', scope, message, detail),
  };
}

export function subscribeDebug(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDebugSnapshot(): DebugSnapshot {
  return snapshot;
}

export function isVerboseLogging(): boolean {
  return verbose;
}

export function setVerboseLogging(enabled: boolean): void {
  if (verbose === enabled) return;
  verbose = enabled;
  try {
    window.localStorage.setItem(VERBOSE_KEY, enabled ? '1' : '0');
  } catch {
    // Persisting the preference is best-effort.
  }
  logger('debug').info(enabled ? 'Verbose logging enabled' : 'Verbose logging disabled');
  publish();
}

export function isDebugPanelOpen(): boolean {
  return panelOpen;
}

export function isDebugCapsuleEnabled(): boolean {
  return capsule;
}

/**
 * Show or hide the floating Logs capsule. The choice is persisted so a
 * developer only enables it once; the default is hidden.
 */
export function setDebugCapsuleEnabled(enabled: boolean): void {
  if (capsule === enabled) return;
  capsule = enabled;
  if (!enabled) panelOpen = false;

  try {
    window.localStorage.setItem(CAPSULE_KEY, enabled ? '1' : '0');
  } catch {
    // Persisting the preference is best-effort.
  }

  logger('debug').info(enabled ? 'Debug capsule enabled' : 'Debug capsule disabled');
  publish();
}

export function setDebugPanelOpen(open: boolean): void {
  if (panelOpen === open) return;
  panelOpen = open;
  publish();
}

export function openDebugLog(): void {
  setDebugPanelOpen(true);
}

export function closeDebugLog(): void {
  setDebugPanelOpen(false);
}

export function clearDebugLog(): void {
  entries = [];
  publish();
}

function environmentLines(): string[] {
  if (typeof navigator === 'undefined') return ['environment: unavailable'];

  const connection = (
    navigator as Navigator & {
      connection?: { effectiveType?: string; type?: string; downlink?: number; rtt?: number };
    }
  ).connection;

  return [
    `user agent: ${navigator.userAgent}`,
    `platform: ${navigator.platform || 'unknown'}`,
    `language: ${navigator.language}`,
    `url: ${typeof location === 'undefined' ? 'unknown' : location.href}`,
    `secure context: ${typeof isSecureContext === 'undefined' ? 'unknown' : isSecureContext}`,
    `hardware concurrency: ${navigator.hardwareConcurrency ?? 'unknown'}`,
    `device memory: ${
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 'unknown'
    } GB`,
    connection
      ? `network: ${connection.effectiveType ?? '?'} (type=${connection.type ?? '?'}, downlink=${
          connection.downlink ?? '?'
        } Mbps, rtt=${connection.rtt ?? '?'} ms)`
      : 'network: unknown',
  ];
}

/** A plain-text report that is safe to paste into a bug report. */
export function exportDebugLog(): string {
  const lines = [
    'AirDelivery debug log',
    `exported: ${new Date().toISOString()}`,
    `verbose: ${verbose}`,
    ...environmentLines(),
    '',
  ];

  if (entries.length === 0) {
    lines.push('(no log entries)');
    return lines.join('\n');
  }

  for (const entry of entries) {
    const time = new Date(entry.time).toISOString();
    const detail = entry.detail ? `\n    ${entry.detail.replace(/\n/g, '\n    ')}` : '';
    lines.push(
      `${time} ${entry.level.toUpperCase().padEnd(5)} [${entry.scope}] ${entry.message}${detail}`,
    );
  }

  return lines.join('\n');
}

/**
 * Capture uncaught errors and unhandled rejections. Called once from the
 * workspace; repeated calls are ignored.
 */
export function installDebugCapture(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  const log = logger('window');

  window.addEventListener('error', (event) => {
    log.error('Uncaught error', event.error ?? event.message);
  });

  window.addEventListener('unhandledrejection', (event) => {
    log.error('Unhandled promise rejection', event.reason);
  });

  document.addEventListener('visibilitychange', () => {
    log.info(document.visibilityState === 'hidden' ? 'Page hidden' : 'Page visible');
  });

  window.addEventListener('pagehide', () => log.info('Page hidden (pagehide)'));

  // Handy from DevTools: run `airdelivery.log()` to print the report, or
  // `airdelivery.copy()` to put it on the clipboard.
  (window as Window & { airdelivery?: unknown }).airdelivery = {
    log: () => exportDebugLog(),
    entries: () => getDebugSnapshot().entries,
    clear: clearDebugLog,
    open: openDebugLog,
    copy: () => navigator.clipboard.writeText(exportDebugLog()),
  };

  log.info('Debug capture installed', environmentLines());
}
