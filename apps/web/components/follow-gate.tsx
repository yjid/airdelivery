'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Lock } from 'lucide-react';
import { X_URL } from '@/lib/links';
import { XLogo } from '@/components/social-links';

/**
 * Required before the first send. Following cannot be verified without X
 * authorisation, so the click and redirect is what satisfies the condition.
 */
export default function FollowGate({ open, onFollow }: { open: boolean; onFollow: () => void }) {
  const linkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    linkRef.current?.focus();

    const keepFocusOnFollow = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      event.preventDefault();
      linkRef.current?.focus();
    };

    document.addEventListener('keydown', keepFocusOnFollow, true);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', keepFocusOnFollow, true);
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-zinc-950/60 p-4 backdrop-blur-md">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="follow-gate-title"
        aria-describedby="follow-gate-description"
        className="my-auto w-full max-w-[420px] overflow-hidden rounded-[2rem] bg-[var(--paper)] shadow-[0_40px_100px_-24px_rgba(0,0,0,0.6)] ring-1 ring-black/[0.06] dark:bg-zinc-900 dark:ring-white/10"
      >
        <div className="flex items-center gap-2 border-b border-cobalt/15 bg-cobalt/[0.07] px-6 py-2.5 text-[11px] font-medium text-cobalt sm:px-7 dark:border-cobalt/20 dark:bg-cobalt/[0.12]">
          <Lock aria-hidden className="h-3.5 w-3.5 shrink-0" />
          Required before your first send
        </div>

        <div className="px-6 pt-5 pb-5 sm:px-7 sm:pt-5 sm:pb-6">
          <div className="flex items-center gap-3">
            <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/15">
              <Image
                src="/icons/yash.jpg"
                alt="Yash Jangid"
                width={44}
                height={44}
                className="h-full w-full object-cover"
                priority
              />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Yash Jangid
              </p>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">@imgochi</p>
            </div>
          </div>

          <h2
            id="follow-gate-title"
            className="mt-5 text-[1.6rem] leading-[1.15] font-semibold tracking-tight text-zinc-950 dark:text-white"
          >
            Follow to send your files
          </h2>
          <p
            id="follow-gate-description"
            className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400"
          >
            AirDelivery is free, independent, and built by one person. Following along on X is the
            only thing I ask.
          </p>

          <a
            ref={linkRef}
            href={X_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onFollow}
            className="mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-zinc-950 px-5 py-3.5 text-[15px] font-semibold text-white transition hover:bg-cobalt focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cobalt dark:bg-white dark:text-zinc-950 dark:hover:bg-cobalt dark:hover:text-white"
          >
            <XLogo className="h-4 w-4" />
            Follow @imgochi on X
          </a>

          <p className="mt-3 text-center text-xs leading-5 text-zinc-500 dark:text-zinc-400">
            Opens X in a new tab. Follow, then come back here to send. You won&apos;t see this
            again.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
