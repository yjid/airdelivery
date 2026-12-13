// components/TermsModal.tsx
'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export type TermsModalProps = {
  show: boolean;
  onClose: () => void;
  onAccept?: () => void;
};

const termsContent = [
  {
    heading: '',
    items: [
      'By using this service, you agree to these terms. If you do not agree, please do not use Air Delivery.',
    ],
  },
  {
    heading: '1. File Transfers',
    items: [
      'Air Delivery enables you to send files directly between two devices using p2p connections.',
      'Files are never uploaded to or stored on any server we control. We only facilitate the signaling connection needed to establish the direct link.',
      'Transfers are ephemeral and end as soon as the browser tab is closed or the session ends.',
    ],
  },
  {
    heading: '2. Privacy & Data Handling',
    items: [
      'We do not require accounts or collect email addresses. Fast connect can list nearby devices and devices you have connected with before; both visibility settings are on by default and can be changed in Fast connect settings.',
      'Recent-device history is stored in your browser. Short-lived presence is used only to show devices that are currently available; incoming connection requests still require acceptance.',
      'Signaling sees room codes, display names, session identifiers and SDP/ICE data; it never receives file names or file contents. File bytes travel directly between peers, or through an encrypted TURN relay when necessary.',
      'We use privacy-friendly, aggregate analytics to understand usage trends. These tools do not receive file contents or file names.',
    ],
  },
  {
    heading: '3. Acceptable Use',
    items: [
      'You agree not to use Air Delivery to share content that is illegal, harmful, or violates intellectual property rights.',
      'You are solely responsible for the files you choose to share.',
      'We reserve the right to block IPs or users abusing the platform, including spamming, malicious use, or attempts to overload infrastructure.',
    ],
  },
  {
    heading: '4. Security Disclaimer',
    items: [
      'WebRTC data channels are encrypted with DTLS. A TURN relay only sees ciphertext. As with any internet service, we cannot guarantee absolute security.',
      'Always verify the recipient and file before accepting a transfer. We are not responsible for any damages, losses, or issues resulting from file sharing via Air Delivery.',
    ],
  },
  {
    heading: '5. Limitation of Liability',
    items: [
      "This service is provided 'as is' without warranties of any kind.",
      'We are not liable for data loss, failed transfers, or any damages arising from use or misuse of the service.',
    ],
  },
  {
    heading: 'Updates to These Terms',
    items: ['Last updated: December 2026'],
  },
];

export default function TermsModal({ show, onClose, onAccept }: TermsModalProps) {
  useEffect(() => {
    if (show) document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [show]);

  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative mx-4 max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[var(--paper)] p-6 text-zinc-900 shadow-xl dark:bg-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 rounded-full p-2 text-base leading-none text-zinc-500 transition hover:bg-black/5 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
        >
          ✕
        </button>
        <h2 className="mb-4 text-2xl font-semibold">Terms & Privacy</h2>

        <section className="space-y-6 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          {termsContent.map(({ heading, items }, idx) => (
            <div key={idx}>
              {heading && <h3 className="mb-2 text-base font-semibold">{heading}</h3>}
              <ul className="list-disc list-inside space-y-1.5">
                {items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        {onAccept && (
          <div className="mt-6 flex justify-end gap-4">
            <button onClick={onClose} className="text-sm text-zinc-500 hover:text-zinc-700">
              Decline
            </button>
            <button
              onClick={() => {
                onAccept();
                onClose();
              }}
              className="bg-orange-500 text-white text-sm px-4 py-2 rounded hover:bg-orange-600"
            >
              Accept Terms
            </button>
          </div>
        )}

        <p className="mt-6 text-xs text-zinc-500 dark:text-zinc-400">
          <Link
            href="/terms"
            className="underline underline-offset-2 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            Full terms
          </Link>{' '}
          ·{' '}
          <Link
            href="/privacy"
            className="underline underline-offset-2 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            Privacy policy
          </Link>
        </p>
      </div>
    </div>
  );
}
