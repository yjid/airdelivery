import type { Metadata } from 'next';
import {
  ArticleHeader,
  ArticleShell,
  Breadcrumbs,
  Callout,
  ContentLink,
  Cta,
  RelatedLinks,
  Section,
} from '@/components/content/article';
import {
  breadcrumbStructuredData,
  organizationStructuredData,
  SITE_URL,
  webPageStructuredData,
} from '@/lib/schema';
import { FEEDBACK_URL, GITHUB_REPO, X_URL } from '@/lib/links';

const URL = `${SITE_URL}/about`;
const TITLE = 'About AirDelivery — Who Builds It and How It Works';
const DESCRIPTION =
  'Who builds AirDelivery, why it exists, how the signaling server works, what it never sees, and how the project is funded.';
const UPDATED = '2026-12-13';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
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
    title: TITLE,
    description: DESCRIPTION,
    images: ['/og-banner.png'],
  },
};

const page = webPageStructuredData({
  url: URL,
  name: TITLE,
  description: DESCRIPTION,
});

const breadcrumbs = breadcrumbStructuredData([
  { name: 'Home', url: `${SITE_URL}/` },
  { name: 'About', url: URL },
]);

export default function AboutPage() {
  return (
    <ArticleShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationStructuredData()) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(page) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />

      <Breadcrumbs items={[{ name: 'AirDelivery', href: '/' }, { name: 'About' }]} />

      <ArticleHeader
        eyebrow="About"
        title="About AirDelivery"
        intro="AirDelivery is a browser-based way to move files between devices without an account, an install, or a copy sitting in the cloud."
        updated={`Updated 13 December 2026`}
      />

      <Section id="who" title="Who builds it">
        <p>
          AirDelivery is built and maintained by{' '}
          <ContentLink href="https://www.yashjangid.dev/" external>
            Yash Jangid
          </ContentLink>
          , an independent developer. It is a small project with a deliberately small surface: a web
          app, a signaling service, and the shared protocol code between them. You can follow the
          work on{' '}
          <ContentLink href={X_URL} external>
            X
          </ContentLink>{' '}
          or read the{' '}
          <ContentLink href={GITHUB_REPO} external>
            source on GitHub
          </ContentLink>
          .
        </p>
      </Section>

      <Section id="why" title="Why it exists">
        <p>
          Moving a video from a phone to a laptop should not require compressing it, signing in,
          racing a download timer, or owning two devices from the same brand. The existing options
          each solved a different problem: cloud drives are built for storage, messaging apps are
          built for chat, and vendor transfer tools are built for one ecosystem.
        </p>
        <p>
          AirDelivery was built for the narrow case in the middle: two devices, one file, right now.
          Open a page on both sides, share a short code or a QR, and let the bytes go straight
          across.
        </p>
      </Section>

      <Section id="how" title="How the server fits in">
        <p>
          AirDelivery uses WebRTC. The signaling service introduces the two browsers and exchanges
          session descriptions and network candidates; after that, the file travels over an
          encrypted data channel between the devices. If a direct path is blocked by NAT or a
          firewall, an encrypted TURN relay forwards the packets instead.
        </p>
        <p>
          The important part is what the server is not: it is not storage. It does not receive your
          file names or the file contents, and there is no copy to download later. That is also why
          both tabs have to stay open for the transfer to finish.
        </p>
        <Callout>
          Want the full mechanism — signaling, ICE, DTLS and relays? Read{' '}
          <ContentLink href="/guide/p2p-file-sharing">
            how peer-to-peer file sharing works
          </ContentLink>
          .
        </Callout>
      </Section>

      <Section id="funding" title="How it is funded">
        <p>
          AirDelivery is free to use. There are no accounts, no ads, no paid tiers and no file-size
          upsell. The project is supported by people who find it useful: you can{' '}
          <ContentLink href="https://buymeacoffee.com/imgochi" external>
            buy the developer a coffee
          </ContentLink>{' '}
          or list your name on the <ContentLink href="/supporters">supporters page</ContentLink>.
        </p>
        <p>
          The code is open source under GPL-3.0. That is a practical choice, not a slogan: for a
          tool that asks you to trust the page your files pass through, being able to read the code
          is part of the argument.
        </p>
      </Section>

      <Section id="contact" title="Contact and feedback">
        <p>
          Bugs, ideas and transfer problems are best reported in the{' '}
          <ContentLink href={FEEDBACK_URL} external>
            GitHub issue tracker
          </ContentLink>
          . For everything else,{' '}
          <ContentLink href={X_URL} external>
            @imgochi on X
          </ContentLink>{' '}
          is the fastest route.
        </p>
      </Section>

      <RelatedLinks
        items={[
          {
            href: '/guide/p2p-file-sharing',
            title: 'How browser P2P works',
            note: 'Signaling, direct vs relayed connections, and what is encrypted.',
          },
          {
            href: '/alternatives/airdrop',
            title: 'AirDrop alternatives',
            note: 'How AirDelivery compares with PairDrop, LocalSend and cloud tools.',
          },
        ]}
      />

      <Cta
        title="Send a file, directly"
        body="No account, no upload, no size cap. Open AirDelivery on both devices and share the code."
      />
    </ArticleShell>
  );
}
