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

const URL = `${SITE_URL}/guide/send-large-files`;
const TITLE = 'How to Send Large Files Without Uploading Them (2026)';
const DESCRIPTION =
  'Send a 10 GB file without waiting for an upload. How browser peer-to-peer transfers work, what speed to expect, and how to avoid the usual failures.';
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
  articleSection: 'Large file transfer',
});

const breadcrumbs = breadcrumbStructuredData([
  { name: 'Home', url: `${SITE_URL}/` },
  { name: 'Send large files', url: URL },
]);

const faqs = [
  {
    q: 'Is there a file size limit?',
    a: 'There is no server-side limit, because the file never touches a server. The practical limit is the receiving device: write to a chosen save folder and the transfer streams to disk, so multi-GB files do not depend on browser memory.',
  },
  {
    q: 'How long does a 10 GB transfer take?',
    a: 'Roughly 13 minutes at a sustained 100 Mbps, 27 minutes at 50 Mbps and 67 minutes at 20 Mbps — assuming the connection is stable in both directions. A direct transfer avoids the upload-then-download double hop, so it is often faster than a cloud link on the same line.',
  },
  {
    q: 'Can I close the tab and finish later?',
    a: 'No. A direct transfer has no cloud copy to resume from. Keep both tabs open and awake until it finishes. Closing the receiving tab ends the drop.',
  },
  {
    q: 'What if my laptop sleeps mid-transfer?',
    a: 'The connection drops and the transfer has to be restarted. For long transfers, disable sleep on both devices, keep them plugged in, and prefer a wired or stable Wi-Fi connection.',
  },
  {
    q: 'Does it work on a corporate network?',
    a: 'Sometimes. Strict firewalls can block WebRTC or force a relay, which is slower. AirDelivery shows whether the connection is direct or relayed, so you can tell whether the network is the reason for a slow transfer.',
  },
];

export default function SendLargeFilesGuide() {
  return (
    <ArticleShell accent="green">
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
          { name: 'Send large files' },
        ]}
      />

      <ArticleHeader
        eyebrow="Guide"
        title="How to send a large file without uploading it"
        intro="A 10 GB file should not need a 10 GB upload before the other person can start downloading. A direct browser transfer sends the bytes once, straight to the receiving device — if both sides stay awake and the network cooperates."
        updated="Updated 13 December 2026 · 7 minute read"
      />

      <Section id="quick-answer" title="The quick answer">
        <Callout>
          Open <ContentLink href="/">airdelivery.site</ContentLink> on both devices, share the
          four-character code (or the link / QR), drop the files, and choose a save folder on the
          receiving side. Nothing is uploaded to storage, so there is no server-side size cap — the
          real limit is the receiving disk and how long both tabs stay open.
        </Callout>
        <p>
          That is the whole method. The rest of this guide explains why it is faster than a cloud
          transfer, what speeds to expect, and how to avoid the failures that make people give up on
          large-file transfers.
        </p>
      </Section>

      <Section id="why-slow" title="Why large uploads feel slow">
        <p>
          A cloud transfer is two journeys: your device uploads the file, then the recipient
          downloads it. On a typical home connection the upload is the slow half — often a tenth of
          the download speed — and you cannot leave until it finishes. On top of that, free tiers
          cap the size per transfer, expire links, and sometimes compress or transcode media.
        </p>
        <p>
          Direct P2P makes it one journey. The bytes leave your device and arrive at the other one,
          with no storage in the middle and no upload queue to wait in. On the same Wi-Fi, traffic
          may not leave the network at all.
        </p>
        <ComparisonTable
          caption="Cloud transfer compared with direct transfer for large files"
          columns={['', 'Cloud link', 'Direct browser transfer']}
          rows={[
            { label: 'Journeys', cells: ['Upload, then download', 'One hop'] },
            {
              label: 'Waiting before receiver starts',
              cells: ['Until upload finishes', 'Immediately'],
            },
            { label: 'Size cap', cells: ['Plan-dependent', 'Disk-bound'] },
            { label: 'Copy left behind', cells: ['Yes, until expiry', 'No'] },
            { label: 'Works if receiver is offline', cells: ['Yes', 'No'] },
          ]}
        />
      </Section>

      <Section id="speeds" title="What speed should you expect?">
        <p>
          Transfer time is the file size divided by the slower of the two connections. These are
          ideal-condition estimates; protocol overhead and Wi-Fi quality add some.
        </p>
        <ComparisonTable
          caption="Approximate transfer time by file size and sustained throughput"
          columns={['File size', '20 Mbps', '100 Mbps', '500 Mbps', '1 Gbps LAN']}
          rows={[
            { label: '1 GB', cells: ['~7 min', '~1.5 min', '~20 s', '~10 s'] },
            { label: '10 GB', cells: ['~67 min', '~13 min', '~3 min', '~1.5 min'] },
            { label: '50 GB', cells: ['~5.5 h', '~67 min', '~13 min', '~7 min'] },
            { label: '200 GB', cells: ['~22 h', '~4.5 h', '~53 min', '~27 min'] },
          ]}
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Assume the bottleneck is the slower side. A phone on 5G sending to a laptop on hotel Wi-Fi
          will run at the hotel’s speed, not the phone’s.
        </p>
      </Section>

      <Section id="steps" title="Step by step: send a 10 GB file">
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            Open <ContentLink href="/">airdelivery.site</ContentLink> on both devices. No account,
            no install.
          </li>
          <li>
            On the sending device, share the four-character code, copy the link, or show the QR
            code. Tap an available device in Fast connect, whether nearby or a recent connection.
          </li>
          <li>
            On the receiving device, choose a save folder before the transfer starts. This is the
            important step for large files: the stream goes to disk instead of filling memory.
          </li>
          <li>Drop the files or folders on the sending device and leave both tabs open.</li>
          <li>
            Watch the progress on both sides. When it finishes, the receiving device has the file
            and the transient buffers are released.
          </li>
        </ol>
        <Callout>
          Sending a folder? Pick the folder itself rather than its contents — the structure is
          preserved, and there is no need to zip it first.
        </Callout>
      </Section>

      <Section id="failures" title="The five failures that actually happen">
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              No save folder chosen.
            </strong>{' '}
            Without one, the browser buffers the file. For multi-GB transfers that is the difference
            between a smooth stream and a memory crash.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              A device sleeps.
            </strong>{' '}
            Screens lock, Wi-Fi powers down, the connection drops. Disable sleep for the duration
            and keep both devices charging.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              The tab is closed.
            </strong>{' '}
            There is no cloud copy to resume from. Both tabs must stay open until the end.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              A firewall blocks the direct path.
            </strong>{' '}
            The transfer falls back to an encrypted relay: it still works, but slower. Check the
            connection details panel to see which path you are on.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              The browser throttles a background tab.
            </strong>{' '}
            Keep the sending tab in the foreground, or at least do not let the browser put it to
            sleep.
          </li>
        </ul>
      </Section>

      <Section id="when-cloud" title="When a cloud link is still the right answer">
        <p>
          Direct transfer needs both people present. If the recipient is asleep, in another time
          zone, or needs the file again next week, a cloud service or a shared drive is the better
          tool. The same applies when the destination network blocks WebRTC outright.
        </p>
        <p>
          The honest split: use P2P for a delivery — this file, there, now — and cloud storage for a
          library. See{' '}
          <ContentLink href="/guide/p2p-file-sharing">how browser P2P works</ContentLink> for the
          mechanism, or{' '}
          <ContentLink href="/alternatives/we-transfer">WeTransfer alternatives</ContentLink> for
          the cloud side of the trade-off.
        </p>
      </Section>

      <Section id="faq" title="Frequently asked questions">
        <Faq items={faqs} />
      </Section>

      <RelatedLinks
        items={[
          {
            href: '/guide/p2p-file-sharing',
            title: 'How browser P2P works',
            note: 'Signaling, relays and why files never touch a server.',
          },
          {
            href: '/alternatives/we-transfer',
            title: 'WeTransfer alternatives',
            note: 'When to upload, when to send direct, and what changes.',
          },
        ]}
      />

      <Cta
        title="Try a 10 GB transfer"
        body="Open AirDelivery on both devices, pick a save folder, and send. No upload wait, no size cap."
      />
    </ArticleShell>
  );
}
