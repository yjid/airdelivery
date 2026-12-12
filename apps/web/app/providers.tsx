'use client';

import { SignalingProvider } from '@/context/SignalingContext';
import { WebRTCProvider } from '@/context/WebRTCContext';
import type { ReactNode } from 'react';

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <SignalingProvider>
      <WebRTCProvider>{children}</WebRTCProvider>
    </SignalingProvider>
  );
}
