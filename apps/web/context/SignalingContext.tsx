'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  SignalingClient,
  getDisplayName,
  getSessionId,
  type SignalingStatus,
} from '@/lib/signaling';

type SignalingState = {
  client: SignalingClient;
  status: SignalingStatus;
  sessionId: string;
  name: string;
};

const SignalingContext = createContext<SignalingState | null>(null);

export function SignalingProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new SignalingClient());
  const [status, setStatus] = useState<SignalingStatus>(() => client.getStatus());
  const sessionId = useMemo(() => client.sessionId || getSessionId(), [client]);
  const name = useMemo(() => client.name || getDisplayName(), [client]);

  useEffect(() => client.on('status', setStatus), [client]);

  const value = useMemo(
    () => ({ client, status, sessionId, name }),
    [client, status, sessionId, name],
  );

  return <SignalingContext.Provider value={value}>{children}</SignalingContext.Provider>;
}

export function useSignaling(): SignalingState {
  const context = useContext(SignalingContext);
  if (!context) throw new Error('useSignaling must be used inside <SignalingProvider>');
  return context;
}
