'use client';

import React, { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Link2, QrCode, RotateCcw, X } from 'lucide-react';
import { isValidRoomCode, normalizeRoomCode, type NearbyPeer } from '@airdelivery/protocol';
import { useSignaling } from '@/context/SignalingContext';
import { useWebRTCActions, useWebRTCState } from '@/context/WebRTCContext';
import { useLocalNetworkPermission } from '@/hooks/useLocalNetworkPermission';
import { useNetworkAdvice } from '@/hooks/useNetworkAdvice';
import { useNetworkInfo } from '@/hooks/useNetworkInfo';
import { useSaveDirectory } from '@/hooks/useSaveDirectory';
import { useWakeLock } from '@/hooks/useWakeLock';
import {
  leaveNearby,
  leaveRecentPresence,
  listNearby,
  mergeAvailablePeers,
  syncRecentPresence,
} from '@/lib/nearby';
import {
  clearRecentDevices,
  getNearbyVisibility,
  getRecentVisibility,
  getRecentDevices,
  rememberDevice,
  setNearbyVisibility as storeNearbyVisibility,
  setRecentVisibility as storeRecentVisibility,
  type RecentDevice,
} from '@/lib/device-history';
import { useToast } from '@/components/toast';
import DitherBackground from '@/components/drop/dither-background';
import LobbyView from '@/components/drop/lobby-view';
import ConnectedView from '@/components/drop/connected-view';
import TransferView from '@/components/drop/transfer-view';
import SpeedTip from '@/components/drop/speed-tip';
import StyledQR from '@/components/drop/styled-qr';
import DebugPanel from '@/components/debug/debug-panel';
import FollowGate from '@/components/follow-gate';
import { hasFollowedOnX, markFollowedOnX } from '@/lib/follow-gate';
import { installDebugCapture } from '@/lib/debug';

type IncomingFastConnect = {
  fromSessionId: string;
  fromName: string;
  fromCode: string;
};

/** Discovery is polled, so keep the beats short enough to feel live. */
const NEARBY_BEAT_MS = 4_000;
const RECENT_BEAT_MS = 15_000;

function enqueueSerialized<T>(
  queue: { current: Promise<unknown> },
  operation: () => Promise<T>,
): Promise<T> {
  const pending = queue.current.then(operation, operation);
  queue.current = pending.catch(() => undefined);
  return pending;
}

export default function Workspace() {
  const {
    createRoom,
    connectToFlight,
    handleFileSelect,
    leaveFlight,
    cancelTransfer,
    cancelReceive,
    removeTransfer,
    downloadFile,
    downloadAll,
    resumeTransfer,
    pauseTransfer,
    setAutoDownload,
    resetTransfer,
  } = useWebRTCActions();

  const {
    roomCode,
    sessionId,
    meta,
    recvQueue,
    queue,
    autoDownload,
    members,
    connection,
    error,
    status,
  } = useWebRTCState();

  const { client, name } = useSignaling();
  const { toast } = useToast();
  const localNetworkPermission = useLocalNetworkPermission();
  const { name: saveFolder, supported: fsSupported, choose: chooseSaveFolder } = useSaveDirectory();
  const network = useNetworkInfo();

  const [initialCode, setInitialCode] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [joinOpen, setJoinOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [nearbyPeers, setNearbyPeers] = useState<NearbyPeer[]>([]);
  const [recentDevices, setRecentDevices] = useState<RecentDevice[]>([]);
  const [onlineRecentDevices, setOnlineRecentDevices] = useState<NearbyPeer[]>([]);
  const [nearbyVisible, setNearbyVisible] = useState(true);
  const [recentVisible, setRecentVisible] = useState(true);
  const [visibilityLoaded, setVisibilityLoaded] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [followGateOpen, setFollowGateOpen] = useState(false);
  const [incomingFastConnects, setIncomingFastConnects] = useState<IncomingFastConnect[]>([]);
  const [outgoingFastConnects, setOutgoingFastConnects] = useState<
    Record<string, { name: string }>
  >({});

  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const joinedRef = useRef(false);
  const createPromiseRef = useRef<Promise<string> | null>(null);
  const startWithFilesRef = useRef<(files: FileList | File[]) => void>(() => undefined);
  const autoRoomRef = useRef(false);
  const incomingTimersRef = useRef<Map<string, number>>(new Map());
  const outgoingTimersRef = useRef<Map<string, number>>(new Map());
  const outgoingRequestsRef = useRef<Map<string, { name: string }>>(new Map());
  const nearbyOperationsRef = useRef<Promise<unknown>>(Promise.resolve());
  const presenceOperationsRef = useRef<Promise<unknown>>(Promise.resolve());
  const acceptingFastConnectRef = useRef(false);
  const remoteRef = useRef<string | undefined>(undefined);
  const pendingShareRef = useRef<{ run: () => void; resume: boolean } | null>(null);

  const removeOutgoingFastConnect = useCallback((sessionId: string) => {
    const timer = outgoingTimersRef.current.get(sessionId);
    if (timer !== undefined) window.clearTimeout(timer);
    outgoingTimersRef.current.delete(sessionId);
    outgoingRequestsRef.current.delete(sessionId);
    setOutgoingFastConnects((current) => {
      if (!(sessionId in current)) return current;
      const next = { ...current };
      delete next[sessionId];
      return next;
    });
  }, []);

  const clearOutgoingFastConnects = useCallback(() => {
    for (const timer of outgoingTimersRef.current.values()) window.clearTimeout(timer);
    outgoingTimersRef.current.clear();
    outgoingRequestsRef.current.clear();
    setOutgoingFastConnects({});
  }, []);

  useEffect(() => {
    installDebugCapture();
    setRecentDevices(getRecentDevices());
    setNearbyVisible(getNearbyVisibility());
    setRecentVisible(getRecentVisibility());
    setVisibilityLoaded(true);
  }, []);

  const remote = members.find(
    (member) => member.sessionId !== sessionId && member.connected !== false,
  );
  const remoteId = remote?.sessionId;
  const availablePeers = mergeAvailablePeers(nearbyPeers, onlineRecentDevices);
  const hasTransfers = queue.length > 0 || recvQueue.length > 0;
  const hasActiveTransfer = [...queue, ...recvQueue].some(
    (item) =>
      item.status === 'sending' || item.status === 'receiving' || item.status === 'finishing',
  );
  useWakeLock(hasActiveTransfer);
  const speedAdvice = useNetworkAdvice({
    permission: localNetworkPermission,
    connection,
    queue,
    recvQueue,
    saveFolder,
    fsSupported,
    network,
  });
  const phase = !remoteId ? 'lobby' : hasTransfers ? 'transfer' : 'connected';
  const hasTransferError =
    queue.some((item) => item.status === 'error') ||
    recvQueue.some((item) => item.status === 'error' || item.verified === false);
  const backgroundAccent =
    localError || error || hasTransferError ? 'red' : remoteId ? 'green' : 'blue';

  useEffect(() => {
    if (status !== 'connected' || !remote) return;
    setRecentDevices(
      rememberDevice({
        sessionId: remote.sessionId,
        name: remote.name,
      }),
    );
  }, [status, remote?.sessionId, remote?.name]);

  /** One in-flight room creation at a time, shared by the first drop and Nearby. */
  const ensureRoom = useCallback(() => {
    if (roomCode) return Promise.resolve(roomCode);
    if (!createPromiseRef.current) {
      createPromiseRef.current = createRoom().finally(() => {
        createPromiseRef.current = null;
      });
    }
    return createPromiseRef.current;
  }, [roomCode, createRoom]);

  /* Join a shared ?code= link once. */
  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('code');
    const normalized = raw ? normalizeRoomCode(raw) : '';
    if (!isValidRoomCode(normalized)) return;
    setInitialCode(normalized);
  }, []);

  useEffect(() => {
    if (!initialCode || joinedRef.current) return;
    joinedRef.current = true;
    setBusy(true);
    void connectToFlight(initialCode)
      .then(() => toast(`Joined ${initialCode}`))
      .catch((err) => {
        setLocalError(err instanceof Error ? err.message : 'Could not join that drop.');
        setInitialCode('');
        if (typeof window !== 'undefined') window.history.replaceState(null, '', '/');
      })
      .finally(() => setBusy(false));
  }, [initialCode, connectToFlight, toast]);

  /* Make the lobby immediately shareable: create one room on arrival. */
  useEffect(() => {
    if (autoRoomRef.current || roomCode || joinOpen || initialCode) return;

    const raw =
      typeof window === 'undefined'
        ? null
        : new URLSearchParams(window.location.search).get('code');
    if (isValidRoomCode(raw ? normalizeRoomCode(raw) : '')) return;

    autoRoomRef.current = true;
    void ensureRoom().catch((err) => {
      setLocalError(err instanceof Error ? err.message : 'Could not start the drop.');
    });
  }, [roomCode, joinOpen, initialCode, ensureRoom]);

  /* Same-network discovery while this device waits for its peer. */
  useEffect(() => {
    if (!visibilityLoaded) return;
    if (!roomCode || remoteId) {
      setNearbyPeers([]);
      if (roomCode || remoteId) {
        void enqueueSerialized(nearbyOperationsRef, () =>
          leaveNearby(sessionId, roomCode || undefined),
        );
      }
      return;
    }

    let cancelled = false;
    let beating = false;

    const beat = async () => {
      if (beating) return;
      beating = true;
      try {
        await enqueueSerialized(nearbyOperationsRef, async () => {
          if (cancelled) return;
          try {
            const peers = await listNearby({
              sessionId,
              name,
              code: roomCode,
              visible: nearbyVisible,
            });
            if (!cancelled) setNearbyPeers(peers);
          } catch {
            // Nearby is optional; never interrupt the page for it.
          }
        });
      } finally {
        beating = false;
      }
    };

    // Re-check the moment the tab is focused again instead of waiting for the
    // next tick; background tabs have their timers throttled to ~1/minute.
    const refresh = () => {
      if (document.visibilityState === 'visible') void beat();
    };

    void beat();
    const timer = window.setInterval(beat, NEARBY_BEAT_MS);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      void enqueueSerialized(nearbyOperationsRef, () => leaveNearby(sessionId, roomCode));
    };
  }, [roomCode, remoteId, sessionId, name, nearbyVisible, visibilityLoaded]);

  /* Remove presence when the tab closes. */
  useEffect(
    () => () => {
      void enqueueSerialized(nearbyOperationsRef, () => leaveNearby(sessionId));
      void enqueueSerialized(presenceOperationsRef, () => leaveRecentPresence(sessionId));
    },
    [sessionId],
  );

  /* Recent-device presence expires quickly if this tab goes away. */
  useEffect(() => {
    if (!visibilityLoaded) return;
    if (!roomCode || remoteId) {
      setOnlineRecentDevices([]);
      if (roomCode || remoteId) {
        void enqueueSerialized(presenceOperationsRef, () => leaveRecentPresence(sessionId));
      }
      return;
    }

    if (recentDevices.length === 0 && !recentVisible) {
      setOnlineRecentDevices([]);
      return;
    }

    let cancelled = false;
    let syncing = false;
    const sync = async () => {
      if (syncing) return;
      syncing = true;
      await enqueueSerialized(presenceOperationsRef, async () => {
        if (cancelled) return;
        try {
          const peers = await syncRecentPresence({
            sessionId,
            name,
            code: roomCode,
            enabled: recentVisible,
            knownSessionIds: recentDevices.map((device) => device.sessionId),
          });
          if (!cancelled) setOnlineRecentDevices(peers);
        } catch {
          // Recent-device presence is optional; do not interrupt transfers.
        } finally {
          syncing = false;
        }
      });
    };

    void sync();
    const timer = window.setInterval(() => void sync(), RECENT_BEAT_MS);
    const onPageHide = () => void leaveRecentPresence(sessionId);
    const refresh = () => {
      if (document.visibilityState === 'visible') void sync();
    };
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      void enqueueSerialized(presenceOperationsRef, () => leaveRecentPresence(sessionId));
    };
  }, [roomCode, remoteId, sessionId, name, recentVisible, recentDevices, visibilityLoaded]);

  useEffect(() => {
    remoteRef.current = remoteId;
    if (!remoteId) return;
    clearOutgoingFastConnects();
  }, [remoteId, clearOutgoingFastConnects]);

  /* Fast connect is a handshake: the other device must accept first. */
  useEffect(() => {
    const offRequest = client.on('fast-connect-request', (request) => {
      if (remoteRef.current || acceptingFastConnectRef.current) {
        void client.declineFastConnect({
          code: request.fromCode,
          sessionId: request.fromSessionId,
        });
        toast(`${request.fromName} tried to connect, but you're already in a drop.`, 'error');
        return;
      }

      const previousTimer = incomingTimersRef.current.get(request.fromSessionId);
      if (previousTimer !== undefined) window.clearTimeout(previousTimer);

      setIncomingFastConnects((current) =>
        current.some((item) => item.fromSessionId === request.fromSessionId)
          ? current
          : [...current, request],
      );
      const timer = window.setTimeout(() => {
        incomingTimersRef.current.delete(request.fromSessionId);
        setIncomingFastConnects((current) =>
          current.filter((item) => item.fromSessionId !== request.fromSessionId),
        );
      }, 30_000);
      incomingTimersRef.current.set(request.fromSessionId, timer);
      toast(`${request.fromName} wants to connect`);
    });

    const offDecline = client.on('fast-connect-decline', ({ fromSessionId, fromName }) => {
      const declinedIds =
        fromSessionId && outgoingRequestsRef.current.has(fromSessionId)
          ? [fromSessionId]
          : Array.from(outgoingRequestsRef.current.entries())
              .filter(([, request]) => request.name === fromName)
              .map(([sessionId]) => sessionId);
      declinedIds.forEach(removeOutgoingFastConnect);
      toast(`${fromName} declined the request`);
    });

    return () => {
      offRequest();
      offDecline();
      for (const timer of incomingTimersRef.current.values()) window.clearTimeout(timer);
      incomingTimersRef.current.clear();
      for (const timer of outgoingTimersRef.current.values()) window.clearTimeout(timer);
      outgoingTimersRef.current.clear();
    };
  }, [client, removeOutgoingFastConnect, toast]);

  /**
   * Sending is the one action behind the follow gate. The click on the X link
   * is the condition: we cannot verify a follow without X authorisation.
   */
  const requestShare = useCallback((action: () => void, resume = true) => {
    if (hasFollowedOnX()) {
      action();
      return;
    }
    pendingShareRef.current = { run: action, resume };
    setFollowGateOpen(true);
  }, []);

  const onFollowConfirmed = useCallback(() => {
    markFollowedOnX();
    setFollowGateOpen(false);
    const pending = pendingShareRef.current;
    pendingShareRef.current = null;
    if (pending?.resume) {
      pending.run();
    } else {
      toast('Follow @imgochi on X, then come back and send.', 'success');
    }
  }, [toast]);

  const startWithFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      setBusy(true);
      setLocalError(null);
      setJoinOpen(false);
      try {
        if (!roomCode) await ensureRoom();
        handleFileSelect({ target: { files } } as unknown as React.ChangeEvent<HTMLInputElement>);
        toast(`${list.length} file${list.length === 1 ? '' : 's'} added`);
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Could not start the drop.');
        toast('Could not start the drop', 'error');
      } finally {
        setBusy(false);
      }
    },
    [roomCode, ensureRoom, handleFileSelect, toast],
  );

  useEffect(() => {
    startWithFilesRef.current = startWithFiles;
  }, [startWithFiles]);

  /* Paste files straight from the clipboard. */
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.files ?? []);
      if (files.length === 0) return;
      event.preventDefault();
      requestShare(() => void startWithFilesRef.current(files));
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [requestShare]);

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    const items = Array.from(event.dataTransfer.items ?? []);
    const files: File[] = [];
    for (const item of items) {
      if (item.kind !== 'file') continue;
      const file = item.getAsFile();
      if (file) files.push(file);
    }
    if (files.length === 0) files.push(...Array.from(event.dataTransfer.files));
    requestShare(() => void startWithFiles(files));
  };

  const onInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    void startWithFiles(files);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
  };

  const join = useCallback(async () => {
    const normalized = normalizeRoomCode(codeInput);
    if (!isValidRoomCode(normalized)) {
      toast('Enter the 4-character code', 'error');
      return;
    }

    setBusy(true);
    setLocalError(null);
    try {
      await connectToFlight(normalized);
      setJoinOpen(false);
      toast(`Joined ${normalized}`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not join that drop.');
      toast('Could not join that drop', 'error');
    } finally {
      setBusy(false);
    }
  }, [codeInput, connectToFlight, toast]);

  const fastConnect = async (peer: NearbyPeer) => {
    if (outgoingRequestsRef.current.has(peer.sessionId)) return;

    outgoingRequestsRef.current.set(peer.sessionId, { name: peer.name });
    setOutgoingFastConnects((current) => ({
      ...current,
      [peer.sessionId]: { name: peer.name },
    }));
    setLocalError(null);
    try {
      await client.requestFastConnect({
        code: peer.code,
        sessionId: peer.sessionId,
        name: peer.name,
      });
      if (!outgoingRequestsRef.current.has(peer.sessionId)) return;
      const timer = window.setTimeout(() => {
        removeOutgoingFastConnect(peer.sessionId);
        toast(`${peer.name} did not answer`, 'error');
      }, 30_000);
      outgoingTimersRef.current.set(peer.sessionId, timer);
      toast(`Request sent to ${peer.name}`);
    } catch (err) {
      removeOutgoingFastConnect(peer.sessionId);
      const message = err instanceof Error ? err.message : `Could not reach ${peer.name}.`;
      setLocalError(message);
      toast(message, 'error');
    }
  };

  const toggleNearbyVisibility = (visible: boolean) => {
    storeNearbyVisibility(visible);
    setNearbyVisible(visible);
  };

  const toggleRecentVisibility = (visible: boolean) => {
    storeRecentVisibility(visible);
    setRecentVisible(visible);
  };

  const clearHistory = () => {
    clearRecentDevices();
    setRecentDevices([]);
    setOnlineRecentDevices([]);
    toast('Recent device history cleared');
  };

  const acceptFastConnect = async (request: IncomingFastConnect) => {
    if (acceptingFastConnectRef.current) return;
    acceptingFastConnectRef.current = true;

    const otherRequests = incomingFastConnects.filter(
      (item) => item.fromSessionId !== request.fromSessionId,
    );
    for (const timer of incomingTimersRef.current.values()) window.clearTimeout(timer);
    incomingTimersRef.current.clear();
    setIncomingFastConnects([]);
    for (const other of otherRequests) {
      void client.declineFastConnect({
        code: other.fromCode,
        sessionId: other.fromSessionId,
      });
    }
    clearOutgoingFastConnects();

    setBusy(true);
    setLocalError(null);
    try {
      await connectToFlight(request.fromCode);
      toast(`Connected to ${request.fromName}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not connect.';
      setLocalError(message);
      toast(message, 'error');
    } finally {
      acceptingFastConnectRef.current = false;
      setBusy(false);
    }
  };

  const declineFastConnect = (request: IncomingFastConnect) => {
    const timer = incomingTimersRef.current.get(request.fromSessionId);
    if (timer !== undefined) window.clearTimeout(timer);
    incomingTimersRef.current.delete(request.fromSessionId);
    setIncomingFastConnects((current) =>
      current.filter((item) => item.fromSessionId !== request.fromSessionId),
    );

    void client.declineFastConnect({
      code: request.fromCode,
      sessionId: request.fromSessionId,
    });
    toast(`Declined ${request.fromName}`);
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied`, 'success');
    } catch {
      toast('Copy failed', 'error');
    }
  };

  const shareUrl =
    roomCode && typeof window !== 'undefined' ? `${window.location.origin}/?code=${roomCode}` : '';

  const share = async () => {
    if (!roomCode) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'AirDelivery',
          text: 'Send files directly, browser to browser.',
          url: shareUrl,
        });
        return;
      } catch {
        // User dismissed the share sheet.
      }
    }
    await copy(shareUrl, 'Link');
  };

  const leave = (showToast = true) => {
    void leaveNearby(sessionId);
    leaveFlight();
    resetTransfer();
    setInitialCode('');
    setCodeInput('');
    setJoinOpen(false);
    setLocalError(null);
    for (const timer of incomingTimersRef.current.values()) window.clearTimeout(timer);
    incomingTimersRef.current.clear();
    setIncomingFastConnects([]);
    acceptingFastConnectRef.current = false;
    clearOutgoingFastConnects();
    joinedRef.current = false;
    autoRoomRef.current = false;
    if (typeof window !== 'undefined') window.history.replaceState(null, '', '/');
    if (showToast) toast('Drop closed');
  };

  const startNewDrop = async () => {
    if (busy) return;
    leave(false);
    // Prevent the lobby effect from racing this explicit room creation.
    autoRoomRef.current = true;
    setBusy(true);
    try {
      await createRoom();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not start a new drop.';
      setLocalError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const clearList = () => {
    resetTransfer();
    toast('Transfer list cleared');
  };

  return (
    <>
      <DitherBackground accent={backgroundAccent} paused={phase === 'transfer'} />
      <div
        className="relative z-10 flex h-full w-full items-center justify-center"
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <div
          key={phase}
          className={`workspace-phase h-full w-full ${
            phase === 'lobby' && (localError || error || status === 'closed') ? 'pt-28 sm:pt-0' : ''
          }`}
        >
          {phase === 'lobby' && (
            <LobbyView
              code={roomCode}
              availablePeers={availablePeers}
              nearbyVisible={nearbyVisible}
              recentVisible={recentVisible}
              queuedCount={queue.length}
              selfName={name}
              incomingRequests={incomingFastConnects}
              requestingSessionIds={Object.keys(outgoingFastConnects)}
              dragging={dragging}
              busy={busy}
              joinOpen={joinOpen}
              setJoinOpen={setJoinOpen}
              joinCode={codeInput}
              setJoinCode={(value) => setCodeInput(normalizeRoomCode(value).slice(0, 4))}
              onPickFiles={() => requestShare(() => fileInput.current?.click(), false)}
              onPickFolder={() => requestShare(() => folderInput.current?.click(), false)}
              onJoin={() => void join()}
              onCopyCode={() => void copy(roomCode, 'Code')}
              onShare={() => void share()}
              onQR={() => setShowShare(true)}
              onFastConnect={(peer) => void fastConnect(peer)}
              onToggleNearbyVisibility={toggleNearbyVisibility}
              onToggleRecentVisibility={toggleRecentVisibility}
              onClearHistory={clearHistory}
              onAcceptFastConnect={(request) => void acceptFastConnect(request)}
              onDeclineFastConnect={declineFastConnect}
            />
          )}

          {phase === 'connected' && remote && (
            <ConnectedView
              remoteName={remote.name}
              connection={connection}
              permission={localNetworkPermission}
              dragging={dragging}
              onPickFiles={() => requestShare(() => fileInput.current?.click(), false)}
              onPickFolder={() => requestShare(() => folderInput.current?.click(), false)}
              onLeave={leave}
            />
          )}

          {phase === 'transfer' && remote && (
            <TransferView
              queue={queue}
              recvQueue={recvQueue}
              remoteName={remote.name}
              meta={meta}
              connection={connection}
              permission={localNetworkPermission}
              dragging={dragging}
              autoDownload={autoDownload}
              setAutoDownload={setAutoDownload}
              onPickFiles={() => requestShare(() => fileInput.current?.click(), false)}
              onPickFolder={() => requestShare(() => folderInput.current?.click(), false)}
              onPause={pauseTransfer}
              onResume={resumeTransfer}
              onCancel={cancelTransfer}
              onCancelReceive={cancelReceive}
              onRemove={removeTransfer}
              onDownload={downloadFile}
              onDownloadAll={downloadAll}
              onClear={clearList}
              onLeave={leave}
            />
          )}
        </div>

        {speedAdvice && (
          <SpeedTip advice={speedAdvice} onChooseSaveFolder={() => void chooseSaveFolder()} />
        )}

        {(localError || error || status === 'closed') &&
          (phase === 'lobby' ? (
            <div
              role="alert"
              className="absolute top-3 left-1/2 z-20 flex w-[min(90vw,32rem)] -translate-x-1/2 flex-col items-start gap-2 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-600 backdrop-blur sm:top-6 sm:w-auto sm:max-w-[min(90vw,32rem)] sm:flex-row sm:items-center sm:gap-3 sm:rounded-full sm:py-2 dark:text-red-300"
            >
              <span className="w-full min-w-0 break-words leading-snug">
                {localError || error || 'The drop has closed.'}
              </span>
              <button
                type="button"
                onClick={() => void startNewDrop()}
                disabled={busy}
                className="inline-flex min-h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-red-500/10 px-3 py-1 font-medium transition hover:bg-red-500/20 disabled:opacity-50 sm:min-h-0 sm:w-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Start a new drop
              </button>
            </div>
          ) : (
            <p
              role="alert"
              className="absolute top-3 left-1/2 z-20 w-[min(90vw,32rem)] -translate-x-1/2 break-words rounded-2xl bg-red-500/10 px-4 py-3 text-sm leading-snug text-red-600 backdrop-blur sm:top-6 sm:w-auto sm:max-w-[min(90vw,32rem)] sm:rounded-full sm:py-2 dark:text-red-300"
            >
              {localError || error || 'The drop has closed.'}
            </p>
          ))}

        <input ref={fileInput} type="file" multiple hidden onChange={onInputChange} />
        <input
          ref={folderInput}
          type="file"
          multiple
          hidden
          // @ts-expect-error webkitdirectory is not in the React types
          webkitdirectory="true"
          onChange={onInputChange}
        />

        {showShare &&
          roomCode &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-zinc-950/20 p-4 backdrop-blur-sm"
              onClick={() => setShowShare(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Scan to join"
                className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-y-auto rounded-[1.75rem] bg-[var(--paper)] p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.4)] ring-1 ring-black/5 sm:p-6 dark:bg-zinc-900 dark:ring-white/10"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-zinc-500 dark:text-zinc-400">
                      <QrCode className="h-4 w-4" /> Scan to join
                    </p>
                    <p className="mt-1 text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                      Join this drop
                    </p>
                  </div>
                  <button
                    onClick={() => setShowShare(false)}
                    aria-label="Close"
                    className="rounded-full p-1 text-zinc-400 transition hover:bg-black/5 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-5 flex justify-center">
                  <div className="rounded-[1.75rem] bg-white p-3 shadow-sm ring-1 ring-black/10 sm:p-4">
                    <div className="rounded-xl bg-white p-1">
                      <StyledQR value={shareUrl} size={224} />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 rounded-2xl bg-black/[0.04] px-4 py-3 dark:bg-white/[0.06]">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                      Room code
                    </span>
                    <span className="truncate font-mono text-lg tracking-[0.16em] text-zinc-900 dark:text-zinc-50">
                      {roomCode}
                    </span>
                  </div>
                  <button
                    onClick={() => void copy(roomCode, 'Code')}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-zinc-600 transition hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>

                <button
                  onClick={() => void copy(shareUrl, 'Link')}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full bg-cobalt px-4 py-3 text-sm font-medium text-white transition hover:opacity-90"
                >
                  <Link2 className="h-4 w-4" /> Copy link
                </button>

                <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  Scan on the other device, or send the link.
                </p>
              </div>
            </div>,
            document.body,
          )}

        <FollowGate open={followGateOpen} onFollow={onFollowConfirmed} />

        <DebugPanel />
      </div>
    </>
  );
}
