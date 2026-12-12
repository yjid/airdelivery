import type { Metadata } from 'next';
import {
  ArticleHeader,
  ArticleShell,
  Breadcrumbs,
  ContentLink,
  RelatedLinks,
  Section,
} from '@/components/content/article';
import { breadcrumbStructuredData, SITE_URL, webPageStructuredData } from '@/lib/schema';
import { FEEDBACK_URL } from '@/lib/links';

const URL = `${SITE_URL}/terms`;
const TITLE = 'Terms of Service — AirDelivery';
const DESCRIPTION =
  'The terms that apply when you use AirDelivery: what the service does, acceptable use, security, warranties and liability.';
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
  { name: 'Terms', url: URL },
]);

export default function TermsPage() {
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

      <Breadcrumbs items={[{ name: 'AirDelivery', href: '/' }, { name: 'Terms' }]} />

      <ArticleHeader
        eyebrow="Legal"
        title="Terms of Service"
        intro="These terms apply when you use AirDelivery. By using the service, you agree to them. If you do not agree, please do not use the service."
        updated="Last updated 13 December 2026"
      />

      <Section id="service" title="1. What the service is">
        <p>
          AirDelivery is a browser-based tool that connects two devices so they can send files
          directly to each other over a peer-to-peer WebRTC connection. A signaling service
          introduces the devices and exchanges connection details; it does not receive or store your
          files.
        </p>
        <p>
          Transfers are ephemeral. When a tab closes or the session ends, the drop ends and the
          transient buffers are released. There is no stored copy to recover later.
        </p>
      </Section>

      <Section id="responsibilities" title="2. Your responsibilities">
        <ul className="list-disc space-y-2 pl-5">
          <li>You must have the right to send the files you choose to share.</li>
          <li>
            You are responsible for who receives the code, link or QR. Anyone with it may attempt to
            join the drop.
          </li>
          <li>
            You are responsible for keeping both devices and tabs available for the duration of a
            transfer.
          </li>
          <li>
            You must not use AirDelivery to share illegal content or content that infringes
            intellectual-property rights.
          </li>
        </ul>
      </Section>

      <Section id="acceptable-use" title="3. Acceptable use">
        <p>
          You agree not to use AirDelivery to break the law, to distribute malware, to harass or
          defraud, or to attack the service or other users. You also agree not to attempt to
          overload the signaling infrastructure, automate abuse, or bypass rate limits.
        </p>
        <p>
          We may block IP addresses or sessions that abuse the platform — for example spamming,
          malicious use or attempts to overload infrastructure.
        </p>
      </Section>

      <Section id="privacy" title="4. Privacy">
        <p>
          How the service handles data is described in the{' '}
          <ContentLink href="/privacy">privacy policy</ContentLink>. In short: no account, no stored
          files, and the signaling service receives connection details rather than file names or
          contents.
        </p>
      </Section>

      <Section id="security" title="5. Security">
        <p>
          WebRTC data channels are encrypted with DTLS, and a TURN relay only forwards ciphertext.
          As with any internet service, absolute security cannot be guaranteed. Verify who you are
          sending to and what you are accepting.
        </p>
        <p>
          The service is provided “as is”, without warranties of any kind, express or implied,
          including fitness for a particular purpose and non-infringement.
        </p>
      </Section>

      <Section id="liability" title="6. Limitation of liability">
        <p>
          To the extent permitted by law, we are not liable for data loss, failed or incomplete
          transfers, or any damages arising from the use or misuse of the service. You use the
          service at your own risk, and you are responsible for keeping your own copies of important
          files.
        </p>
      </Section>

      <Section id="availability" title="7. Availability and changes">
        <p>
          The service is free and provided on a best-effort basis. It may change, be interrupted, or
          be discontinued. These terms may be updated; the date at the top of this page shows when
          they last changed. Continued use after a change means you accept the updated terms.
        </p>
      </Section>

      <Section id="open-source" title="8. Open source">
        <p>
          AirDelivery’s source code is published under GPL-3.0. The license governs the code itself;
          these terms govern the hosted service at airdelivery.site.
        </p>
      </Section>

      <Section id="contact" title="9. Contact">
        <p>
          Questions about these terms can be raised in the{' '}
          <ContentLink href={FEEDBACK_URL} external>
            GitHub issue tracker
          </ContentLink>
          .
        </p>
      </Section>

      <RelatedLinks
        items={[
          {
            href: '/privacy',
            title: 'Privacy policy',
            note: 'What the signaling service sees, and what it never receives.',
          },
          {
            href: '/about',
            title: 'About AirDelivery',
            note: 'Who builds it and how the project is funded.',
          },
        ]}
      />
    </ArticleShell>
  );
}
