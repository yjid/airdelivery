import { describe, expect, test } from 'bun:test';
import {
  clearDebugLog,
  exportDebugLog,
  getDebugSnapshot,
  logger,
  setDebugCapsuleEnabled,
  setDebugPanelOpen,
  setVerboseLogging,
} from './debug';

function scoped(scope: string) {
  return getDebugSnapshot().entries.filter((entry) => entry.scope === scope);
}

describe('debug log', () => {
  test('records info/warn/error and exports readable text', () => {
    clearDebugLog();
    const log = logger('test');

    log.info('hello', { a: 1 });
    log.warn('careful');
    log.error('boom', new Error('nope'));

    const snapshot = getDebugSnapshot();
    expect(snapshot.entries.length).toBe(3);
    expect(snapshot.errors).toBe(1);
    expect(snapshot.warnings).toBe(1);

    const text = exportDebugLog();
    expect(text).toContain('[test] hello');
    expect(text).toContain('"a":1');
    expect(text).toContain('[test] boom');
    expect(text).toContain('Error: nope');
  });

  test('debug entries only appear in verbose mode', () => {
    setVerboseLogging(false);
    clearDebugLog();

    logger('test').debug('hidden');
    expect(scoped('test')).toHaveLength(0);

    setVerboseLogging(true);
    clearDebugLog();
    logger('test').debug('shown');
    expect(scoped('test')).toHaveLength(1);
    expect(scoped('test')[0]?.level).toBe('debug');

    setVerboseLogging(false);
  });

  test('clearing empties the buffer', () => {
    logger('test').error('keep me? no');
    clearDebugLog();
    expect(getDebugSnapshot().entries).toHaveLength(0);
  });

  test('the capsule is opt-in and disabling it closes the panel', () => {
    setDebugCapsuleEnabled(false);
    setDebugPanelOpen(false);
    expect(getDebugSnapshot().capsule).toBe(false);

    setDebugCapsuleEnabled(true);
    expect(getDebugSnapshot().capsule).toBe(true);

    setDebugPanelOpen(true);
    setDebugCapsuleEnabled(false);

    const snapshot = getDebugSnapshot();
    expect(snapshot.capsule).toBe(false);
    expect(snapshot.open).toBe(false);
  });
});
