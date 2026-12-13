'use client';

import Image from 'next/image';
import { Coffee, Github } from 'lucide-react';
import { BUY_ME_A_COFFEE_URL, GITHUB_REPO, X_URL } from '@/lib/links';

/** Branded support link for the footer. */
export function BuyMeACoffeeButton({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <a
      href={BUY_ME_A_COFFEE_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="Buy me a coffee"
      aria-label="Buy me a coffee"
      className={`${
        compact
          ? 'group relative inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#ffdd00] shadow-md transition-all duration-200 hover:w-[170px] hover:drop-shadow-xl focus-visible:w-[170px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffdd00]'
          : 'inline-flex h-12 w-[170px] shrink-0 items-center justify-center rounded-xl drop-shadow-md transition duration-200 hover:drop-shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffdd00]'
      } ${className}`}
    >
      {compact && (
        <Coffee className="h-6 w-6 text-zinc-950 group-hover:hidden group-focus-visible:hidden" />
      )}
      <img
        src="/icons/buy-me-a-coffee.png"
        alt="Buy me a coffee"
        width={170}
        height={48}
        className={
          compact
            ? 'absolute right-0 hidden h-12 w-[170px] rounded-xl group-hover:block group-focus-visible:block'
            : 'block h-12 w-[170px] rounded-xl'
        }
      />
    </a>
  );
}

export function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

/** Quiet GitHub link for the header: no pill, no count. */
export function GitHubStarButton({ className = '' }: { className?: string }) {
  return (
    <a
      href={GITHUB_REPO}
      target="_blank"
      rel="noopener noreferrer"
      title="Star AirDelivery on GitHub"
      aria-label="Star AirDelivery on GitHub"
      className={`inline-flex h-9 items-center gap-2 text-sm font-medium text-zinc-700 transition hover:text-cobalt dark:text-zinc-200 dark:hover:text-cobalt ${className}`}
    >
      <Github className="h-4 w-4" />
      <span className="hidden sm:inline">Star on GitHub</span>
    </a>
  );
}

/** Footer follow link. A small glint sweeps the avatar instead of a shiny pill. */
export function XFollowButton({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <a
        href={X_URL}
        target="_blank"
        rel="noopener noreferrer"
        title="It's free — follow @imgochi on X"
        aria-label="Follow @imgochi on X — it's free, let's connect"
        className={`group relative inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--paper)] shadow-md ring-1 ring-black/10 transition-all duration-200 hover:w-[260px] hover:rounded-full focus-visible:w-[260px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cobalt dark:ring-white/15 ${className}`}
      >
        <XLogo className="h-5 w-5 shrink-0 text-zinc-600 group-hover:hidden group-focus-visible:hidden dark:text-zinc-300" />
        <span className="absolute right-0 hidden h-12 w-[260px] items-center gap-3 rounded-full bg-[var(--paper)] px-2 text-sm text-zinc-700 group-hover:flex group-focus-visible:flex dark:text-zinc-300">
          <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/15">
            <Image
              src="/icons/yash.jpg"
              alt=""
              width={32}
              height={32}
              className="h-full w-full object-cover"
            />
            <span
              aria-hidden
              className="animate-shine-wave pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
            />
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="whitespace-nowrap font-medium">
              Follow me on <span className="font-semibold">@imgochi</span>
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              It&apos;s free, let&apos;s connect
            </span>
          </span>
          <XLogo className="ml-auto h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
        </span>
      </a>
    );
  }

  return (
    <a
      href={X_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="It's free — follow @imgochi on X"
      aria-label="Follow @imgochi on X — it's free, let's connect"
      className={`group inline-flex items-center gap-3 rounded-full px-2 py-1 text-sm text-zinc-700 transition hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white ${className}`}
    >
      <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/15">
        <Image
          src="/icons/yash.jpg"
          alt=""
          width={32}
          height={32}
          className="h-full w-full object-cover"
        />
        <span
          aria-hidden
          className="animate-shine-wave pointer-events-none absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
        />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="whitespace-nowrap font-medium">
          Follow me on{' '}
          <span className="font-semibold underline decoration-transparent underline-offset-4 transition group-hover:decoration-current">
            @imgochi
          </span>
        </span>
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          It&apos;s free, let&apos;s connect
        </span>
      </span>
      <XLogo className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
    </a>
  );
}

/** The primary follow call to action under the dropzone. */
export function XFollowBanner({ className = '' }: { className?: string }) {
  return (
    <a
      href={X_URL}
      target="_blank"
      rel="noopener noreferrer"
      title="Follow @imgochi on X"
      aria-label="Follow @imgochi on X — it's free"
      className={`group flex w-full max-w-[680px] items-center gap-3 rounded-2xl border border-black/[0.06] bg-black/[0.03] px-4 py-3 text-left transition hover:border-cobalt/30 hover:bg-cobalt/[0.04] dark:border-white/[0.08] dark:bg-white/[0.04] dark:hover:border-cobalt/40 dark:hover:bg-cobalt/[0.08] ${className}`}
    >
      <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 dark:ring-white/15">
        <Image
          src="/icons/yash.jpg"
          alt=""
          width={40}
          height={40}
          className="h-full w-full object-cover"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Follow <span className="text-cobalt">@imgochi</span> on X
        </span>
        <span className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          New projects, updates, and what I&apos;m building next.
        </span>
      </span>
      <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-zinc-950 px-3.5 text-sm font-medium text-white transition group-hover:bg-cobalt dark:bg-white dark:text-zinc-950 dark:group-hover:bg-cobalt dark:group-hover:text-white">
        <XLogo className="h-3.5 w-3.5" />
        Follow
      </span>
    </a>
  );
}
