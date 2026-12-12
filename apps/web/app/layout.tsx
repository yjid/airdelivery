import type { Metadata } from 'next';
import { Geist_Mono, Inter } from 'next/font/google';
import './globals.css';
import Header from '@/components/header';
import { Analytics } from '@vercel/analytics/next';
import Script from 'next/script';
import FooterStrip from '@/components/footer';
import Providers from './providers';
import { faqs, howToSteps } from '@/lib/faq';

const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: {
    default: 'AirDelivery — Direct, private file sharing',
    template: '%s | AirDelivery',
  },
  description:
    'Send files and folders directly between browsers with WebRTC. No uploads, no accounts, no artificial size limits. Direct when possible, encrypted TURN relay when NAT gets in the way.',
  applicationName: 'AirDelivery',
  authors: [{ name: 'Yash Jangid', url: 'https://x.com/imgochi' }],
  keywords: [
    'send large files',
    'free file sharing',
    'peer to peer file sharing',
    'p2p file transfer',
    'web based file sharing',
    'no signup file transfer',
    'encrypted file sharing',
    'direct browser file sharing',
    'large file transfer online',
    'webrtc file transfer',
    'instant file sharing',
    'secure p2p file transfer',
    'file sharing without upload',
    'open source',
    'airdrop alternative',
    'sharedrop alternative',
    'file transfer without cloud',
    'anonymous file sharing',
    'fast browser file transfer',
    'p2p file transfer no limits',
    'send files peer to peer',
  ],

  metadataBase: new URL('https://airdelivery.site'),
  openGraph: {
    title: 'AirDelivery — Direct, private file sharing',
    description:
      'Send files and folders directly between browsers with WebRTC. No uploads, no accounts, no artificial size limits. Direct when possible, encrypted TURN relay when NAT gets in the way.',
    url: 'https://airdelivery.site',
    siteName: 'AirDelivery',
    images: [
      {
        url: '/og-banner.png',
        width: 1200,
        height: 630,
        alt: 'AirDelivery — peer-to-peer file sharing',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AirDelivery — Direct, private file sharing',
    description:
      'Direct browser-to-browser transfer with WebRTC. No uploads, no accounts, checksum-verified files.',
    images: ['/og-banner.png'],
    creator: '@imgochi',
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/icons/apple.png',
  },
  manifest: '/manifest.json',
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: 'https://airdelivery.site',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // JSON-LD structured data kept identical to original
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://airdelivery.site/#website',
        url: 'https://airdelivery.site/',
        name: 'AirDelivery',
        description: 'p2p file sharing with no size limits, no cloud, end‑to‑end encryption.',
        publisher: {
          '@id': 'https://airdelivery.site/#organization',
        },
        logo: {
          '@type': 'ImageObject',
          url: 'https://airdelivery.site/icons/192.png',
        },
      },
      {
        '@type': 'Organization',
        '@id': 'https://airdelivery.site/#organization',
        name: 'AirDelivery',
        url: 'https://airdelivery.site/',
        logo: {
          '@type': 'ImageObject',
          url: 'https://airdelivery.site/favicon.ico',
        },
        sameAs: ['https://x.com/imgochi'],
      },
      {
        '@type': 'SoftwareApplication',
        name: 'AirDelivery',
        operatingSystem: 'All',
        applicationCategory: 'WebApplication',
        browserRequirements: 'Requires JavaScript',
        url: 'https://airdelivery.site/',
        description:
          'Free peer-to-peer file sharing tool using secure direct browser connections. No upload, no sign-up, just send.',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
      {
        '@type': 'HowTo',
        name: 'How to send files with AirDelivery',
        description:
          'Send files directly between two browsers over an encrypted peer-to-peer connection.',
        totalTime: 'PT1M',
        step: howToSteps.map((step, index) => ({
          '@type': 'HowToStep',
          position: index + 1,
          name: step.name,
          text: step.text,
        })),
      },
    ],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta itemProp="image" content="https://airdelivery.site/icons/512.png" />

        {/* PWA & Performance Hints */}
        <meta name="theme-color" content="#f97316" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="author" content="Yash Jangid" />
        <link rel="canonical" href="https://airdelivery.site" />
        <link rel="icon" href="/favicon.ico" />

        <link rel="manifest" href="/manifest.json" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>

      <body
        className={`${inter.variable} ${geistMono.variable} h-[100svh] overflow-hidden font-sans antialiased`}
      >
        <Providers>
          <div className="page-entry flex h-[100svh] flex-col overflow-hidden">
            <Header />
            {children}
            <FooterStrip />
          </div>
        </Providers>

        {process.env.VERCEL ? <Analytics /> : null}
        {process.env.NODE_ENV === 'production' ? (
          <Script id="register-sw" strategy="afterInteractive">
            {`
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function () {
                  navigator.serviceWorker.register('/sw.js').catch(function () {});
                });
              }
            `}
          </Script>
        ) : (
          // Dev builds reuse chunk URLs, so a cached service worker would serve
          // stale JS against fresh HTML and break hydration. Clean it up.
          <Script id="unregister-sw" strategy="afterInteractive">
            {`
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.getRegistrations().then(function (registrations) {
                  registrations.forEach(function (registration) {
                    registration.unregister();
                  });
                });
              }
              if ('caches' in window) {
                caches.keys().then(function (keys) {
                  keys.forEach(function (key) {
                    if (key.indexOf('airdelivery-') === 0) caches.delete(key);
                  });
                });
              }
            `}
          </Script>
        )}
      </body>
    </html>
  );
}
