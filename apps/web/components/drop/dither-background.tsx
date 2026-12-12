'use client';

import { Dithering } from '@paper-design/shaders-react';
import { useEffect, useState } from 'react';

/**
 * Full-bleed animated dither field. Kept deliberately quiet: a soft veil keeps
 * copy legible while letting the texture read through the middle too.
 */
export default function DitherBackground({
  accent = 'blue',
  paused = false,
}: {
  accent?: 'blue' | 'green' | 'red';
  paused?: boolean;
}) {
  const [dark, setDark] = useState(() =>
    typeof document === 'undefined' ? true : document.documentElement.classList.contains('dark'),
  );
  const [reduced, setReduced] = useState(false);
  // Start each visit at a different point in the loop instead of frame 0.
  const [frame] = useState(() =>
    typeof window === 'undefined' ? 0 : Math.floor(Math.random() * 120_000),
  );
  const accentColors = {
    blue: dark ? '#7c93ff' : '#244ccb',
    green: dark ? '#69dfa0' : '#16834b',
    red: dark ? '#ff737b' : '#d83b46',
  };

  useEffect(() => {
    const root = document.documentElement;
    const syncTheme = () => setDark(root.classList.contains('dark'));
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReduced(motion.matches);
    syncMotion();
    motion.addEventListener('change', syncMotion);

    return () => {
      observer.disconnect();
      motion.removeEventListener('change', syncMotion);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <Dithering
        colorBack={dark ? '#0e0f12' : '#f7f5ee'}
        colorFront={accentColors[accent]}
        shape="simplex"
        type="8x8"
        size={2.6}
        speed={reduced || paused ? 0 : 0.24}
        frame={frame}
        scale={1.55}
        width="100%"
        height="100%"
        style={{ opacity: 0.48 }}
      />

      {/* Quiet the whole field. */}
      <div className="absolute inset-0 bg-[var(--paper)]/65 sm:bg-[var(--paper)]/48" />

      {/* Big, soft white bloom behind the content — much larger than the card,
          feathered so it melts into the dither instead of reading as a panel. */}
      <div className="absolute left-1/2 top-[48%] h-[80vh] w-[min(1180px,96vw)] -translate-x-1/2 -translate-y-1/2 rounded-[8rem] bg-white/45 blur-[64px] dark:bg-white/[0.06]" />

      {/* Feathered reading surface: dense enough for copy, thin enough that
          the dither still reads near the center. */}
      <div className="absolute inset-0 bg-[radial-gradient(64%_58%_at_50%_45%,rgba(255,255,255,0.48)_0%,rgba(255,255,255,0.34)_44%,rgba(255,255,255,0.18)_72%,rgba(255,255,255,0)_94%)] dark:bg-[radial-gradient(64%_58%_at_50%_45%,rgba(14,15,18,0.7)_0%,rgba(14,15,18,0.54)_44%,rgba(14,15,18,0.34)_72%,rgba(14,15,18,0)_94%)]" />

      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[var(--paper)] via-[var(--paper)]/75 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[var(--paper)] via-[var(--paper)]/75 to-transparent" />
    </div>
  );
}
