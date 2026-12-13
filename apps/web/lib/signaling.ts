import {
  PROTOCOL_VERSION,
  ServerMessageSchema,
  normalizeRoomCode,
  type CreateRoomResponse,
  type IceServer,
  type PeerInfo,
  type SignalData,
} from '@airdelivery/protocol';
import { logger } from './debug';

const log = logger('signaling');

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
  'fast-connect-request': { fromSessionId: string; fromName: string; fromCode: string };
  'fast-connect-decline': { fromSessionId?: string; fromName: string };
  'room-closed': string;
  error: { code: string; message: string };
};

type Listener<K extends keyof Events> = (payload: Events[K]) => void;

const SESSION_KEY = 'airdelivery.session';
// Scoped to the tab so two tabs/browser sessions don't both show as the same
// person. The name is cosmetic; the session ID still handles reconnect.
const NAME_KEY = 'airdelivery.name.v3';

const CHARACTER_NAMES = [
  // Anime
  'Naruto Uzumaki',
  'Sasuke Uchiha',
  'Sakura Haruno',
  'Kakashi Hatake',
  'Itachi Uchiha',
  'Goku',
  'Vegeta',
  'Gohan',
  'Piccolo',
  'Bulma',
  'Monkey D. Luffy',
  'Roronoa Zoro',
  'Nami',
  'Sanji',
  'Tony Tony Chopper',
  'Nico Robin',
  'Ichigo Kurosaki',
  'Rukia Kuchiki',
  'Light Yagami',
  'L',
  'Ryuk',
  'Edward Elric',
  'Alphonse Elric',
  'Levi Ackerman',
  'Eren Yeager',
  'Mikasa Ackerman',
  'Tanjiro Kamado',
  'Nezuko Kamado',
  'Zenitsu Agatsuma',
  'Inosuke Hashibira',
  'Satoru Gojo',
  'Yuji Itadori',
  'Megumi Fushiguro',
  'Nobara Kugisaki',
  'Izuku Midoriya',
  'Katsuki Bakugo',
  'Shoto Todoroki',
  'All Might',
  'Saitama',
  'Genos',
  'Spike Spiegel',
  'Gintoki Sakata',
  'Kagura',
  'Kirito',
  'Asuna Yuuki',
  'Rem',
  'Ram',
  'Subaru Natsuki',
  'Emilia',
  'Usagi Tsukino',
  'Ash Ketchum',
  'Pikachu',
  'Yugi Muto',
  'Seto Kaiba',
  'Kenshin Himura',
  'Vash the Stampede',
  'Alucard',
  'Guts',
  'Lelouch Lamperouge',
  'C.C.',
  'Amuro Ray',
  'Char Aznable',
  'Shinji Ikari',
  'Rei Ayanami',
  'Asuka Langley',
  // Marvel
  'Iron Man',
  'Captain America',
  'Thor',
  'Hulk',
  'Black Widow',
  'Hawkeye',
  'Spider-Man',
  'Miles Morales',
  'Black Panther',
  'Doctor Strange',
  'Scarlet Witch',
  'Vision',
  'Ant-Man',
  'Wasp',
  'Captain Marvel',
  'Star-Lord',
  'Gamora',
  'Drax',
  'Rocket Raccoon',
  'Groot',
  'Mantis',
  'Nebula',
  'Loki',
  'Falcon',
  'Winter Soldier',
  'War Machine',
  'Daredevil',
  'Jessica Jones',
  'Luke Cage',
  'Iron Fist',
  'Wolverine',
  'Professor X',
  'Magneto',
  'Jean Grey',
  'Cyclops',
  'Storm',
  'Beast',
  'Rogue',
  'Gambit',
  'Deadpool',
  'Cable',
  'Thanos',
  'Ultron',
  'Venom',
  'Green Goblin',
  'Doctor Octopus',
  'Mystique',
  'Sabretooth',
  'Silver Surfer',
  'Blade',
  'Ghost Rider',
  'Punisher',
  'Moon Knight',
  'She-Hulk',
  'Ms. Marvel',
  'Kate Bishop',
  'Shang-Chi',
  // DC
  'Batman',
  'Superman',
  'Wonder Woman',
  'The Flash',
  'Green Lantern',
  'Aquaman',
  'Cyborg',
  'Martian Manhunter',
  'Green Arrow',
  'Black Canary',
  'Hawkgirl',
  'Hawkman',
  'The Atom',
  'Zatanna',
  'John Constantine',
  'Shazam',
  'Nightwing',
  'Robin',
  'Batgirl',
  'Oracle',
  'Red Hood',
  'Supergirl',
  'Superboy',
  'Power Girl',
  'Static',
  'Blue Beetle',
  'Booster Gold',
  'Harley Quinn',
  'Catwoman',
  'Poison Ivy',
  'Joker',
  'Lex Luthor',
  'Darkseid',
  'Brainiac',
  'Doomsday',
  'Deathstroke',
  'Deadshot',
  'Bane',
  'Riddler',
  'Penguin',
  'Two-Face',
  'Scarecrow',
  "Ra's al Ghul",
  'Talia al Ghul',
  'Lois Lane',
  'Jimmy Olsen',
  'Alfred Pennyworth',
  'Commissioner Gordon',
  'Vixen',
  'Black Lightning',
  'Firestorm',
  'Swamp Thing',
  'Doctor Fate',
  'Raven',
  'Starfire',
  'Beast Boy',
  'Mera',
  'Black Manta',
  'Sinestro',
  'Reverse-Flash',
  'Captain Cold',
  'Gorilla Grodd',
  'King Shark',
  'Peacemaker',
  'Amanda Waller',
];

function pick<T>(items: readonly T[]): T {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return items[values[0]! % items.length]!;
}

function randomName(): string {
  return pick(CHARACTER_NAMES);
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
  let name = sessionStorage.getItem(NAME_KEY);
  if (!name) {
    name = randomName();
    sessionStorage.setItem(NAME_KEY, name);
  }
  return name;
}

export function httpBase(): string {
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
    log.info('Signaling status', {
      status,
      room: this.roomCode,
      reconnects: this.reconnectAttempt,
    });
    this.emit('status', status);
  }

  getStatus(): SignalingStatus {
    return this.status;
  }

  async createRoom(): Promise<CreateRoomResponse> {
    log.info('Creating drop', { sessionId: this.sessionId, name: this.name });
    const response = await fetch(`${httpBase()}/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: this.sessionId, name: this.name }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      const message = data?.message || `Could not create a drop (${response.status}).`;
      log.error('Create drop failed', { status: response.status, message });
      throw new Error(message);
    }

    const room = (await response.json()) as CreateRoomResponse;
    log.info('Drop created', { code: room.code, expiresAt: room.expiresAt });
    return room;
  }

  /** Connects to a room and resolves once the server has sent `welcome`. */
  joinRoom(code: string): Promise<Welcome> {
    const next = normalizeRoomCode(code);
    // Fast connect can switch rooms; tell the old one we left so it is not
    // left holding an abandoned host slot for two hours.
    if (this.roomCode && this.roomCode !== next) {
      this.send({ t: 'leave' });
    }
    this.roomCode = next;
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
      log.info('Opening signaling socket', { room: this.roomCode, url: wsBase() });

      socket.onopen = () => {
        this.reconnectAttempt = 0;
        log.info('Signaling socket open', { room: this.roomCode });
        this.startHeartbeat();
      };

      socket.onmessage = (event) => {
        this.handleMessage(event.data);
      };

      socket.onerror = () => {
        // The close handler owns retry logic.
        log.warn('Signaling socket error', { room: this.roomCode });
      };

      socket.onclose = (event) => {
        this.stopHeartbeat();
        if (this.socket === socket) this.socket = null;

        log.info('Signaling socket closed', {
          code: event.code,
          reason: event.reason,
          wasClean: event.wasClean,
          intentional: this.intentionalClose,
        });

        if (this.intentionalClose) {
          this.setStatus('closed');
          return;
        }

        const wasConnecting = Boolean(this.connectWaiter);
        this.failPendingConnect(new Error('The drop connection closed.'));

        if (wasConnecting) {
          log.error('Could not join drop', { code: event.code, reason: event.reason });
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
      log.info('Joined drop', {
        code: welcome.code,
        isHost: welcome.hostSessionId === welcome.sessionId,
        peers: welcome.peers.map((peer) => peer.name),
        iceServers: welcome.iceServers.length,
      });
      this.lastWelcome = welcome;
      this.connectWaiter?.resolve(welcome);
      this.connectWaiter = null;
      this.emit('welcome', welcome);
      return;
    }

    if (message.t === 'peer-join') {
      log.info('Peer joined', { name: message.peer.name, sessionId: message.peer.sessionId });
      this.emit('peer-join', message.peer);
      return;
    }

    if (message.t === 'peer-leave') {
      log.info('Peer left', { sessionId: message.sessionId });
      this.emit('peer-leave', message.sessionId);
      return;
    }

    if (message.t === 'signal') {
      log.debug('Signal received', { from: message.from, kind: message.data.kind });
      this.emit('signal', { from: message.from, data: message.data });
      return;
    }

    if (message.t === 'fast-connect-request') {
      this.emit('fast-connect-request', {
        fromSessionId: message.fromSessionId,
        fromName: message.fromName,
        fromCode: message.fromCode,
      });
      return;
    }

    if (message.t === 'fast-connect-decline') {
      this.emit('fast-connect-decline', {
        fromSessionId: message.fromSessionId,
        fromName: message.fromName,
      });
      return;
    }

    if (message.t === 'room-closed') {
      log.warn('Room closed by server', { reason: message.reason });
      this.intentionalClose = true;
      this.roomCode = null;
      this.lastWelcome = null;
      this.setStatus('closed');
      this.emit('room-closed', message.reason);
      this.closeSocket();
      return;
    }

    if (message.t === 'error') {
      log.error('Signaling error', { code: message.code, message: message.message });
      this.emit('error', { code: message.code, message: message.message });
    }
  }

  sendSignal(to: string, data: SignalData): void {
    this.send({ t: 'signal', to, data });
  }

  async requestFastConnect(to: { code: string; sessionId: string; name: string }): Promise<void> {
    if (!this.roomCode) throw new Error('Start a drop before connecting.');

    const response = await fetch(`${httpBase()}/fast-connect/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fromSessionId: this.sessionId,
        fromName: this.name,
        fromCode: this.roomCode,
        toSessionId: to.sessionId,
        toCode: to.code,
      }),
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(data?.message || `${to.name} is not available right now.`);
    }
  }

  async declineFastConnect(from: { code: string; sessionId: string }): Promise<void> {
    await fetch(`${httpBase()}/fast-connect/decline`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fromSessionId: this.sessionId,
        fromName: this.name,
        toSessionId: from.sessionId,
        toCode: from.code,
      }),
      keepalive: true,
    }).catch(() => undefined);
  }

  private send(message: unknown): void {
    if (this.socket?.readyState !== WebSocket.OPEN) {
      log.debug('Signaling send skipped: socket not open', { type: (message as { t?: string }).t });
      return;
    }
    try {
      this.socket.send(JSON.stringify(message));
    } catch (error) {
      // ignore; close handler will reconnect
      log.warn('Signaling send failed', error);
    }
  }

  leave(): void {
    log.info('Leaving drop', { room: this.roomCode });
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
      log.error('Signaling reconnect limit reached');
      this.setStatus('error');
      this.emit('error', {
        code: 'RECONNECT_FAILED',
        message: 'Could not reconnect to the drop. Check your network and try again.',
      });
      return;
    }
    this.clearReconnect();
    this.reconnectAttempt += 1;
    log.warn('Scheduling signaling reconnect', { attempt: this.reconnectAttempt });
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
