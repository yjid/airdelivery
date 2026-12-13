'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Bug, Copy, Download, Trash2, X } from 'lucide-react';
import {
  applyDebugPreferences,
  clearDebugLog,
  closeDebugLog,
  exportDebugLog,
  getDebugSnapshot,
  openDebugLog,
  setVerboseLogging,
  subscribeDebug,
  type DebugEntry,
  type DebugLevel,
} from '@/lib/debug';
import { Switch } from '@/components/ui/switch';

const levelStyles: Record<DebugLevel, string> = {
  debug: 'text-zinc-500 dark:text-zinc-500',
  info: 'text-zinc-700 dark:text-zinc-300',
  warn: 'text-amber-600 dark:text-amber-400',
  error: 'text-red-600 dark:text-red-400',
};

const levelLabels: Record<DebugLevel, string> = {
  debug: 'DBG',
  info: 'INF',
  warn: 'WRN',
  error: 'ERR',
};

function formatTime(time: number): string {
  const date = new Date(time);
  return `${date.toTimeString().slice(0, 8)}.${String(date.getMilliseconds()).padStart(3, '0')}`;
}

function matches(entry: DebugEntry, needle: string): boolean {
  if (!needle) return true;
  const query = needle.toLowerCase();
  return (
    entry.scope.toLowerCase().includes(query) ||
    entry.message.toLowerCase().includes(query) ||
    (entry.detail?.toLowerCase().includes(query) ?? false)
  );
}

export default function DebugPanel() {
  const snapshot = useSyncExternalStore(subscribeDebug, getDebugSnapshot, getDebugSnapshot);
  const [filter, setFilter] = useState('');
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'failed'>('idle');
  const listRef = useRef<HTMLDivElement>(null);
  const pinnedToBottom = useRef(true);

  // `?debug` opens the panel on load so the URL alone is enough to start
  // collecting and reading a report. The saved capsule preference is applied
  // after hydration to keep the first render consistent.
  useEffect(() => {
    applyDebugPreferences();
    try {
      if (new URLSearchParams(window.location.search).has('debug')) openDebugLog();
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!snapshot.open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeDebugLog();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snapshot.open]);

  useEffect(() => {
    const list = listRef.current;
    if (!snapshot.open || !list || !pinnedToBottom.current) return;
    list.scrollTop = list.scrollHeight;
  }, [snapshot.version, snapshot.open, filter, errorsOnly]);

  useEffect(() => {
    if (copied === 'idle') return;
    const timer = window.setTimeout(() => setCopied('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const visible = useMemo(
    () =>
      snapshot.entries.filter(
        (entry) => (!errorsOnly || entry.level === 'error') && matches(entry, filter),
      ),
    // `entries` is appended in place, so the version counter is what signals
    // that the buffer changed.
    [snapshot.entries, snapshot.version, errorsOnly, filter],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportDebugLog());
      setCopied('ok');
    } catch {
      setCopied('failed');
    }
  };

  const download = () => {
    const blob = new Blob([exportDebugLog()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `airdelivery-debug-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const badge = snapshot.errors > 0 ? snapshot.errors : snapshot.warnings;

  return (
    <>
      {/* Portalled to the body so the capsule stacks above the footer and stays
          clickable; the workspace wrapper creates its own z-10 context. */}
      {snapshot.capsule &&
        !snapshot.open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed bottom-20 left-3 z-[90] print:hidden sm:bottom-[6.5rem]">
            <button
              type="button"
              onClick={openDebugLog}
              data-testid="debug-log-button"
              title="Open the in-app debug log"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[var(--paper)]/90 px-2.5 py-1.5 text-xs font-medium text-zinc-600 shadow-sm backdrop-blur transition-colors hover:text-zinc-900 dark:border-white/10 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:text-white"
            >
              <Bug className="h-3.5 w-3.5" aria-hidden />
              Logs
              {badge > 0 && (
                <span
                  className={`inline-flex min-w-[2.5rem] justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    snapshot.errors > 0
                      ? 'bg-red-500/15 text-red-600 dark:text-red-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {badge}
                  {snapshot.errors > 0 ? ' err' : ''}
                </span>
              )}
            </button>
          </div>,
          document.body,
        )}

      {snapshot.open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[210] flex items-end justify-center bg-black/50 p-2 backdrop-blur-sm sm:items-center sm:p-4"
            onClick={closeDebugLog}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="debug-log-title"
              className="flex h-[85dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-[var(--paper)] text-zinc-900 shadow-2xl ring-1 ring-black/10 sm:h-[80dvh] dark:bg-zinc-950 dark:text-zinc-100 dark:ring-white/10"
              onClick={(event) => event.stopPropagation()}
            >
              <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-black/5 px-3 py-2.5 sm:px-4 dark:border-white/10">
                <Bug className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden />
                <h2 id="debug-log-title" className="mr-auto text-sm font-semibold">
                  Debug log
                  <span className="ml-2 text-xs font-normal text-zinc-500 tabular-nums">
                    {snapshot.entries.length} entries
                    {snapshot.errors > 0 ? ` · ${snapshot.errors} errors` : ''}
                  </span>
                </h2>

                <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                  <Switch
                    checked={snapshot.verbose}
                    onCheckedChange={setVerboseLogging}
                    id="debug-verbose-toggle"
                  />
                  Verbose
                </label>

                <button
                  type="button"
                  onClick={() => void copy()}
                  title="Copy the full log as text"
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-zinc-600 transition hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                  {copied === 'ok' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={download}
                  title="Download the full log as a text file"
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-zinc-600 transition hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden />
                  Save
                </button>
                <button
                  type="button"
                  onClick={clearDebugLog}
                  title="Clear the log"
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-zinc-600 transition hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  Clear
                </button>
                <button
                  type="button"
                  onClick={closeDebugLog}
                  aria-label="Close debug log"
                  className="rounded-full p-1.5 text-zinc-500 transition hover:bg-black/5 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </header>

              <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-black/5 px-3 py-2 sm:px-4 dark:border-white/10">
                <input
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  placeholder="Filter by scope, message or detail…"
                  aria-label="Filter debug log"
                  className="min-h-8 min-w-0 flex-1 rounded-md bg-black/[0.04] px-2.5 py-1 font-mono text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-1 focus:ring-cobalt/40 dark:bg-white/[0.06] dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
                <button
                  type="button"
                  onClick={() => setErrorsOnly((value) => !value)}
                  aria-pressed={errorsOnly}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    errorsOnly
                      ? 'bg-red-500/15 text-red-600 dark:text-red-300'
                      : 'text-zinc-600 hover:bg-black/5 dark:text-zinc-300 dark:hover:bg-white/10'
                  }`}
                >
                  Errors only
                </button>
                <span className="text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                  {visible.length} shown
                </span>
              </div>

              <div
                ref={listRef}
                onScroll={(event) => {
                  const list = event.currentTarget;
                  pinnedToBottom.current =
                    list.scrollHeight - list.scrollTop - list.clientHeight < 48;
                }}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2 font-mono text-[11px] leading-relaxed sm:px-4"
              >
                {visible.length === 0 ? (
                  <p className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {snapshot.entries.length === 0
                      ? 'No entries yet. Connect or start a transfer to capture activity.'
                      : 'No entries match this filter.'}
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {visible.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex gap-2 break-words rounded px-1 py-0.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                      >
                        <span className="shrink-0 text-zinc-400 tabular-nums dark:text-zinc-500">
                          {formatTime(entry.time)}
                        </span>
                        <span
                          className={`w-8 shrink-0 font-semibold ${levelStyles[entry.level]}`}
                          aria-label={entry.level}
                        >
                          {levelLabels[entry.level]}
                        </span>
                        <span className="w-20 shrink-0 truncate text-cobalt dark:text-blue-300">
                          {entry.scope}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={levelStyles[entry.level]}>{entry.message}</span>
                          {entry.detail && (
                            <span className="mt-0.5 block whitespace-pre-wrap break-all text-zinc-500 dark:text-zinc-400">
                              {entry.detail}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <footer className="shrink-0 border-t border-black/5 px-3 py-2 text-[11px] leading-snug text-zinc-500 sm:px-4 dark:border-white/10 dark:text-zinc-400">
                Stored in this tab only — nothing is uploaded. Add <code>?debug=1</code> to the URL
                to capture verbose logs from page load. Reloading clears entries.
              </footer>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
