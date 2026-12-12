import type { Metadata } from 'next';
import Workspace from '@/components/workspace';
import { homeStructuredData } from '@/lib/schema';

export const metadata: Metadata = {
  title: 'AirDelivery — Send Files Directly, No Uploads, No Limits',
  alternates: { canonical: 'https://airdelivery.site/' },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeStructuredData) }}
      />
      <main className="relative flex min-h-[calc(100svh-3.5rem)] flex-1 items-center justify-center overflow-hidden md:min-h-0">
        <Workspace />
      </main>
    </>
  );
}
