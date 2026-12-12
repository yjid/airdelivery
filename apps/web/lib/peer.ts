import type { IceServer, SignalData } from '@airdelivery/protocol';

export type PeerStatus =
  | 'idle'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'failed'
  | 'disconnected';

export type ConnectionInfo = {
  path: 'direct' | 'relay' | 'unknown';
  protocol?: string;
  localCandidate?: string;
  remoteCandidate?: string;
  rttMs?: number;
};

type Events = {
  status: PeerStatus;
  channels: { file: RTCDataChannel | null; control: RTCDataChannel | null };
  connection: ConnectionInfo;
  error: string;
};

export type PeerSessionOptions = {
  iceServers: IceServer[];
  polite: boolean;
  remoteSessionId: string;
  sendSignal: (to: string, data: SignalData) => void;
  emit: <K extends keyof Events>(event: K, payload: Events[K]) => void;
};

export class PeerSession {
  private pc: RTCPeerConnection | null = null;
  private fileChannel: RTCDataChannel | null = null;
  private controlChannel: RTCDataChannel | null = null;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private makingOffer = false;
  private ignoreOffer = false;
  private restartAttempts = 0;
  private disconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private closed = false;
  private started = false;

  constructor(private options: PeerSessionOptions) {}

  get channels() {
    return { file: this.fileChannel, control: this.controlChannel };
  }

  get connectionState(): RTCPeerConnectionState | 'closed' {
    return this.pc?.connectionState ?? 'closed';
  }

  start(initiator: boolean): void {
    if (this.started) return;
    this.started = true;

    const pc = new RTCPeerConnection({
      iceServers: this.options.iceServers,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
      iceCandidatePoolSize: 2,
    });
    this.pc = pc;

    this.options.emit('status', initiator ? 'connecting' : 'waiting');

    pc.onicecandidate = (event) => {
      if (!event.candidate || this.closed) return;
      this.options.sendSignal(this.options.remoteSessionId, {
        kind: 'candidate',
        candidate: {
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid,
          sdpMLineIndex: event.candidate.sdpMLineIndex,
          usernameFragment: event.candidate.usernameFragment,
        },
      });
    };

    pc.onnegotiationneeded = () => {
      void this.negotiate();
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      if (this.closed) return;

      if (state === 'connected') {
        this.restartAttempts = 0;
        this.clearDisconnectTimer();
        // The PC can connect before the SCTP data channels open; the channel
        // open handler is the real "ready" signal.
        this.options.emit(
          'status',
          this.fileChannel?.readyState === 'open' ? 'connected' : 'connecting',
        );
        void this.updateConnectionInfo();
        this.startStatsPolling();
        return;
      }

      if (state === 'disconnected') {
        this.options.emit('status', 'reconnecting');
        this.clearDisconnectTimer();
        this.disconnectTimer = setTimeout(() => {
          if (pc.connectionState === 'disconnected') this.restartIce();
        }, 3000);
        return;
      }

      if (state === 'failed') {
        this.options.emit('status', 'reconnecting');
        this.restartIce();
        return;
      }

      if (state === 'closed') {
        this.stopStatsPolling();
        if (!this.closed) this.options.emit('status', 'disconnected');
      }
    };

    pc.ondatachannel = (event) => {
      this.attachChannel(event.channel);
    };

    if (initiator) {
      // Control rides its own ordered channel so JSON never queues behind
      // 1 GB of file chunks. Both are created before the first offer.
      this.attachChannel(pc.createDataChannel('control', { ordered: true }));
      this.attachChannel(pc.createDataChannel('fileTransfer', { ordered: true }));
    }
  }

  private attachChannel(channel: RTCDataChannel): void {
    if (channel.label === 'control') {
      this.controlChannel = channel;
    } else {
      this.fileChannel = channel;
    }

    channel.binaryType = 'arraybuffer';
    channel.bufferedAmountLowThreshold = 1 * 1024 * 1024;

    // Hold early messages until the transfer hook attaches its listener. This
    // closes the tiny race between a channel opening and React committing.
    (channel as RTCDataChannel & { __airdeliveryBuffer?: MessageEvent[] }).__airdeliveryBuffer = [];
    channel.onmessage = (event) => {
      (
        channel as RTCDataChannel & { __airdeliveryBuffer?: MessageEvent[] }
      ).__airdeliveryBuffer?.push(event);
    };

    channel.onopen = () => {
      if (this.closed) return;
      (
        channel as RTCDataChannel & { __airdeliveryMaxMessageSize?: number }
      ).__airdeliveryMaxMessageSize = this.pc?.sctp?.maxMessageSize || 0;
      this.options.emit('channels', this.channels);
      if (channel.label === 'fileTransfer') {
        this.options.emit('status', 'connected');
      }
    };
    channel.onclose = () => {
      this.options.emit('channels', this.channels);
    };
    channel.onerror = (event) => {
      const message = (event as RTCErrorEvent).error?.message || 'Data channel error';
      this.options.emit('error', message);
    };

    this.options.emit('channels', this.channels);
  }

  private async negotiate(): Promise<void> {
    const pc = this.pc;
    if (!pc || this.closed || this.makingOffer || pc.signalingState !== 'stable') return;

    this.makingOffer = true;
    try {
      const offer = await pc.createOffer();
      if (pc.signalingState !== 'stable') return;
      await pc.setLocalDescription(offer);
      if (pc.localDescription) {
        this.options.sendSignal(this.options.remoteSessionId, {
          kind: 'description',
          description: {
            type: pc.localDescription.type,
            sdp: pc.localDescription.sdp,
          },
        });
      }
    } catch (error) {
      this.options.emit('error', error instanceof Error ? error.message : 'Could not create offer');
    } finally {
      this.makingOffer = false;
    }
  }

  async handleSignal(data: SignalData): Promise<void> {
    const pc = this.pc;
    if (this.closed) return;

    if (!pc) {
      if (data.kind === 'candidate') this.pendingCandidates.push(data.candidate);
      return;
    }

    if (data.kind === 'candidate') {
      if (!pc.remoteDescription) {
        this.pendingCandidates.push(data.candidate);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch (error) {
        if (!this.ignoreOffer) {
          this.options.emit(
            'error',
            error instanceof Error ? error.message : 'Could not add ICE candidate',
          );
        }
      }
      return;
    }

    const description = data.description as RTCSessionDescriptionInit;
    if (!description.sdp) return;

    const offerCollision =
      description.type === 'offer' && (this.makingOffer || pc.signalingState !== 'stable');

    this.ignoreOffer = !this.options.polite && offerCollision;
    if (this.ignoreOffer) return;

    try {
      if (offerCollision && this.options.polite) {
        await pc.setLocalDescription({ type: 'rollback' } as RTCLocalSessionDescriptionInit);
      }

      await pc.setRemoteDescription(description);

      if (description.type === 'offer') {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (pc.localDescription) {
          this.options.sendSignal(this.options.remoteSessionId, {
            kind: 'description',
            description: {
              type: pc.localDescription.type,
              sdp: pc.localDescription.sdp,
            },
          });
        }
      }

      await this.flushCandidates();
      void this.updateConnectionInfo();
    } catch (error) {
      this.options.emit(
        'error',
        error instanceof Error ? error.message : 'Could not apply remote description',
      );
    }
  }

  private async flushCandidates(): Promise<void> {
    const pc = this.pc;
    if (!pc?.remoteDescription) return;
    const candidates = this.pendingCandidates;
    this.pendingCandidates = [];
    for (const candidate of candidates) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // A candidate that arrived for a rolled-back offer is safe to ignore.
      }
    }
  }

  private restartIce(): void {
    if (!this.pc || this.closed) return;
    this.restartAttempts += 1;
    if (this.restartAttempts > 3) {
      this.options.emit('status', 'failed');
      this.options.emit('error', 'Could not restore the connection. Try sharing the drop again.');
      return;
    }
    try {
      this.pc.restartIce();
    } catch (error) {
      this.options.emit('error', error instanceof Error ? error.message : 'ICE restart failed');
    }
  }

  private startStatsPolling(): void {
    this.stopStatsPolling();
    this.statsTimer = setInterval(() => void this.updateConnectionInfo(), 3000);
  }

  private stopStatsPolling(): void {
    if (this.statsTimer) clearInterval(this.statsTimer);
    this.statsTimer = null;
  }

  private clearDisconnectTimer(): void {
    if (this.disconnectTimer) clearTimeout(this.disconnectTimer);
    this.disconnectTimer = null;
  }

  async updateConnectionInfo(): Promise<void> {
    const pc = this.pc;
    if (!pc) return;

    try {
      const report = await pc.getStats();
      let selectedPair: RTCIceCandidatePairStats | null = null;
      const candidates = new Map<string, Record<string, unknown>>();

      report.forEach((stat) => {
        if (stat.type === 'local-candidate' || stat.type === 'remote-candidate') {
          candidates.set(stat.id, stat as unknown as Record<string, unknown>);
        }
      });

      report.forEach((stat) => {
        if (stat.type !== 'candidate-pair') return;
        const pair = stat as RTCIceCandidatePairStats;
        if (pair.state === 'succeeded' && (pair.nominated || (pair.bytesSent ?? 0) > 0)) {
          selectedPair = pair;
        }
      });

      if (!selectedPair) return;

      const pair = selectedPair as RTCIceCandidatePairStats;
      const local = candidates.get(pair.localCandidateId) as { candidateType?: string } | undefined;
      const remote = candidates.get(pair.remoteCandidateId) as
        | { candidateType?: string }
        | undefined;
      const relayed = local?.candidateType === 'relay' || remote?.candidateType === 'relay';

      this.options.emit('connection', {
        path: relayed
          ? 'relay'
          : local?.candidateType || remote?.candidateType
            ? 'direct'
            : 'unknown',
        protocol: (pair as RTCIceCandidatePairStats & { protocol?: string }).protocol,
        localCandidate: local?.candidateType,
        remoteCandidate: remote?.candidateType,
        rttMs:
          pair.currentRoundTripTime != null
            ? Math.round(pair.currentRoundTripTime * 1000)
            : undefined,
      });
    } catch {
      // getStats is best-effort diagnostics.
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.clearDisconnectTimer();
    this.stopStatsPolling();

    for (const channel of [this.fileChannel, this.controlChannel]) {
      if (!channel) continue;
      channel.onopen = null;
      channel.onclose = null;
      channel.onerror = null;
      channel.onmessage = null;
      try {
        channel.close();
      } catch {
        // ignore
      }
    }

    this.fileChannel = null;
    this.controlChannel = null;
    this.pendingCandidates = [];

    if (this.pc) {
      this.pc.onicecandidate = null;
      this.pc.onnegotiationneeded = null;
      this.pc.onconnectionstatechange = null;
      this.pc.ondatachannel = null;
      try {
        this.pc.close();
      } catch {
        // ignore
      }
      this.pc = null;
    }
  }
}
