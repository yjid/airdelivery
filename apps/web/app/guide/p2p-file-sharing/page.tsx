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

const URL = `${SITE_URL}/guide/p2p-file-sharing`;
const TITLE = 'P2P File Sharing Explained: How Browser Transfers Work';
const DESCRIPTION =
  'How peer-to-peer file sharing works in the browser: WebRTC data channels, signaling servers, TURN relays, encryption, and when P2P beats uploading.';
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
  articleSection: 'Peer-to-peer file sharing',
});

const breadcrumbs = breadcrumbStructuredData([
  { name: 'Home', url: `${SITE_URL}/` },
  { name: 'P2P file sharing', url: URL },
]);

const guideFaqs = [
  {
    q: 'Do the files go through a server?',
    a: 'No. The bytes travel over an encrypted WebRTC data channel between the two browsers. A signaling server introduces the peers and exchanges connection details, and a TURN relay may forward encrypted packets when a direct path is blocked — but neither stores the file.',
  },
  {
    q: 'Is a direct browser transfer encrypted?',
    a: 'WebRTC data channels use DTLS encryption. The browsers verify each other’s certificate fingerprints during the handshake, and a relay only sees ciphertext. AirDelivery does not upload, name or store your files on its servers.',
  },
  {
    q: 'Why do both tabs have to stay open?',
    a: 'A peer-to-peer transfer has no copy sitting in the cloud. If the receiving tab closes, the only destination for the bytes is gone. AirDelivery keeps buffered data transient and releases it when the drop ends, which is also why a transfer cannot be resumed from another device later.',
  },
  {
    q: 'Is there a file size limit?',
    a: 'There is no server-side limit because files never touch a server. A chosen save folder streams any size straight to disk. Without one, small files stay in memory and larger files use OPFS or the browser’s memory limit.',
  },
  {
    q: 'What happens when a network blocks the direct path?',
    a: 'The browsers fall back to a TURN relay, which forwards encrypted packets between them. It is slower than a direct connection, but the file is still encrypted and still never stored. The connection details panel shows whether you are direct or relayed and why.',
  },
  {
    q: 'Does it work between a phone and a laptop?',
    a: 'Yes. Any modern browser with WebRTC support works — Chrome, Edge, Firefox and Safari on phones, tablets, desktops and different operating systems. No app install or account is needed on either device.',
  },
];

export default function P2PFileSharingGuide() {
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

      <Breadcrumbs items={[{ name: 'AirDelivery', href: '/' }, { name: 'P2P file sharing' }]} />

      <ArticleHeader
        eyebrow="Guide"
        title="P2P file sharing, explained"
        intro="Peer-to-peer file sharing moves a file directly between two devices instead of uploading it to a server first. This guide explains how browsers do it with WebRTC, what the server still sees, and when a direct transfer is the wrong tool."
        updated="Updated 13 December 2026 · 7 minute read"
      />

      <Section id="what-is-p2p" title="What peer-to-peer file sharing means">
        <p>
          In a classic file transfer, the sender uploads a complete copy to a provider’s storage and
          the recipient downloads it from there. The file exists on someone else’s disk, at least
          for a while, and it crosses the internet twice.
        </p>
        <p>
          Peer-to-peer (P2P) removes the middle copy. The two devices open a connection to each
          other and the bytes flow in one direction: sender to receiver. A small signaling service
          helps them find each other, but it is not a warehouse. BitTorrent is the famous P2P
          protocol for many-to-many distribution; WebRTC is the one that runs inside a browser tab
          for a simple one-to-one transfer.
        </p>
        <ComparisonTable
          caption="Cloud upload compared with direct browser transfer"
          columns={['', 'Cloud upload', 'Browser P2P']}
          rows={[
            { label: 'Where the file lives', cells: ['Provider storage', 'Only the two devices'] },
            {
              label: 'Who can read it',
              cells: ['Provider, within its policy', 'The two browsers; a relay sees ciphertext'],
            },
            {
              label: 'Works if the recipient is offline',
              cells: ['Yes, the link waits', 'No, both devices must be present'],
            },
            {
              label: 'Typical size limit',
              cells: ['Set by the plan', 'Set by the receiving disk and browser'],
            },
            {
              label: 'Speed',
              cells: ['Upload, then download', 'One hop; often faster on the same network'],
            },
          ]}
        />
      </Section>

      <Section id="how-it-works" title="How a browser sends a file directly">
        <p>
          A browser cannot simply dial another browser at an address it knows. It has to discover a
          route through NAT and firewalls, agree on encryption, and then keep a stream flowing.
          WebRTC handles that in four stages.
        </p>
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">Signaling.</strong>{' '}
            The two tabs exchange session descriptions — what codecs and channels they support — and
            network candidates through a signaling server. In AirDelivery this is the step behind
            the four-character code, the share link and the QR code.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Path discovery.
            </strong>{' '}
            STUN servers help each side learn its public address. If the two networks allow a direct
            route, the browsers connect to each other. If not, they use a TURN relay that forwards
            packets.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Encryption handshake.
            </strong>{' '}
            The browsers perform a DTLS handshake and verify each other’s certificate fingerprints.
            From this point the data channel is encrypted end to end between the two devices.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">Transfer.</strong>{' '}
            Files are sliced into frames and written to the data channel with backpressure — the
            sender waits when the channel is full instead of piling data into memory. AirDelivery
            uses 256 KB frames and writes them straight to a chosen save folder when the browser
            supports it.
          </li>
        </ol>
        <Callout>
          The signaling server is a matchmaker, not a mailbox. It exchanges connection details and
          then gets out of the way.
        </Callout>
      </Section>

      <Section id="server-sees" title="What the signaling server sees — and what it never sees">
        <p>
          “Peer-to-peer” does not mean “no server anywhere”. It means the server is not part of the
          data path. That distinction matters when you evaluate a tool.
        </p>
        <ComparisonTable
          caption="What the signaling server handles and what it never receives"
          columns={['Item', 'Signaling server', 'Peer-to-peer channel']}
          rows={[
            { label: 'Session descriptions (SDP)', cells: ['Yes', 'Yes'] },
            { label: 'Network candidates (ICE)', cells: ['Yes', 'Yes'] },
            { label: 'File names', cells: ['No', 'Yes, between the two browsers'] },
            { label: 'File contents', cells: ['No', 'Yes, encrypted'] },
            { label: 'Persistent storage of the file', cells: ['No', 'Not applicable'] },
          ]}
        />
        <p>
          A relay is different from the signaling server: it carries encrypted packets when a direct
          route is impossible. It still does not store the file, and because the data channel is
          encrypted between the browsers, all it forwards is ciphertext.
        </p>
      </Section>

      <Section id="direct-vs-relay" title="Direct connection vs relayed connection">
        <p>
          Most home and office networks let the browsers connect directly, especially when both
          devices are on the same Wi-Fi. Mobile carriers, corporate firewalls and symmetric NATs are
          the usual reasons a direct path fails.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">Direct:</strong> the
            bytes travel from one device to the other with no intermediary. This is the fast path.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">Relayed:</strong> a
            TURN server forwards encrypted packets. It is slower because traffic takes a detour, but
            the data stays encrypted and is never stored.
          </li>
        </ul>
        <p>
          A good P2P tool tells you which path you are on. AirDelivery shows the connection type and
          the reason in its connection details panel, so “slow” has an explanation instead of being
          a mystery.
        </p>
      </Section>

      <Section id="is-it-safe" title="Is browser P2P file sharing safe?">
        <p>
          The transport is encrypted with DTLS, and the peers verify certificate fingerprints during
          the handshake. That protects the file in transit, including through a relay. The remaining
          risks are the ones you would have with any transfer:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Who you are sending to.
            </strong>{' '}
            A four-character code or link is a capability: anyone who has it can try to join the
            drop. Share it over a channel you trust, not a public post.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              The receiving device.
            </strong>{' '}
            A file that lands on a compromised machine is compromised, encrypted or not.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              The client itself.
            </strong>{' '}
            Because the code runs in your browser, open source matters: it lets people check what
            the page actually does. AirDelivery’s code is public under GPL-3.0.
          </li>
        </ul>
        <p>
          No transfer method removes the need to trust the software you run or the person you send
          to. P2P removes one more party — the storage provider — from the middle.
        </p>
      </Section>

      <Section id="when-to-use" title="When P2P is the right tool — and when it is not">
        <ComparisonTable
          caption="Choosing between a direct transfer and a cloud link"
          columns={['Situation', 'Better choice']}
          rows={[
            {
              label: 'Both people are online and the file is large',
              cells: ['Direct P2P'],
              highlight: true,
            },
            {
              label: 'Privacy matters; you do not want a cloud copy',
              cells: ['Direct P2P'],
              highlight: true,
            },
            {
              label: 'Two devices on the same Wi-Fi',
              cells: ['Direct P2P — usually the fastest option'],
              highlight: true,
            },
            {
              label: 'The recipient is asleep or offline',
              cells: ['A cloud link that waits'],
            },
            {
              label: 'You need the file available again next week',
              cells: ['Cloud storage or sync'],
            },
            {
              label: 'You need version history or collaboration',
              cells: ['A drive, not a transfer tool'],
            },
          ]}
        />
        <p>
          The rule of thumb: a transfer is a delivery — this file, there, now. Sync is a
          subscription — these files, everywhere, always. Use the cloud for the library and P2P for
          the courier.
        </p>
      </Section>

      <Section id="send-a-file" title="How to send a file with AirDelivery">
        <ol className="list-decimal space-y-3 pl-5">
          <li>
            Open <ContentLink href="/">airdelivery.site</ContentLink> on both devices.
          </li>
          <li>
            Share the four-character code, copy the link, scan the QR code, or tap an available
            device in Fast connect. Recent devices can appear across networks when they opt in.
          </li>
          <li>
            Drop files or folders into the page. Choose a save folder on the receiving device if you
            are sending something large.
          </li>
        </ol>
        <p>
          There is no account, no upload step and no waiting for a copy to appear in someone’s
          storage. When the transfer finishes, close the tab; the transient buffers are released.
        </p>
      </Section>

      <Section id="limits" title="Limits worth knowing before you start">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Both tabs stay open.
            </strong>{' '}
            There is no cloud copy to fall back on. Close the tab and the drop ends.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              No resume after closing.
            </strong>{' '}
            If the connection drops, AirDelivery can attempt to reconnect, but it cannot continue a
            transfer whose receiving tab is gone.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Memory is the real ceiling.
            </strong>{' '}
            Without a chosen save folder, the browser buffers the file. Pick a folder for multi-GB
            transfers.
          </li>
          <li>
            <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
              Locked-down networks.
            </strong>{' '}
            Some corporate firewalls force a relay or block WebRTC entirely. The connection panel
            tells you which one you hit.
          </li>
        </ul>
      </Section>

      <Section id="faq" title="Frequently asked questions">
        <Faq items={guideFaqs} />
      </Section>

      <RelatedLinks
        items={[
          {
            href: '/guide/send-large-files',
            title: 'How to send large files',
            note: 'Size limits, realistic speeds and the failures to avoid.',
          },
          {
            href: '/alternatives/we-transfer',
            title: 'WeTransfer alternatives',
            note: 'When to upload, when to send direct, and what changes.',
          },
          {
            href: '/alternatives/airdrop',
            title: 'AirDrop alternatives that work everywhere',
            note: 'Compare browser, app and cloud options for Windows, Android and iPhone.',
          },
          {
            href: '/vs/pairdrop',
            title: 'AirDelivery vs PairDrop',
            note: 'Two browser-first tools compared on pairing, reach and self-hosting.',
          },
        ]}
      />

      <Cta
        title="Try a direct transfer"
        body="Open AirDelivery on both devices, share the code or QR, and send. No account, no upload, no size cap."
      />
    </ArticleShell>
  );
}
