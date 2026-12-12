'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Github } from 'lucide-react';
import TermsModal from './terms';

const REPO = 'https://github.com/yjid/airdelivery';

export default function FooterStrip() {
  const [showTerms, setShowTerms] = useState(false);
  const router = useRouter();

  return (
    <>
      <footer className="w-full border-t border-zinc-200 bg-white px-6 py-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-3 text-center">
          <button
            onClick={() => setShowTerms(true)}
            className="transition hover:text-zinc-900 dark:hover:text-white"
          >
            Terms & Privacy
          </button>
          <button
            onClick={() => router.push('/guide/p2p-file-sharing')}
            className="transition hover:text-zinc-900 dark:hover:text-white"
          >
            How it works
          </button>
          <a
            href={`${REPO}/blob/main/CONTRIBUTING.md`}
            target="_blank"
            rel="noopener noreferrer"
            className="transition hover:text-zinc-900 dark:hover:text-white"
          >
            Contributing
          </a>
          <a
            href={`${REPO}/issues/new?template=feedback.yml`}
            target="_blank"
            rel="noopener noreferrer"
            className="transition hover:text-zinc-900 dark:hover:text-white"
          >
            Feedback
          </a>
          <a
            href={REPO}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 transition hover:text-zinc-900 dark:hover:text-white"
            title="Star AirDelivery on GitHub"
          >
            <Github className="h-4 w-4" /> GitHub
          </a>

          <span className="hidden h-3 w-px bg-zinc-200 sm:inline dark:bg-zinc-800" />

          <span className="text-xs sm:text-sm">
            Built with <span className="text-pink-500">♥</span> by{' '}
            <a
              href="https://x.com/imgochi"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-zinc-800 hover:underline dark:text-zinc-200"
            >
              Yash Jangid
            </a>{' '}
            · © {new Date().getFullYear()} AirDelivery
          </span>
        </div>
      </footer>

      <TermsModal show={showTerms} onClose={() => setShowTerms(false)} />
    </>
  );
}
