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

const URL = `${SITE_URL}/alternatives/we-transfer`;
const TITLE = "WeTransfer Alternatives That Don't Upload Your Files";
const DESCRIPTION =
  'Compare WeTransfer with browser P2P, local-network apps and shared drives. When an upload is still the right choice, and when sending direct is faster.';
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
  articleSection: 'WeTransfer alternatives',
});

const breadcrumbs = breadcrumbStructuredData([
  { name: 'Home', url: `${SITE_URL}/` },
  { name: 'WeTransfer alternatives', url: URL },
]);

const faqs = [
  {
    q: 'What is the main difference between WeTransfer and AirDelivery?',
    a: 'WeTransfer uploads the file to its storage and gives the recipient a link. AirDelivery sends the file directly between the two browsers over an encrypted WebRTC channel, so there is no upload step and no stored copy. The trade-off is that both people must be online at the same time.',
  },
  {
    q: 'Is AirDelivery really free with no size limit?',
    a: 'Yes — there is no server-side size cap because the file never touches a server. The practical limit is the receiving device’s disk and browser. Choose a save folder on the receiving side and the transfer streams straight to disk.',
  },
  {
    q: 'When should I still use WeTransfer?',
    a: 'When the recipient is offline, when the file needs to stay available for days, or when a corporate network blocks WebRTC. An upload-then-link service is the better tool for those cases.',
  },
  {
    q: 'Do I need an account for either service?',
    a: 'AirDelivery needs no account and no install on either device. WeTransfer’s free flow asks for an email address to send; paid plans add storage and larger transfer caps.',
  },
];

export default function WeTransferAlternatives() {
  return (
    <ArticleShell>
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
          { name: 'WeTransfer alternatives' },
        ]}
      />

      <ArticleHeader
        eyebrow="Comparison"
        title="WeTransfer alternatives without the upload"
        intro="WeTransfer made sending a big file normal, but it still works the old way: upload a complete copy, then hand over a link that expires. If both people are online, there is a faster route."
        updated="Updated 13 December 2026 · 5 minute read"
      />

      <Section id="why" title="Why look for an alternative">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              The upload wait.
            </strong>{' '}
            On a normal home connection you wait for the whole file to upload before the recipient
            can start downloading.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">Tier limits.</strong>{' '}
            Free transfers are capped per send, and the cap changes over time.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Expiring links.
            </strong>{' '}
            The recipient has a window to download before the file is deleted.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              A stored copy.
            </strong>{' '}
            For a private document, a copy on someone else’s storage is the thing you wanted to
            avoid.
          </li>
        </ul>
      </Section>

      <Section id="families" title="Three kinds of alternative">
        <p>
          <strong className="font-semibold text-zinc-800 dark:text-zinc-100">Browser P2P</strong> —
          AirDelivery and PairDrop. No install, no account, no stored copy. Works across networks if
          the network allows WebRTC; falls back to an encrypted relay when it does not.
        </p>
        <p>
          <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
            Local-network apps
          </strong>{' '}
          — LocalSend. Very fast when both devices are on the same Wi-Fi, but it needs an install on
          each device and does not solve remote sends.
        </p>
        <p>
          <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
            Cloud drives and transfer services
          </strong>{' '}
          — WeTransfer, Google Drive, Dropbox. The right answer when the recipient is offline or the
          file must stay available. The cost is the upload and the stored copy.
        </p>
      </Section>

      <Section id="compare" title="How they compare">
        <ComparisonTable
          caption="WeTransfer alternatives compared by upload, account, storage and offline support"
          columns={[
            'Tool',
            'Upload first',
            'Account / email',
            'Stored copy',
            'Recipient offline',
            'Size limit',
          ]}
          rows={[
            {
              label: 'AirDelivery',
              cells: ['No', 'No', 'No', 'No', 'No server-side cap'],
              highlight: true,
            },
            {
              label: 'PairDrop',
              cells: ['No', 'No', 'No', 'No', 'Browser memory-bound'],
            },
            {
              label: 'LocalSend',
              cells: ['No', 'No', 'No', 'No — same network only', 'Disk-bound'],
            },
            {
              label: 'WeTransfer',
              cells: ['Yes', 'Email to send', 'Yes, until expiry', 'Yes', 'Free-tier cap'],
            },
            {
              label: 'Google Drive',
              cells: ['Yes', 'Account required', 'Yes', 'Yes', 'Shared storage quota'],
            },
          ]}
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Vendor policies change; confirm current limits and account requirements before relying on
          them.
        </p>
      </Section>

      <Section id="wetransfer" title="When WeTransfer is still the better choice">
        <p>
          There is no rivalry here. WeTransfer wins in three situations: the recipient is not online
          now, the file needs to sit somewhere for days, or the network on one side blocks WebRTC.
          In those cases, an upload-and-link service is doing exactly the job you need.
        </p>
        <p>
          The pattern to keep in mind: a transfer is a delivery, a drive is a library. Uploading is
          the right move when the delivery has to wait.
        </p>
      </Section>

      <Section id="direct" title="Sending direct instead: what changes">
        <p>
          With AirDelivery there is no upload screen and no link expiry. You pair the two devices
          with a four-character code, a share link or a QR, and the file streams straight across.
          Because the receiving side can pick a save folder, the size ceiling is the disk rather
          than browser memory.
        </p>
        <Callout>
          The trade-off is presence: both tabs must stay open for the whole transfer, and there is
          no copy to download later. That is the price of not uploading.
        </Callout>
        <p>
          If you are moving a very large file (10 GB+), the direct route also saves the double
          journey — upload, then download. The estimated times are in{' '}
          <ContentLink href="/guide/send-large-files">the large-file guide</ContentLink>.
        </p>
      </Section>

      <Section id="steps" title="Send a file without uploading it">
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            Open <ContentLink href="/">airdelivery.site</ContentLink> on both devices.
          </li>
          <li>
            Share the code, link or QR (or tap the device in Fast connect on the same network).
          </li>
          <li>Choose a save folder on the receiving device for large files.</li>
          <li>Drop the files and keep both tabs open until the transfer completes.</li>
        </ol>
      </Section>

      <Section id="faq" title="Frequently asked questions">
        <Faq items={faqs} />
      </Section>

      <RelatedLinks
        items={[
          {
            href: '/guide/send-large-files',
            title: 'Send large files without uploading',
            note: 'Speed expectations, save folders and the failures to avoid.',
          },
          {
            href: '/guide/p2p-file-sharing',
            title: 'How browser P2P works',
            note: 'What the server sees, and what a relay can and cannot read.',
          },
        ]}
      />

      <Cta
        title="Send without the upload"
        body="Open AirDelivery on both devices and share the code. No account, no stored copy, no size cap."
      />
    </ArticleShell>
  );
}
