import type { Metadata } from 'next';
import {
  ArticleHeader,
  ArticleShell,
  Breadcrumbs,
  Callout,
  ContentLink,
  RelatedLinks,
  Section,
} from '@/components/content/article';
import { breadcrumbStructuredData, SITE_URL, webPageStructuredData } from '@/lib/schema';
import { FEEDBACK_URL } from '@/lib/links';

const URL = `${SITE_URL}/privacy`;
const TITLE = 'AirDelivery Privacy Policy — What We Collect and Store';
const DESCRIPTION =
  'What AirDelivery collects (very little), what the signaling service sees, how relays and analytics work, and what is stored on your device.';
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
    type: 'article',
    modifiedTime: UPDATED,
    images: [
      {
        url: '/og-banner.png',
        width: 1200,
        height: 630,
        alt: 'AirDelivery — peer-to-peer file sharing',
      },
    ],
  },
};

const page = webPageStructuredData({ url: URL, name: TITLE, description: DESCRIPTION });

const breadcrumbs = breadcrumbStructuredData([
  { name: 'Home', url: `${SITE_URL}/` },
  { name: 'Privacy', url: URL },
]);

export default function PrivacyPage() {
  return (
    <ArticleShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(page) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />

      <Breadcrumbs items={[{ name: 'AirDelivery', href: '/' }, { name: 'Privacy' }]} />

      <ArticleHeader
        eyebrow="Privacy"
        title="Privacy Policy"
        intro="AirDelivery is built so that there is very little to collect. There are no accounts, no file uploads and no stored copies. This page explains exactly what is still processed to make a transfer work."
        updated="Last updated 13 December 2026"
      />

      <Section id="summary" title="The short version">
        <Callout>
          We do not receive your file names or file contents, and we do not store your files. The
          signaling service sees the room code, a display name, session identifiers and the
          connection details needed to introduce two browsers. Rooms are short-lived.
        </Callout>
      </Section>

      <Section id="not-collected" title="What is not collected">
        <ul className="list-disc space-y-2 pl-5">
          <li>No accounts, names, email addresses or passwords.</li>
          <li>No file names, file contents or checksums.</li>
          <li>No address book, contacts or recipient lists.</li>
          <li>No stored copies of transferred files.</li>
          <li>No advertising identifiers or cross-site tracking pixels.</li>
        </ul>
      </Section>

      <Section id="signaling" title="What the signaling service processes">
        <p>To introduce two browsers, the signaling service handles:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>The room code (for example a four-character drop code).</li>
          <li>
            The display name shown to the other side — these are generated names, not real names.
          </li>
          <li>Session identifiers for the two peers in the room.</li>
          <li>
            WebRTC connection details: session descriptions (SDP) and network candidates (ICE).
          </li>
          <li>
            Short-lived presence for Fast connect, including recent-device availability when you opt
            in.
          </li>
        </ul>
        <p>
          Rooms are transient: they are held only for the life of a drop and expire automatically.
          The signaling service does not receive the file bytes, the file names or the file
          contents.
        </p>
        <p>
          Same-network Fast connect uses a hashed network identifier to group devices on one
          network. The raw IP address is not stored for this feature. The Fast connect settings gear
          has separate “Show me on this network” and “Show me to recent connections” switches, both
          on by default. Recent-device history is stored only in your browser. When “Show me to
          recent connections” is enabled, the signaling service temporarily stores your session
          identifier, display name and current drop code so devices you have connected with can find
          you across networks. This presence expires shortly after the page stops checking in.
          Presence lookups include the session identifiers in your local recent-device list;
          connections still require the other device to accept.
        </p>
      </Section>

      <Section id="relay" title="Relays and STUN servers">
        <p>
          When a direct path is blocked, an encrypted TURN relay forwards packets between the two
          browsers. The relay sees network metadata (such as IP addresses and ports) and ciphertext;
          it cannot read the file, and it does not store it.
        </p>
        <p>
          STUN servers are used to discover a device’s public address during connection setup. They
          see network metadata needed for that check, not file data.
        </p>
      </Section>

      <Section id="analytics" title="Analytics and hosting">
        <p>
          Aggregate, privacy-friendly page analytics help show which pages are used; they do not
          receive file names or file contents. Normal request metadata (such as IP address, browser
          user agent and timestamps) is processed by our hosting and network providers — Vercel and
          Cloudflare — to deliver the site, keep it available and protect it from abuse.
        </p>
        <p>
          The service does not use advertising cookies. If you email about sponsorship, that email
          is used only to reply to you.
        </p>
      </Section>

      <Section id="local" title="What is stored on your device">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            A random session identifier is kept in <code className="text-[13px]">localStorage</code>{' '}
            so a reconnect keeps the same session.
          </li>
          <li>
            Up to 50 recently connected device identifiers, names and connection times are stored in
            <code className="text-[13px]"> localStorage</code>. You can clear this history at any
            time.
          </li>
          <li>
            Your Fast connect visibility preferences are stored in{' '}
            <code className="text-[13px]">localStorage</code>.
          </li>
          <li>
            The generated display name is kept in{' '}
            <code className="text-[13px]">sessionStorage</code> for the current tab.
          </li>
          <li>
            Your light/dark theme preference is kept in{' '}
            <code className="text-[13px]">localStorage</code>.
          </li>
        </ul>
        <p>
          None of this is used to track you across other sites. Clearing site data in your browser
          removes it.
        </p>
      </Section>

      <Section id="choices" title="Your choices">
        <p>
          Because there is no account, there is nothing to delete on our side. You can close the tab
          to end a drop, and clear site data to remove the local session identifier and theme
          preference.
        </p>
      </Section>

      <Section id="changes" title="Changes to this policy">
        <p>
          If this policy changes, the date at the top of the page will change with it. Material
          changes will be reflected here rather than in a separate notice, since there is no account
          list to email.
        </p>
      </Section>

      <Section id="contact" title="Contact">
        <p>
          Privacy questions can be raised in the{' '}
          <ContentLink href={FEEDBACK_URL} external>
            GitHub issue tracker
          </ContentLink>
          .
        </p>
      </Section>

      <RelatedLinks
        items={[
          {
            href: '/terms',
            title: 'Terms of Service',
            note: 'Acceptable use, warranties and liability.',
          },
          {
            href: '/guide/p2p-file-sharing',
            title: 'How browser P2P works',
            note: 'A technical walkthrough of signaling, relays and encryption.',
          },
        ]}
      />
    </ArticleShell>
  );
}
