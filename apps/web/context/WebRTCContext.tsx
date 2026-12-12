'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useFileTransfer } from '@/hooks/useFileTransfer';
import { useWebRTC } from '@/hooks/useWebRTC';
import type { ConnectionInfo } from '@/lib/peer';
import type { PeerInfo } from '@airdelivery/protocol';

type WebRTCState = {
  roomCode: string;
  hostSessionId: string;
  sessionId: string;
  queue: ReturnType<typeof useFileTransfer>['queue'];
  recvQueue: ReturnType<typeof useFileTransfer>['recvQueue'];
  meta: ReturnType<typeof useFileTransfer>['meta'];
  autoDownload: boolean;
  status: ReturnType<typeof useWebRTC>['status'];
  members: PeerInfo[];
  connection: ConnectionInfo;
  dataChannel: RTCDataChannel | null;
  error: string | null;
  memoryLimit: number;
};

type WebRTCActions = {
  createRoom: () => Promise<string>;
  connectToFlight: (code: string) => Promise<void>;
  leaveFlight: () => void;
  handleFileSelect: ReturnType<typeof useFileTransfer>['handleFileSelect'];
  cancelTransfer: ReturnType<typeof useFileTransfer>['cancelTransfer'];
  cancelReceive: ReturnType<typeof useFileTransfer>['cancelReceive'];
  removeTransfer: ReturnType<typeof useFileTransfer>['removeTransfer'];
  pauseTransfer: ReturnType<typeof useFileTransfer>['pauseTransfer'];
  resumeTransfer: ReturnType<typeof useFileTransfer>['resumeTransfer'];
  downloadFile: ReturnType<typeof useFileTransfer>['downloadFile'];
  downloadAll: ReturnType<typeof useFileTransfer>['downloadAll'];
  setAutoDownload: (value: boolean) => void;
  resetTransfer: ReturnType<typeof useFileTransfer>['resetTransfer'];
};

const WebRTCStateContext = createContext<WebRTCState | null>(null);
const WebRTCActionsContext = createContext<WebRTCActions | null>(null);

export function WebRTCProvider({ children }: { children: ReactNode }) {
  const webRTC = useWebRTC();
  const fileTrans = useFileTransfer(webRTC.dataChannel, webRTC.controlChannel, {
    rttMs: webRTC.connection.rttMs,
  });

  const actions = useMemo<WebRTCActions>(
    () => ({
      createRoom: () => webRTC.createRoom(),
      connectToFlight: (code: string) => webRTC.joinRoom(code),
      leaveFlight: () => {
        fileTrans.resetTransfer();
        webRTC.leaveRoom();
      },
      handleFileSelect: fileTrans.handleFileSelect,
      cancelTransfer: fileTrans.cancelTransfer,
      cancelReceive: fileTrans.cancelReceive,
      removeTransfer: fileTrans.removeTransfer,
      pauseTransfer: fileTrans.pauseTransfer,
      resumeTransfer: fileTrans.resumeTransfer,
      downloadFile: fileTrans.downloadFile,
      downloadAll: fileTrans.downloadAll,
      setAutoDownload: fileTrans.setAutoDownload,
      resetTransfer: fileTrans.resetTransfer,
    }),
    [
      webRTC.createRoom,
      webRTC.joinRoom,
      webRTC.leaveRoom,
      fileTrans.resetTransfer,
      fileTrans.handleFileSelect,
      fileTrans.cancelTransfer,
      fileTrans.cancelReceive,
      fileTrans.removeTransfer,
      fileTrans.pauseTransfer,
      fileTrans.resumeTransfer,
      fileTrans.downloadFile,
      fileTrans.downloadAll,
      fileTrans.setAutoDownload,
    ],
  );

  const state: WebRTCState = {
    roomCode: webRTC.roomCode,
    hostSessionId: webRTC.hostSessionId,
    sessionId: webRTC.sessionId,
    queue: fileTrans.queue,
    recvQueue: fileTrans.recvQueue,
    meta: fileTrans.meta,
    autoDownload: fileTrans.autoDownload,
    status: webRTC.status,
    members: webRTC.members,
    connection: webRTC.connection,
    dataChannel: webRTC.dataChannel,
    error: webRTC.error,
    memoryLimit: fileTrans.memoryLimit,
  };

  return (
    <WebRTCStateContext.Provider value={state}>
      <WebRTCActionsContext.Provider value={actions}>{children}</WebRTCActionsContext.Provider>
    </WebRTCStateContext.Provider>
  );
}

export function useWebRTCState(): WebRTCState {
  const context = useContext(WebRTCStateContext);
  if (!context) throw new Error('useWebRTCState must be used inside <WebRTCProvider>');
  return context;
}

export function useWebRTCActions(): WebRTCActions {
  const context = useContext(WebRTCActionsContext);
  if (!context) throw new Error('useWebRTCActions must be used inside <WebRTCProvider>');
  return context;
}
