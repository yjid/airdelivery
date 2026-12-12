import {
  PROTOCOL_VERSION,
  ServerMessageSchema,
  normalizeRoomCode,
  type CreateRoomResponse,
  type IceServer,
  type PeerInfo,
  type SignalData,
} from '@airdelivery/protocol';

export type SignalingStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'closed'
  | 'error';

export type Welcome = {
  sessionId: string;
  code: string;
  hostSessionId: string;
  peers: PeerInfo[];
  iceServers: IceServer[];
  expiresAt: number;
};

type Events = {
  status: SignalingStatus;
  welcome: Welcome;
  'peer-join': PeerInfo;
  'peer-leave': string;
  signal: { from: string; data: SignalData };
  'room-closed': string;
  error: { code: string; message: string };
};

type Listener<K extends keyof Events> = (payload: Events[K]) => void;

const SESSION_KEY = 'airdelivery.session';
const NAME_KEY = 'airdelivery.name';

const ADJECTIVES = [
  'Swift',
  'Quiet',
  'Solar',
  'Lunar',
  'Amber',
  'Cobalt',
  'Jade',
  'Nova',
  'Pixel',
  'Echo',
];

const NOUNS = ['Falcon', 'Otter', 'Comet', 'Koala', 'Panda', 'Raven', 'Tiger', 'Whale'];

function randomName(): string {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)] ?? 'Swift';
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)] ?? 'Falcon';
  return `${adjective} ${noun}`;
}

export function getSessionId(): string {
  if (typeof window === 'undefined') return 'server';
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function getDisplayName(): string {
  if (typeof window === 'undefined') return 'Guest';
  let name = localStorage.getItem(NAME_KEY);
  if (!name) {
    name = randomName();
    localStorage.setItem(NAME_KEY, name);
  }
  return name;
}

function httpBase(): string {
  const raw = process.env.NEXT_PUBLIC_SIGNAL_URL || 'http://localhost:8787';
  return raw.replace(/\/$/, '').replace(/^ws/, 'http');
}

function wsBase(): string {
  const raw = process.env.NEXT_PUBLIC_SIGNAL_URL || 'http://localhost:8787';
  return raw.replace(/\/$/, '').replace(/^http/, 'ws');
}

export class SignalingClient {
  private socket: WebSocket | null = null;
  private roomCode: string | null = null;
  private status: SignalingStatus = 'idle';
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private intentionalClose = false;
  private listeners = new Map<keyof Events, Set<(payload: never) => void>>();
  private lastWelcome: Welcome | null = null;
  private connectWaiter: {
    resolve: (welcome: Welcome) => void;
    reject: (error: Error) => void;
  } | null = null;

  readonly sessionId = getSessionId();
  readonly name = getDisplayName();

  on<K extends keyof Events>(event: K, listener: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as (payload: never) => void);
    return () => set?.delete(listener as (payload: never) => void);
  }

  private emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    this.listeners.get(event)?.forEach((listener) => {
      try {
        listener(payload as never);
      } catch (error) {
        console.error(`[signaling] ${event} listener failed`, error);
      }
    });
  }

  private setStatus(status: SignalingStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.emit('status', status);
  }

  getStatus(): SignalingStatus {
    return this.status;
  }

  async createRoom(): Promise<CreateRoomResponse> {
    const response = await fetch(`${httpBase()}/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: this.sessionId, name: this.name }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(data?.message || `Could not create a drop (${response.status}).`);
    }

    return (await response.json()) as CreateRoomResponse;
  }

  /** Connects to a room and resolves once the server has sent `welcome`. */
  joinRoom(code: string): Promise<Welcome> {
    this.roomCode = normalizeRoomCode(code);
    this.intentionalClose = false;
    return this.connect();
  }

  private connect(): Promise<Welcome> {
    if (typeof window === 'undefined') {
      return Promise.reject(new Error('Signaling is browser-only'));
    }
    if (
      this.socket?.readyState === WebSocket.OPEN &&
      this.status === 'connected' &&
      this.lastWelcome?.code === this.roomCode
    ) {
      return Promise.resolve(this.lastWelcome);
    }
    if (!this.roomCode) return Promise.reject(new Error('No room selected'));

    this.closeSocket();

    return new Promise<Welcome>((resolve, reject) => {
      this.connectWaiter = { resolve, reject };
      this.setStatus(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

      const params = new URLSearchParams({
        code: this.roomCode!,
        sessionId: this.sessionId,
        name: this.name,
      });
      const socket = new WebSocket(`${wsBase()}/ws?${params.toString()}`);
      this.socket = socket;

      socket.onopen = () => {
        this.reconnectAttempt = 0;
        this.startHeartbeat();
      };

      socket.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      socket.onerror = () => {
        // The close handler owns retry logic.
      };

      socket.onclose = () => {
        this.stopHeartbeat();
        if (this.socket === socket) this.socket = null;

        if (this.intentionalClose) {
          this.setStatus('closed');
          return;
        }

        const wasConnecting = Boolean(this.connectWaiter);
        this.failPendingConnect(new Error('The drop connection closed.'));

        if (wasConnecting) {
          this.setStatus('error');
          this.emit('error', {
            code: 'JOIN_FAILED',
            message: 'Could not join this drop. It may be full, expired, or offline.',
          });
          return;
        }

        this.scheduleReconnect();
      };
    });
  }

  private handleMessage(raw: unknown): void {
    if (typeof raw !== 'string' || raw.length > 64 * 1024) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }

    const result = ServerMessageSchema.safeParse(parsed);
    if (!result.success) return;
    const message = result.data;

    if (message.t === 'welcome') {
      this.setStatus('connected');
      const welcome: Welcome = {
        sessionId: message.sessionId,
        code: message.code,
        hostSessionId: message.hostSessionId,
        peers: message.peers,
        iceServers: message.iceServers,
        expiresAt: message.expiresAt,
      };
      this.lastWelcome = welcome;
      this.connectWaiter?.resolve(welcome);
      this.connectWaiter = null;
      this.emit('welcome', welcome);
      return;
    }

    if (message.t === 'peer-join') {
      this.emit('peer-join', message.peer);
      return;
    }

    if (message.t === 'peer-leave') {
      this.emit('peer-leave', message.sessionId);
      return;
    }

    if (message.t === 'signal') {
      this.emit('signal', { from: message.from, data: message.data });
      return;
    }

    if (message.t === 'room-closed') {
      this.intentionalClose = true;
      this.roomCode = null;
      this.lastWelcome = null;
      this.setStatus('closed');
      this.emit('room-closed', message.reason);
      this.closeSocket();
      return;
    }

    if (message.t === 'error') {
      this.emit('error', { code: message.code, message: message.message });
    }
  }

  sendSignal(to: string, data: SignalData): void {
    this.send({ t: 'signal', to, data });
  }

  private send(message: unknown): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    try {
      this.socket.send(JSON.stringify(message));
    } catch {
      // ignore; close handler will reconnect
    }
  }

  leave(): void {
    this.intentionalClose = true;
    this.roomCode = null;
    this.lastWelcome = null;
    this.clearReconnect();
    this.stopHeartbeat();
    this.send({ t: 'leave' });
    this.closeSocket();
    this.setStatus('closed');
  }

  private closeSocket(): void {
    const socket = this.socket;
    this.socket = null;
    if (!socket) return;
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    try {
      socket.close();
    } catch {
      // ignore
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeat = setInterval(() => {
      this.send({ t: 'ping', ts: Date.now() });
    }, 25_000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private failPendingConnect(error: Error): void {
    this.connectWaiter?.reject(error);
    this.connectWaiter = null;
  }

  private scheduleReconnect(): void {
    if (this.intentionalClose || !this.roomCode) return;
    if (this.reconnectAttempt >= 8) {
      this.setStatus('error');
      this.emit('error', {
        code: 'RECONNECT_FAILED',
        message: 'Could not reconnect to the drop. Check your network and try again.',
      });
      return;
    }
    this.clearReconnect();
    this.reconnectAttempt += 1;
    this.setStatus('reconnecting');
    const delay = Math.min(10_000, 500 * 2 ** Math.min(this.reconnectAttempt - 1, 5));
    this.reconnectTimer = setTimeout(() => {
      if (this.intentionalClose || !this.roomCode) return;
      this.connect().catch(() => {
        // connect() schedules the next attempt via onclose
      });
    }, delay);
  }
}
