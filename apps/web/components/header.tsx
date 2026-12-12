'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ThemeToggle from './ThemeToggle';
import { GitHubStarButton } from './social-links';
import { faqs, howToSteps } from '@/lib/faq';

type Menu = 'how' | 'faq' | null;

export default function Header() {
  const [open, setOpen] = useState<Menu>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null);
    };

    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <header className="relative z-40 w-full">
      <div
        ref={rootRef}
        className="flex h-14 w-full items-center justify-between px-5 sm:px-6 lg:h-16 lg:px-8"
      >
        <div className="flex items-center">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/icons/logo.png"
              alt="AirDelivery"
              width={24}
              height={24}
              className="object-contain"
              priority
            />
            <span className="hidden text-base font-semibold tracking-tight text-zinc-900 min-[380px]:inline dark:text-zinc-100">
              AirDelivery
            </span>
          </Link>
          <a
            href="https://x.com/imgochi"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="I'm looking for a new name for this site. Got an idea? Ping me on X."
            className="ml-4 hidden whitespace-nowrap text-sm font-medium text-zinc-700 transition-colors hover:text-cobalt hover:underline hover:underline-offset-4 lg:inline dark:text-zinc-300"
          >
            Looking for a new name for this site. Got an idea? Ping me on X.
          </a>
        </div>

        <nav aria-label="Main navigation" className="relative flex items-center gap-3 sm:gap-5">
          <div
            className="relative hidden sm:block"
            onMouseEnter={() => setOpen('how')}
            onMouseLeave={() => setOpen((current) => (current === 'how' ? null : current))}
          >
            <button
              onClick={() => setOpen(open === 'how' ? null : 'how')}
              aria-expanded={open === 'how'}
              aria-controls="how-menu"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap py-2 text-sm font-medium transition ${
                open === 'how'
                  ? 'text-cobalt'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              How it works
              <ChevronDown className={`h-4 w-4 transition ${open === 'how' ? 'rotate-180' : ''}`} />
            </button>
            <div
              id="how-menu"
              hidden={open !== 'how'}
              className="absolute right-0 top-full z-50 w-[min(92vw,360px)] pt-2"
            >
              <div className="rounded-lg border border-black/10 bg-[var(--paper)] p-5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  How it works
                </p>
                <ol className="mt-4 space-y-4">
                  {howToSteps.map((step, index) => (
                    <li
                      key={step.name}
                      className="flex gap-3 border-t border-black/[0.07] pt-3 first:border-0 first:pt-0 dark:border-white/[0.08]"
                    >
                      <span className="w-5 shrink-0 pt-0.5 font-mono text-xs text-zinc-400">
                        {index + 1}
                      </span>
                      <span>
                        <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {step.name}
                        </span>
                        <span className="mt-0.5 block text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                          {step.text}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>

          <div
            className="relative hidden sm:block"
            onMouseEnter={() => setOpen('faq')}
            onMouseLeave={() => setOpen((current) => (current === 'faq' ? null : current))}
          >
            <button
              onClick={() => setOpen(open === 'faq' ? null : 'faq')}
              aria-expanded={open === 'faq'}
              aria-controls="faq-menu"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap py-2 text-sm font-medium transition ${
                open === 'faq'
                  ? 'text-cobalt'
                  : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              FAQ
              <ChevronDown className={`h-4 w-4 transition ${open === 'faq' ? 'rotate-180' : ''}`} />
            </button>
            <div
              id="faq-menu"
              hidden={open !== 'faq'}
              className="absolute right-0 top-full z-50 w-[min(92vw,400px)] pt-2"
            >
              <div className="max-h-[min(70vh,520px)] overflow-y-auto rounded-lg border border-black/10 bg-[var(--paper)] p-5 shadow-lg dark:border-white/10 dark:bg-zinc-900">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">FAQ</p>
                <div className="mt-1">
                  {faqs.map((faq) => (
                    <details
                      key={faq.q}
                      className="group border-b border-black/[0.07] py-3 last:border-0 dark:border-white/[0.08]"
                    >
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        {faq.q}
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400 transition group-open:rotate-180" />
                      </summary>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {faq.a}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <span
            aria-hidden
            className="mx-1 hidden h-5 w-px bg-black/10 sm:block dark:bg-white/10"
          />
          <div>
            <GitHubStarButton />
          </div>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
