'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, MessageSquare } from 'lucide-react';
import { FEEDBACK_URL } from '@/lib/links';
import { useWebRTCState } from '@/context/WebRTCContext';
import { faqs, howToSteps } from '@/lib/faq';
import { usePathname } from 'next/navigation';
import TermsModal from './terms';
import { BuyMeACoffeeButton, XFollowButton } from './social-links';

export default function FooterStrip() {
  const [showTerms, setShowTerms] = useState(false);
  const { queue, recvQueue, members, sessionId } = useWebRTCState();
  const isHomePage = usePathname() === '/';
  const peerConnected = members.some(
    (member) => member.sessionId !== sessionId && member.connected !== false,
  );
  const compactSupportLinks = queue.length > 0 || recvQueue.length > 0;

  if (peerConnected) return null;

  return (
    <>
      <footer className="relative z-40 w-full shrink-0">
        <div className="hidden min-h-14 w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-2 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-x-5 sm:px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="whitespace-nowrap">© {new Date().getFullYear()}</span>
            <span aria-hidden className="hidden text-zinc-300 sm:inline dark:text-zinc-600">
              ·
            </span>
            <span className="hidden whitespace-nowrap sm:inline">AirDelivery</span>
            <span aria-hidden className="text-zinc-300 dark:text-zinc-600">
              ·
            </span>
            <button
              type="button"
              onClick={() => setShowTerms(true)}
              className="rounded-full px-1.5 py-1 transition hover:text-zinc-900 dark:hover:text-white"
            >
              Terms
            </button>
            <span aria-hidden className="text-zinc-300 dark:text-zinc-600">
              ·
            </span>
            <Link
              href="/privacy"
              className="whitespace-nowrap transition hover:text-zinc-900 dark:hover:text-white"
            >
              Privacy
            </Link>
            <span aria-hidden className="text-zinc-300 dark:text-zinc-600">
              ·
            </span>
            <Link
              href="/supporters"
              className="whitespace-nowrap transition hover:text-zinc-900 dark:hover:text-white"
            >
              Supporters
            </Link>
            <span aria-hidden className="text-zinc-300 dark:text-zinc-600">
              ·
            </span>
            <Link
              href="/guide/p2p-file-sharing"
              className="whitespace-nowrap transition hover:text-zinc-900 dark:hover:text-white"
            >
              Guides
            </Link>
            <span aria-hidden className="text-zinc-300 dark:text-zinc-600">
              ·
            </span>
            <Link
              href="/about"
              className="whitespace-nowrap transition hover:text-zinc-900 dark:hover:text-white"
            >
              About
            </Link>
            <span aria-hidden className="text-zinc-300 dark:text-zinc-600 sm:hidden">
              ·
            </span>
            <a
              href={FEEDBACK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 whitespace-nowrap transition hover:text-zinc-900 dark:hover:text-white sm:hidden"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Feedback
            </a>
          </div>
          <a
            href={FEEDBACK_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Give feedback"
            aria-label="Give feedback"
            className={
              compactSupportLinks
                ? 'group absolute -top-8 left-6 hidden h-8 w-8 items-center overflow-hidden rounded-full bg-[var(--paper)] text-sm font-medium text-zinc-600 shadow-sm ring-1 ring-black/10 transition-all duration-200 hover:w-28 hover:text-zinc-950 focus-visible:w-28 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt sm:inline-flex dark:text-zinc-300 dark:hover:text-white dark:ring-white/15'
                : 'absolute -top-8 left-6 hidden h-8 items-center gap-2 rounded-full px-2 text-sm font-medium text-zinc-600 transition hover:text-zinc-950 sm:inline-flex dark:text-zinc-300 dark:hover:text-white'
            }
          >
            <MessageSquare className={compactSupportLinks ? 'ml-2 h-4 w-4 shrink-0' : 'h-4 w-4'} />
            <span
              className={
                compactSupportLinks
                  ? 'hidden whitespace-nowrap group-hover:inline group-focus-visible:inline'
                  : ''
              }
            >
              Feedback
            </span>
          </a>

          <p className="col-span-2 row-start-2 hidden flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:inline-flex">
            <span>Peer-to-peer</span>
            <span aria-hidden className="text-zinc-400 dark:text-zinc-500">
              ·
            </span>
            <span>Encrypted</span>
            <span aria-hidden className="text-zinc-400 dark:text-zinc-500">
              ·
            </span>
            <span>No limits</span>
            <span aria-hidden className="text-zinc-400 dark:text-zinc-500">
              ·
            </span>
            <span>Open source</span>
          </p>
        </div>
        <div className="border-t border-black/10 bg-[var(--paper)] px-4 py-2 sm:hidden dark:border-white/10">
          <nav
            aria-label="Footer information"
            className="mx-auto flex w-full max-w-xl flex-col gap-2"
          >
            <details className="group border-b border-black/10 py-1 dark:border-white/10">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                How it works
                <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400 transition group-open:rotate-180" />
              </summary>
              <ol className="divide-y divide-black/10 dark:divide-white/10">
                {howToSteps.map((step, index) => (
                  <li key={step.name} className="flex gap-3 py-3 first:pt-1">
                    <span className="pt-0.5 font-mono text-xs text-zinc-400">0{index + 1}</span>
                    <div>
                      <h3 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        {step.name}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {step.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </details>
            <details className="group border-b border-black/10 py-1 dark:border-white/10">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                FAQ
                <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400 transition group-open:rotate-180" />
              </summary>
              <div className="divide-y divide-black/10 dark:divide-white/10">
                {faqs.map((faq) => (
                  <details key={faq.q} className="group/faq py-2">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      {faq.q}
                      <ChevronDown className="h-4 w-4 shrink-0 text-zinc-400 transition group-open/faq:rotate-180" />
                    </summary>
                    <p className="pb-2 pr-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {faq.a}
                    </p>
                  </details>
                ))}
              </div>
            </details>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0 text-xs text-zinc-500 dark:text-zinc-400">
              <span>© {new Date().getFullYear()}</span>
              <button
                type="button"
                onClick={() => setShowTerms(true)}
                className="min-h-8 rounded px-1 transition hover:text-zinc-900 dark:hover:text-white"
              >
                Terms
              </button>
              <Link
                href="/privacy"
                className="inline-flex min-h-8 items-center rounded px-1 transition hover:text-zinc-900 dark:hover:text-white"
              >
                Privacy
              </Link>
              <Link
                href="/supporters"
                className="inline-flex min-h-8 items-center rounded px-1 transition hover:text-zinc-900 dark:hover:text-white"
              >
                Supporters
              </Link>
              <Link
                href="/guide/p2p-file-sharing"
                className="inline-flex min-h-8 items-center rounded px-1 transition hover:text-zinc-900 dark:hover:text-white"
              >
                Guides
              </Link>
              <Link
                href="/about"
                className="inline-flex min-h-8 items-center rounded px-1 transition hover:text-zinc-900 dark:hover:text-white"
              >
                About
              </Link>
              <a
                href={FEEDBACK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center gap-1 rounded px-1 transition hover:text-zinc-900 dark:hover:text-white"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Feedback
              </a>
            </div>
          </nav>
        </div>
        {isHomePage && (
          <div
            role="group"
            aria-label="Support and follow"
            className={`fixed right-4 z-[60] hidden flex-col items-end sm:flex sm:right-8 ${
              compactSupportLinks ? 'bottom-16 gap-2' : 'bottom-10 gap-6'
            }`}
          >
            <BuyMeACoffeeButton compact={compactSupportLinks} />
            <XFollowButton compact={compactSupportLinks} />
          </div>
        )}
      </footer>

      <TermsModal show={showTerms} onClose={() => setShowTerms(false)} />
    </>
  );
}
