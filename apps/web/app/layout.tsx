import type { Metadata } from 'next';
import { Geist_Mono, Inter } from 'next/font/google';
import './globals.css';
import Header from '@/components/header';
import { Analytics } from '@vercel/analytics/next';
import Script from 'next/script';
import FooterStrip from '@/components/footer';
import Providers from './providers';

const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
});

const DESCRIPTION =
  'Send files and folders straight between browsers over encrypted WebRTC. No uploads, no accounts, no size limits. Free, open source, works on any device.';

export const metadata: Metadata = {
  // Titles are set per route: the root layout must not emit one, or the
  // built-in 404 page renders a second <title> tag. The brand suffix is part
  // of each route's title string.
  description: DESCRIPTION,
  applicationName: 'AirDelivery',
  authors: [{ name: 'Yash Jangid', url: 'https://x.com/imgochi' }],
  creator: 'Yash Jangid',
  metadataBase: new URL('https://airdelivery.site'),
  openGraph: {
    title: 'AirDelivery — Send Files Directly, No Uploads, No Limits',
    description: DESCRIPTION,
    url: 'https://airdelivery.site/',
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
    title: 'AirDelivery — Send Files Directly, No Uploads, No Limits',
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
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Runs before first paint so the default dark theme never flashes light. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('theme');var d=s?s==='dark':true;var r=document.documentElement;r.classList.toggle('dark',d);r.classList.toggle('light',!d);r.style.colorScheme=d?'dark':'light';}catch(e){document.documentElement.classList.add('dark');}})();`,
          }}
        />
        {/* PWA & Performance Hints */}
        <meta name="theme-color" content="#f97316" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>

      <body
        className={`${inter.variable} ${geistMono.variable} min-h-[100svh] overflow-x-hidden font-sans antialiased md:h-[100svh] md:overflow-hidden`}
      >
        <Providers>
          <div className="page-entry flex min-h-[100svh] flex-col overflow-visible md:h-[100svh] md:min-h-0 md:overflow-hidden">
            <Header />
            {children}
            <FooterStrip />
            <div className="boot-veil" aria-hidden />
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
