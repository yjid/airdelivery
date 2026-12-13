import type { Metadata } from 'next';
import {
  ArticleHeader,
  ArticleShell,
  Breadcrumbs,
  Callout,
  ComparisonTable,
  ContentLink,
  Cta,
  Faq,
  RelatedLinks,
  Section,
} from '@/components/content/article';
import { articleStructuredData, breadcrumbStructuredData, SITE_URL } from '@/lib/schema';

const URL = `${SITE_URL}/vs/pairdrop`;
const TITLE = 'AirDelivery vs PairDrop: Browser File Transfer Compared';
const DESCRIPTION =
  'AirDelivery and PairDrop compared: pairing, whether transfers cross networks, size limits, folder support, encryption and self-hosting.';
const PUBLISHED = '2026-12-13';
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
    publishedTime: PUBLISHED,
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
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/og-banner.png'],
  },
};

const article = articleStructuredData({
  url: URL,
  headline: TITLE,
  description: DESCRIPTION,
  datePublished: PUBLISHED,
  dateModified: UPDATED,
  articleSection: 'Comparisons',
});

const breadcrumbs = breadcrumbStructuredData([
  { name: 'Home', url: `${SITE_URL}/` },
  { name: 'AirDelivery vs PairDrop', url: URL },
]);

const faqs = [
  {
    q: 'Are AirDelivery and PairDrop the same kind of tool?',
    a: 'Yes and no. Both are browser-based, open-source P2P transfer tools that avoid uploading your files. PairDrop grows out of the Snapdrop idea and is built around local-network discovery plus pairing rooms. AirDelivery focuses on pairing across networks with a short code, a link or a QR, and on streaming large files and folders to disk.',
  },
  {
    q: 'Which one works across the internet?',
    a: 'Both can, as long as the pairing happens through their signaling service and the network allows WebRTC or a relay. PairDrop’s strongest experience is on a shared network; AirDelivery’s is a code/link/QR handoff between devices that may not share a network.',
  },
  {
    q: 'Can I self-host them?',
    a: 'Both projects are open source. PairDrop documents self-hosting directly. AirDelivery’s repository includes its signaling service and a deploy script, so the same code can be run on your own infrastructure.',
  },
  {
    q: 'Which is better for very large files?',
    a: 'AirDelivery streams files straight to a chosen save folder, so the ceiling is your disk rather than browser memory. PairDrop, like most browser tools, is bounded by what the browser can hold and the WebRTC data channel’s throughput.',
  },
];

export default function AirDeliveryVsPairDrop() {
  return (
    <ArticleShell accent="blue">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />

      <Breadcrumbs
        items={[
          { name: 'AirDelivery', href: '/' },
          { name: 'Guides', href: '/guide/p2p-file-sharing' },
          { name: 'AirDelivery vs PairDrop' },
        ]}
      />

      <ArticleHeader
        eyebrow="Comparison"
        title="AirDelivery vs PairDrop"
        intro="Two open-source, browser-based ways to move a file without uploading it. They overlap a lot — the differences are in how you pair the devices, how far apart they can be, and how large a file you can push."
        updated="Updated 13 December 2026 · 3 minute read"
      />

      <Section id="verdict" title="The short version">
        <p>
          Choose{' '}
          <strong className="font-semibold text-zinc-800 dark:text-zinc-100">PairDrop</strong> if
          you want a mature, local-first tool with automatic discovery on the same network and a
          project you can self-host easily. Choose{' '}
          <strong className="font-semibold text-zinc-800 dark:text-zinc-100">AirDelivery</strong> if
          the two devices are on different networks, if you want recent-device discovery, if you are
          sending folders or multi-GB files, or if you want a four-character handoff with no room to
          manage.
        </p>
      </Section>

      <Section id="compare" title="Side by side">
        <ComparisonTable
          caption="AirDelivery and PairDrop feature comparison"
          columns={['', 'AirDelivery', 'PairDrop']}
          rows={[
            {
              label: 'Pairing',
              cells: ['4-character code, link or QR', '6-digit code, QR or temporary room'],
              highlight: true,
            },
            {
              label: 'Same-network discovery',
              cells: ['Fast connect', 'Automatic device discovery'],
            },
            {
              label: 'Different networks',
              cells: ['Yes — code, link or QR', 'Yes — pairing code or room'],
            },
            { label: 'Install', cells: ['None — browser only', 'None — browser only'] },
            { label: 'Account', cells: ['Not required', 'Not required'] },
            { label: 'Folders', cells: ['Yes', 'File-by-file'] },
            {
              label: 'Large files',
              cells: ['Streams to a chosen save folder', 'Bounded by browser memory'],
              highlight: true,
            },
            { label: 'Cloud copy', cells: ['Never', 'Never'] },
            { label: 'Encryption', cells: ['WebRTC DTLS', 'WebRTC DTLS'] },
            { label: 'Open source', cells: ['GPL-3.0', 'GPL-3.0'] },
            { label: 'Self-hosting', cells: ['Signaling service included', 'Documented'] },
          ]}
        />
      </Section>

      <Section id="pairdrop-wins" title="Where PairDrop is the better choice">
        <ul className="list-disc space-y-2 pl-5">
          <li>You mostly transfer between your own devices on one Wi-Fi and want zero pairing.</li>
          <li>You want a project with a long track record of browser-based local sharing.</li>
          <li>You want self-hosting documented as a first-class path.</li>
          <li>The devices are near each other and the file is a normal photo or document.</li>
        </ul>
      </Section>

      <Section id="airdelivery-wins" title="Where AirDelivery is the better choice">
        <ul className="list-disc space-y-2 pl-5">
          <li>The sender and receiver are not on the same network.</li>
          <li>You are moving a folder, or a file large enough that browser memory matters.</li>
          <li>You want the receiving side to pick a save folder and stream straight to disk.</li>
          <li>You prefer a four-character code or a QR over a room-based flow.</li>
        </ul>
      </Section>

      <Section id="shared" title="What both get right">
        <p>
          Neither tool uploads your file to storage. Both use WebRTC data channels, so the transfer
          is encrypted between the browsers, and both are open source under GPL-3.0. If your goal is
          simply “do not put this file on a server”, either is a reasonable answer — the question is
          which pairing flow fits the two devices in front of you.
        </p>
        <Callout>
          A practical test: if both people are in the same room, PairDrop’s discovery is lovely. If
          one of them is on a phone across the country, the code-and-link flow is less work.
        </Callout>
      </Section>

      <Section id="faq" title="Frequently asked questions">
        <Faq items={faqs} />
      </Section>

      <RelatedLinks
        items={[
          {
            href: '/guide/p2p-file-sharing',
            title: 'How browser P2P works',
            note: 'The signaling, relay and encryption model both tools rely on.',
          },
          {
            href: '/alternatives/airdrop',
            title: 'AirDrop alternatives compared',
            note: 'LocalSend, WeTransfer, Google Drive and the cable.',
          },
        ]}
      />

      <Cta
        title="Send across networks in one step"
        body="Open AirDelivery on both devices, share the four-character code, and skip the upload."
      />
    </ArticleShell>
  );
}
