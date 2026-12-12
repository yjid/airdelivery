'use client';

import { useEffect, useState } from 'react';
import { Download, Heart, Share2 } from 'lucide-react';

export default function AskToShareSection() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event);
      setCanInstall(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => undefined);
    setDeferredPrompt(null);
    setCanInstall(false);
  };

  const share = async () => {
    if (typeof window === 'undefined') return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'AirDelivery',
          text: 'Send files directly, browser to browser.',
          url: window.location.origin,
        });
        return;
      }
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // User dismissed the share sheet.
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 dark:bg-red-950/30">
          <Heart className="h-4 w-4 fill-red-500 text-red-500" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Built for the people who send big things
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Share it with someone who still waits for uploads.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          onClick={share}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Share2 className="h-4 w-4" /> {copied ? 'Link copied' : 'Share AirDelivery'}
        </button>
        <button
          onClick={() => void install()}
          disabled={!canInstall}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Download className="h-4 w-4" /> Install
        </button>
      </div>

      <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
        Same network? Allow Local network access when your browser asks, then expect LAN speeds.
        Guest, college and hotspot networks often isolate devices, so those use the TURN relay. Keep
        the tab open while a transfer runs.
      </p>
    </div>
  );
}
