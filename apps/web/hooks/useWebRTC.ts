'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { IceServer, PeerInfo, SignalData } from '@airdelivery/protocol';
import { useSignaling } from '@/context/SignalingContext';
import { PeerSession, type ConnectionInfo, type PeerStatus } from '@/lib/peer';

export type RoomStatus = PeerStatus | 'idle' | 'waiting' | 'closed';

type Channels = { file: RTCDataChannel | null; control: RTCDataChannel | null };

export function useWebRTC() {
  const { client, sessionId } = useSignaling();

  const [roomCode, setRoomCode] = useState('');
  const [hostSessionId, setHostSessionId] = useState('');
  const [members, setMembers] = useState<PeerInfo[]>([]);
  const [status, setStatus] = useState<RoomStatus>('idle');
  const [connection, setConnection] = useState<ConnectionInfo>({ path: 'unknown' });
  const [channels, setChannels] = useState<Channels>({ file: null, control: null });
  const [error, setError] = useState<string | null>(null);

  const peerRef = useRef<PeerSession | null>(null);
  const peersRef = useRef<PeerInfo[]>([]);
  const hostRef = useRef('');
  const roomRef = useRef('');
  const iceRef = useRef<IceServer[]>([]);
  const pendingSignals = useRef<SignalData[]>([]);

  const closePeer = useCallback(() => {
    peerRef.current?.close();
    peerRef.current = null;
    pendingSignals.current = [];
    setChannels({ file: null, control: null });
  }, []);

  const startPeerIfReady = useCallback(() => {
    if (peerRef.current) {
      const state = peerRef.current.connectionState;
      if (state !== 'failed' && state !== 'closed') return;
      closePeer();
    }
    const remote = peersRef.current.find(
      (peer) => peer.sessionId !== sessionId && peer.connected !== false,
    );
    if (!remote || !roomRef.current) return;

    const isHost = sessionId === hostRef.current;
    const peer = new PeerSession({
      iceServers: iceRef.current,
      polite: !isHost,
      remoteSessionId: remote.sessionId,
      sendSignal: (to, data) => client.sendSignal(to, data),
      emit: (event, payload) => {
        if (event === 'status') {
          setStatus(payload as RoomStatus);
        } else if (event === 'channels') {
          setChannels(payload as Channels);
        } else if (event === 'connection') {
          setConnection(payload as ConnectionInfo);
        } else if (event === 'error') {
          setError(payload as string);
        }
      },
    });

    peerRef.current = peer;
    peer.start(isHost);

    const queued = pendingSignals.current;
    pendingSignals.current = [];
    for (const signal of queued) void peer.handleSignal(signal);
  }, [client, sessionId, closePeer]);

  useEffect(() => {
    const offWelcome = client.on('welcome', (welcome) => {
      roomRef.current = welcome.code;
      hostRef.current = welcome.hostSessionId;
      iceRef.current = welcome.iceServers;
      peersRef.current = welcome.peers;
      setRoomCode(welcome.code);
      setHostSessionId(welcome.hostSessionId);
      setMembers(welcome.peers);
      setError(null);
      setStatus(
        welcome.peers.some((peer) => peer.connected !== false && peer.sessionId !== sessionId)
          ? 'connecting'
          : 'waiting',
      );
      startPeerIfReady();
    });

    const offJoin = client.on('peer-join', (peer) => {
      const next = peersRef.current.filter((item) => item.sessionId !== peer.sessionId);
      next.push({ ...peer, connected: true });
      peersRef.current = next;
      setMembers(next);
      startPeerIfReady();
    });

    const offLeave = client.on('peer-leave', (leftSessionId) => {
      const next = peersRef.current.map((peer) =>
        peer.sessionId === leftSessionId ? { ...peer, connected: false } : peer,
      );
      peersRef.current = next;
      setMembers(next);

      if (leftSessionId !== sessionId) {
        closePeer();
        setConnection({ path: 'unknown' });
        setStatus('waiting');
      }
    });

    const offSignal = client.on('signal', ({ from, data }) => {
      if (!peerRef.current) {
        pendingSignals.current.push(data);
        startPeerIfReady();
        return;
      }
      void peerRef.current.handleSignal(data);
    });

    const offClosed = client.on('room-closed', (reason) => {
      closePeer();
      peersRef.current = [];
      hostRef.current = '';
      roomRef.current = '';
      setMembers([]);
      setRoomCode('');
      setHostSessionId('');
      setConnection({ path: 'unknown' });
      setStatus('closed');
      setError(reason);
    });

    const offError = client.on('error', ({ message }) => setError(message));

    return () => {
      offWelcome();
      offJoin();
      offLeave();
      offSignal();
      offClosed();
      offError();
    };
  }, [client, sessionId, startPeerIfReady, closePeer]);

  useEffect(() => {
    return () => {
      peerRef.current?.close();
      peerRef.current = null;
    };
  }, []);

  const createRoom = useCallback(async (): Promise<string> => {
    setError(null);
    closePeer();
    const room = await client.createRoom();
    await client.joinRoom(room.code);
    return room.code;
  }, [client, closePeer]);

  const joinRoom = useCallback(
    async (code: string): Promise<void> => {
      setError(null);
      closePeer();
      await client.joinRoom(code);
    },
    [client, closePeer],
  );

  const leaveRoom = useCallback(() => {
    client.leave();
    closePeer();
    peersRef.current = [];
    hostRef.current = '';
    roomRef.current = '';
    setMembers([]);
    setRoomCode('');
    setHostSessionId('');
    setConnection({ path: 'unknown' });
    setStatus('idle');
    setError(null);
  }, [client, closePeer]);

  return {
    roomCode,
    hostSessionId,
    members,
    status,
    connection,
    error,
    dataChannel: channels.file,
    controlChannel: channels.control,
    createRoom,
    joinRoom,
    leaveRoom,
    sessionId,
  };
}
