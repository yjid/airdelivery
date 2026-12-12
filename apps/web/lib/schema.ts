import { faqs } from './faq';
import { FEEDBACK_URL, GITHUB_REPO, X_URL } from './links';

export const SITE_URL = 'https://airdelivery.site';
export const LOGO_URL = `${SITE_URL}/icons/512.png`;
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const APP_ID = `${SITE_URL}/#app`;

const organization = {
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: 'AirDelivery',
  url: `${SITE_URL}/`,
  logo: {
    '@type': 'ImageObject',
    '@id': `${SITE_URL}/#logo`,
    url: LOGO_URL,
    contentUrl: LOGO_URL,
    width: 512,
    height: 512,
    caption: 'AirDelivery',
  },
  image: { '@id': `${SITE_URL}/#logo` },
  description:
    'AirDelivery sends files and folders directly between browsers over encrypted WebRTC. No uploads, no accounts, no artificial size limits.',
  founder: {
    '@type': 'Person',
    name: 'Yash Jangid',
    url: 'https://www.yashjangid.dev/',
    sameAs: [X_URL],
  },
  sameAs: [X_URL, GITHUB_REPO],
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    url: FEEDBACK_URL,
    availableLanguage: 'English',
  },
};

const website = {
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  url: `${SITE_URL}/`,
  name: 'AirDelivery',
  description:
    'Peer-to-peer file sharing with no size limits, no cloud storage and end-to-end encryption.',
  publisher: { '@id': ORGANIZATION_ID },
  inLanguage: 'en',
  logo: { '@id': `${SITE_URL}/#logo` },
};

const softwareApplication = {
  '@type': 'SoftwareApplication',
  '@id': APP_ID,
  name: 'AirDelivery',
  url: `${SITE_URL}/`,
  description:
    'Free peer-to-peer file sharing in the browser. Files stream directly between devices over an encrypted WebRTC data channel; the server only exchanges connection details.',
  applicationCategory: 'UtilitiesApplication',
  applicationSubCategory: 'File Transfer',
  operatingSystem: 'Any device with a modern web browser',
  browserRequirements:
    'Requires JavaScript, WebRTC and a modern browser (Chrome, Edge, Firefox, Safari)',
  isAccessibleForFree: true,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
    availability: 'https://schema.org/InStock',
  },
  featureList: [
    'Direct browser-to-browser transfer over WebRTC',
    'No uploads and no server-side file storage',
    'No account or install required',
    'No server-side file-size limit',
    'Encrypted data channel (DTLS); TURN relay only forwards ciphertext',
    'Connect with a four-character code, link, QR code, or LAN fast connect',
    'Folder transfers with a chosen save folder',
    'Session reconnect and checksum verification',
  ],
  publisher: { '@id': ORGANIZATION_ID },
  sameAs: [GITHUB_REPO, X_URL],
};

const faqPage = {
  '@type': 'FAQPage',
  '@id': `${SITE_URL}/#faq`,
  isPartOf: { '@id': WEBSITE_ID },
  mainEntity: faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.q,
    acceptedAnswer: { '@type': 'Answer', text: faq.a },
  })),
};

export const homeStructuredData = {
  '@context': 'https://schema.org',
  '@graph': [organization, website, softwareApplication, faqPage],
};

export function webPageStructuredData({
  url,
  name,
  description,
}: {
  url: string;
  name: string;
  description: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name,
    description,
    isPartOf: { '@id': WEBSITE_ID },
    about: { '@id': ORGANIZATION_ID },
    inLanguage: 'en',
  };
}

const author = {
  '@type': 'Person',
  name: 'Yash Jangid',
  url: 'https://www.yashjangid.dev/',
  sameAs: [X_URL],
};

export function organizationStructuredData() {
  return {
    '@context': 'https://schema.org',
    '@graph': [organization],
  };
}

export function articleStructuredData({
  url,
  headline,
  description,
  datePublished,
  dateModified,
  articleSection,
}: {
  url: string;
  headline: string;
  description: string;
  datePublished: string;
  dateModified: string;
  articleSection: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    '@id': `${url}#article`,
    headline,
    description,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    datePublished,
    dateModified,
    articleSection,
    inLanguage: 'en',
    author,
    publisher: { '@id': ORGANIZATION_ID },
    isPartOf: { '@id': WEBSITE_ID },
  };
}

export function breadcrumbStructuredData(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
