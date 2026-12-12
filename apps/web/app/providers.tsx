'use client';

import { SignalingProvider } from '@/context/SignalingContext';
import { WebRTCProvider } from '@/context/WebRTCContext';
import { ToastProvider } from '@/components/toast';
import type { ReactNode } from 'react';

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <SignalingProvider>
      <WebRTCProvider>
        <ToastProvider>{children}</ToastProvider>
      </WebRTCProvider>
    </SignalingProvider>
  );
}
