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

const URL = `${SITE_URL}/alternatives/airdrop`;
const TITLE = 'AirDrop Alternatives for Windows, Android and the Web';
const DESCRIPTION =
  'AirDrop only works between Apple devices. Compare browser-based, app-based and cloud alternatives, and when a direct peer-to-peer transfer is the better choice.';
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
  articleSection: 'AirDrop alternatives',
});

const breadcrumbs = breadcrumbStructuredData([
  { name: 'Home', url: `${SITE_URL}/` },
  { name: 'AirDrop alternatives', url: URL },
]);

const faqs = [
  {
    q: 'What is the closest thing to AirDrop for Windows and Android?',
    a: 'A browser-based P2P tool gets closest to the AirDrop feeling: open a page on both devices, pair, and send. PairDrop is built around local-network discovery. AirDelivery has Fast connect on the same network and can also show recent connections across networks when the device you want to find is online and visible.',
  },
  {
    q: 'Do both devices need to be on the same Wi-Fi?',
    a: 'Not for AirDelivery. Use a code, link or QR, or enable Recent connections in Fast connect settings to find a device you have connected with before. Same-network transfers are usually faster because traffic can stay on the LAN.',
  },
  {
    q: 'Is a cloud service like WeTransfer better for large files?',
    a: 'It depends on timing. A cloud service wins when the recipient is offline or needs the file later. A direct transfer wins when both people are present: there is no upload step, the file is not stored by a third party, and the transfer is often faster.',
  },
  {
    q: 'Do I need to install anything?',
    a: 'With AirDelivery or PairDrop, no — both devices only need a modern browser. LocalSend is a native app on each device. Cloud services work in a browser but require an upload before the recipient can download.',
  },
];

export default function AirdropAlternatives() {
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
          { name: 'AirDrop alternatives' },
        ]}
      />

      <ArticleHeader
        eyebrow="Comparison"
        title="AirDrop alternatives that work on any device"
        intro="AirDrop is excellent — if both people own Apple hardware and stand close together. Everyone else needs a different route. Here is how the main alternatives differ, and how to choose without installing five apps."
        updated="Updated 13 December 2026 · 5 minute read"
      />

      <Section id="why" title="Why people look for an AirDrop alternative">
        <p>
          AirDrop is limited by two things that are not negotiable: it only runs on Apple devices,
          and it is built for nearby transfers. A Windows laptop, an Android phone, a Linux desktop
          or a colleague in another city are all outside its reach.
        </p>
        <p>
          The alternatives fall into three families: browser-based P2P (no install, works across
          networks), native LAN apps (fast on one network, install required) and cloud transfer
          services (works even when the recipient is offline, but uploads a copy).
        </p>
      </Section>

      <Section id="checklist" title="What to look for">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              No install on the receiving side.
            </strong>{' '}
            The person receiving a file should not have to download an app just to accept it.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Cross-platform by default.
            </strong>{' '}
            iPhone to Windows, Android to Mac, Linux to anything.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              No cloud copy.
            </strong>{' '}
            If privacy is the reason you are avoiding email attachments, a service that stores the
            file is not an improvement.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              A real answer for size.
            </strong>{' '}
            The limit should be your disk and browser, not a plan tier.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Encrypted transport.
            </strong>{' '}
            Look for WebRTC/DTLS or equivalent, and a relay that only forwards ciphertext.
          </li>
        </ul>
      </Section>

      <Section id="compare" title="The alternatives compared">
        <ComparisonTable
          caption="AirDrop alternatives compared by install, account, storage and limits"
          columns={[
            'Tool',
            'Works on',
            'Install',
            'Account',
            'File leaves your devices',
            'Size limit',
          ]}
          rows={[
            {
              label: 'AirDelivery',
              cells: [
                'Any modern browser',
                'No',
                'No',
                'No — direct P2P or encrypted relay',
                'No server-side cap; disk-bound',
              ],
              highlight: true,
            },
            {
              label: 'PairDrop',
              cells: [
                'Any modern browser',
                'No',
                'No',
                'No — direct P2P or relay',
                'Browser memory-bound',
              ],
            },
            {
              label: 'LocalSend',
              cells: [
                'Windows, macOS, Linux, Android, iOS',
                'Yes, on both',
                'No',
                'No — LAN only',
                'Disk-bound',
              ],
            },
            {
              label: 'WeTransfer',
              cells: [
                'Browser and apps',
                'No',
                'No for small sends',
                'Yes — uploaded to cloud',
                'Free-tier cap',
              ],
            },
            {
              label: 'Google Drive',
              cells: [
                'Browser and apps',
                'No',
                'Yes',
                'Yes — stored in Drive',
                'Shared storage quota',
              ],
            },
            {
              label: 'USB cable',
              cells: ['Depends on OS support', 'No', 'No', 'No', 'Disk-bound'],
            },
          ]}
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Product details change; confirm limits and account requirements with each vendor before
          relying on them.
        </p>
      </Section>

      <Section id="browser" title="Browser-based P2P: the closest to AirDrop">
        <p>
          Browser P2P keeps the AirDrop feeling — open, pair, send — without the Apple requirement
          and without an install. The two most common options are PairDrop and AirDelivery.
        </p>
        <p>
          PairDrop is the established open-source option. It shines on a shared network, where
          devices discover each other automatically, and it supports pairing codes and temporary
          rooms when they do not. It is a strong choice if you want to self-host or prefer a
          local-first tool.
        </p>
        <p>
          AirDelivery works across networks: share a four-character code, link or QR, or use Fast
          connect to find a recent device that has opted into availability. The transfer goes ahead
          over an encrypted WebRTC channel. Files and folders stream straight to a chosen save
          folder, so multi-GB transfers do not depend on browser memory. The source is open under
          GPL-3.0.
        </p>
        <Callout>
          Both tools avoid the upload step. The practical difference is where they put the
          convenience: PairDrop optimises local-network discovery; AirDelivery combines nearby and
          visibility-controlled recent-device discovery across networks with large-file transfers.
        </Callout>
      </Section>

      <Section id="local" title="Local-network apps: fast, but an install">
        <p>
          LocalSend is the best-known native option. It is free, open source, encrypted and very
          fast on a LAN because traffic never leaves the network. The trade-offs are the install on
          every device and the same-network requirement.
        </p>
        <p>
          If both devices are yours, on the same Wi-Fi, and you transfer often, a native LAN app is
          hard to beat. For a one-off send to someone else’s device, a browser link is usually less
          friction.
        </p>
      </Section>

      <Section id="cloud" title="Cloud services: when the recipient is offline">
        <p>
          WeTransfer and Google Drive solve a different problem. The file is uploaded once and the
          link can be opened later, from anywhere, by anyone with access. That is the right answer
          when the recipient is asleep, on holiday or behind a network that blocks P2P.
        </p>
        <p>
          The cost is the thing you were trying to avoid: a copy sits on someone else’s storage,
          under their retention and access rules, and the transfer takes two hops — upload, then
          download.
        </p>
      </Section>

      <Section id="offline" title="No internet at all">
        <p>
          A USB cable or a portable drive still wins when there is no network. A phone hotspot plus
          a browser P2P tool is the usual middle ground: the local connection carries the data while
          the internet is only needed to open the page.
        </p>
      </Section>

      <Section id="verdict" title="Which should you use?">
        <ComparisonTable
          caption="Choosing an AirDrop alternative by situation"
          columns={['Situation', 'Best fit']}
          rows={[
            {
              label: 'Send to a Windows or Android device across networks',
              cells: ['A browser P2P tool such as AirDelivery'],
              highlight: true,
            },
            {
              label: 'Both devices on the same Wi-Fi, want auto-discovery',
              cells: ['PairDrop or LocalSend'],
            },
            { label: 'You transfer between your own devices daily', cells: ['LocalSend'] },
            {
              label: 'Recipient is offline or needs the file later',
              cells: ['WeTransfer or Google Drive'],
            },
            { label: 'No network at all', cells: ['USB cable or portable drive'] },
          ]}
        />
      </Section>

      <Section id="faq" title="Frequently asked questions">
        <Faq items={faqs} />
      </Section>

      <RelatedLinks
        items={[
          {
            href: '/guide/p2p-file-sharing',
            title: 'How browser P2P actually works',
            note: 'Signaling, relays, DTLS and what the server never sees.',
          },
          {
            href: '/vs/pairdrop',
            title: 'AirDelivery vs PairDrop',
            note: 'A closer comparison of the two browser-first tools.',
          },
        ]}
      />

      <Cta
        title="Send without installing anything"
        body="Open AirDelivery on both devices, share the code or QR, and send directly. Windows, macOS, Linux, Android and iOS all work."
      />
    </ArticleShell>
  );
}
