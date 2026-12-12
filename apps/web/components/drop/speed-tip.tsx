'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, TriangleAlert, X, Zap } from 'lucide-react';
import type { SpeedAdvice } from '@/lib/networkAdvice';
import { useToast } from '@/components/toast';

const DISMISS_KEY = 'airdelivery.speed-tips.v1';

function readDismissed(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.sessionStorage.getItem(DISMISS_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((value): value is string => typeof value === 'string'));
  } catch {
    return new Set();
  }
}

function writeDismissed(ids: Set<string>) {
  try {
    window.sessionStorage.setItem(DISMISS_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage can be unavailable in private modes; dismissal is best-effort.
  }
}

export default function SpeedTip({
  advice,
  onChooseSaveFolder,
}: {
  advice: SpeedAdvice;
  onChooseSaveFolder: () => void;
}) {
  const { toast } = useToast();
  const [dismissed, setDismissed] = useState(readDismissed);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toasted = useRef<string | null>(null);

  const visible = !dismissed.has(advice.id);
  const warning = advice.tone === 'warning';
  const Icon = warning ? TriangleAlert : Zap;

  useEffect(() => {
    setOpen(false);
  }, [advice.id]);

  useEffect(() => {
    if (!visible || !warning || toasted.current === advice.id) return;
    toasted.current = advice.id;
    toast('Speed tip available');
  }, [advice.id, advice.title, toast, visible, warning]);

  useEffect(() => {
    if (!open) return;

    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!visible) return null;

  const dismiss = () => {
    const next = new Set(dismissed);
    next.add(advice.id);
    setDismissed(next);
    writeDismissed(next);
    setOpen(false);
  };

  const runAction = () => {
    if (advice.action?.type === 'choose-save-folder') onChooseSaveFolder();
  };

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute bottom-3 right-3 z-30 flex w-[min(92vw,22rem)] flex-col items-end gap-2 sm:bottom-5 sm:right-5"
    >
      {open && (
        <div
          id="speed-tip-card"
          role="dialog"
          aria-modal="false"
          aria-labelledby="speed-tip-title"
          className="pointer-events-auto max-h-[min(70svh,calc(100dvh-7rem))] w-full overflow-y-auto rounded-2xl border border-black/10 bg-[var(--paper)] p-4 text-sm shadow-[0_18px_48px_-20px_rgba(0,0,0,0.35)] dark:border-white/10 dark:bg-zinc-900"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span
                className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  warning
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    : 'bg-cobalt/10 text-cobalt'
                }`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p
                  id="speed-tip-title"
                  className="font-semibold leading-snug text-zinc-900 dark:text-zinc-50"
                >
                  {advice.title}
                </p>
                <p className="mt-1 leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {advice.body}
                </p>
                {advice.hint && (
                  <p className="mt-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {advice.hint}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close speed tip"
              className="shrink-0 rounded-full p-1 text-zinc-400 transition hover:bg-black/5 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismiss}
              className="rounded-full px-3 py-2 text-xs font-medium text-zinc-500 transition hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              Dismiss
            </button>
            {advice.action && (
              <button
                type="button"
                onClick={runAction}
                className="rounded-full bg-cobalt px-3.5 py-2 text-xs font-medium text-white transition hover:opacity-90"
              >
                {advice.action.label}
              </button>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls="speed-tip-card"
        className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-black/10 bg-[var(--paper)]/90 px-3.5 py-2 text-xs font-medium text-zinc-700 shadow-lg shadow-black/10 backdrop-blur transition hover:bg-[var(--paper)] dark:border-white/10 dark:bg-zinc-900/90 dark:text-zinc-200 dark:hover:bg-zinc-900 sm:text-sm"
      >
        <span className="relative inline-flex h-4 w-4 items-center justify-center">
          <Icon className={`h-4 w-4 ${warning ? 'text-amber-500' : 'text-cobalt'}`} />
          {warning && (
            <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500" />
          )}
        </span>
        Speed tip
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
      </button>
    </div>
  );
}
