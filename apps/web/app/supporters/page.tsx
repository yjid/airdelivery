import type { Metadata } from 'next';
import { ArrowUpRight, Handshake, Heart, Mail } from 'lucide-react';
import DitherBackground from '@/components/drop/dither-background';
import { BUY_ME_A_COFFEE_URL } from '@/lib/links';
import { webPageStructuredData } from '@/lib/schema';

const SUPPORTERS_URL = 'https://airdelivery.site/supporters';
const SUPPORTERS_DESCRIPTION =
  'Meet the people and open-source sponsors keeping AirDelivery free, fast and private, and find out how to get your name listed.';

export const metadata: Metadata = {
  title: 'Supporters & Sponsors | AirDelivery',
  description: SUPPORTERS_DESCRIPTION,
  alternates: { canonical: SUPPORTERS_URL },
  openGraph: {
    title: 'Supporters & Sponsors | AirDelivery',
    description: SUPPORTERS_DESCRIPTION,
    url: SUPPORTERS_URL,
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
};

const supportersStructuredData = webPageStructuredData({
  url: SUPPORTERS_URL,
  name: 'Supporters & Sponsors',
  description: SUPPORTERS_DESCRIPTION,
});

const supporters: { name: string; url?: string }[] = [];
const sponsors: { name: string; url?: string }[] = [];

function PeopleList({
  title,
  description,
  people,
  icon: Icon,
}: {
  title: string;
  description: string;
  people: { name: string; url?: string }[];
  icon: typeof Heart;
}) {
  return (
    <section className="py-5 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h2>
            <span className="text-xs text-zinc-500 dark:text-zinc-400">{people.length} listed</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {description}
          </p>
          {people.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              {people.map((person) => (
                <li key={person.name}>
                  {person.url ? (
                    <a
                      href={person.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-zinc-800 transition hover:text-cobalt dark:text-zinc-200 dark:hover:text-cobalt"
                    >
                      {person.name}
                      <ArrowUpRight aria-hidden className="h-3.5 w-3.5 text-zinc-400" />
                    </a>
                  ) : (
                    <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      {person.name}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
              No {title.toLowerCase()} yet. Be the first to be listed.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export default function SupportersPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(supportersStructuredData) }}
      />
      <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <DitherBackground />
        <div className="relative z-10 flex max-h-full w-full flex-col items-center overflow-y-auto px-4 pt-8 pb-10 sm:pt-10">
          <header className="mb-6 w-full max-w-[680px] text-center">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              AirDelivery · Community
            </p>
            <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
              Support the project
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-zinc-600 dark:text-zinc-300">
              AirDelivery is free and built independently. A little support helps keep it fast,
              private, and available to everyone.
            </p>
          </header>

          <div className="w-full max-w-[680px] rounded-[2rem] border border-black/[0.05] bg-black/[0.03] px-6 py-7 shadow-[0_24px_70px_-40px_rgba(0,0,0,0.3)] backdrop-blur-xl dark:border-white/10 dark:bg-white/[0.05] sm:px-10 sm:py-9">
            <PeopleList
              title="Supporters"
              description="Individuals who help with the ongoing costs of AirDelivery."
              people={supporters}
              icon={Heart}
            />
            <div className="border-t border-black/[0.08] dark:border-white/10" />
            <PeopleList
              title="Sponsors"
              description="Teams and organizations supporting the project."
              people={sponsors}
              icon={Handshake}
            />

            <div className="mt-6 border-t border-black/[0.08] pt-6 dark:border-white/10">
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                Buy me a coffee and I&apos;ll add your name here. For sponsorships, email me.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a
                  href={BUY_ME_A_COFFEE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-md bg-cobalt px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                >
                  <Heart aria-hidden className="h-4 w-4" />
                  Support AirDelivery
                  <ArrowUpRight aria-hidden className="h-4 w-4" />
                </a>
                <a
                  href="mailto:ncfdmytime@gmail.com?subject=AirDelivery%20sponsorship"
                  className="inline-flex items-center gap-2 rounded-md bg-black/[0.05] px-4 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.12]"
                >
                  <Mail aria-hidden className="h-4 w-4" />
                  Email about sponsorship
                  <ArrowUpRight aria-hidden className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
