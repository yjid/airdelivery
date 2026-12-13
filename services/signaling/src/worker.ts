import {
  ClientMessageSchema,
  CreateRoomRequestSchema,
  DisplayNameSchema,
  FastConnectDeclineSchema,
  FastConnectRequestSchema,
  NearbyLeaveSchema,
  NearbyRequestSchema,
  PresenceSyncSchema,
  PROTOCOL_VERSION,
  SessionIdSchema,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  type IceServer,
  type NearbyPeer,
  type PresencePeer,
  type PeerInfo,
  type ServerMessage,
} from '@airdelivery/protocol';
import { corsHeaders, json, parseOrigins, preflight, readJson } from './http';
import {
  createRoomState,
  deserializeRoom,
  isExpired,
  joinRoom,
  markDisconnected,
  publicPeers,
  removePeer,
  serializeRoom,
  type RoomState,
} from './room-core';
import { getIceServers, type TurnEnv } from './turn';

export interface Env extends TurnEnv {
  ROOMS: DurableObjectNamespace;
  NEARBY: DurableObjectNamespace;
  DEVICE_PRESENCE: DurableObjectNamespace;
  ALLOWED_ORIGINS?: string;
  NEARBY_SALT?: string;
}

type Attachment = { sessionId: string; name: string; connectionId: string };

type InitBody = {
  code: string;
  hostSessionId: string;
  name: string;
  ttlMs: number;
};

type NearbyEntry = {
  sessionId: string;
  name: string;
  code: string;
  expiresAt: number;
};

/**
 * A durable, short-lived presence list scoped to one network. The raw IP is
 * never stored: the worker hashes it with an optional salt before choosing the
 * Durable Object.
 */
function requestIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return request.headers.get('cf-connecting-ip') || forwarded || 'unknown';
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

/** Best-effort per-isolate limiter. Enough to make 4-character codes impractical to guess. */
function allowRequest(bucket: string, ip: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const id = `${bucket}:${ip}`;
  const current = rateBuckets.get(id);

  if (!current || current.resetAt <= now) {
    rateBuckets.set(id, { count: 1, resetAt: now + windowMs });
    if (rateBuckets.size > 5000) {
      for (const [key, value] of rateBuckets) {
        if (value.resetAt <= now) rateBuckets.delete(key);
      }
    }
    return true;
  }

  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

async function networkKey(request: Request, env: Env): Promise<string> {
  const ip = requestIp(request);
  const salt = env.NEARBY_SALT || 'airdelivery-nearby';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function notifyRoom(
  env: Env,
  code: string,
  toSessionId: string,
  message: ServerMessage,
): Promise<Response> {
  const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
  return stub.fetch(
    new Request('https://room.internal/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toSessionId, message }),
    }),
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const allowed = parseOrigins(env.ALLOWED_ORIGINS);
    const cors = corsHeaders(request.headers.get('origin'), allowed);

    if (request.method === 'OPTIONS') return preflight(cors);

    if (url.pathname === '/health') {
      return json({ ok: true, service: 'airdelivery-signaling' }, 200, cors);
    }

    if (url.pathname === '/turn' && request.method === 'GET') {
      return json({ iceServers: await getIceServers(env), ttl: 3600 }, 200, cors);
    }

    if (url.pathname === '/nearby' && request.method === 'POST') {
      try {
        const body = NearbyRequestSchema.parse(await readJson(request));
        const key = await networkKey(request, env);
        const stub = env.NEARBY.get(env.NEARBY.idFromName(key));
        const response = await stub.fetch(
          new Request('https://nearby.internal/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
        );
        return json(await response.json(), response.status, cors);
      } catch (error) {
        return json(
          {
            error: 'BAD_REQUEST',
            message: error instanceof Error ? error.message : 'Invalid body',
          },
          400,
          cors,
        );
      }
    }

    if (url.pathname === '/nearby/leave' && request.method === 'POST') {
      try {
        const body = NearbyLeaveSchema.parse(await readJson(request));
        const key = await networkKey(request, env);
        const stub = env.NEARBY.get(env.NEARBY.idFromName(key));
        const response = await stub.fetch(
          new Request('https://nearby.internal/leave', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
        );
        return json(await response.json(), response.status, cors);
      } catch (error) {
        return json(
          {
            error: 'BAD_REQUEST',
            message: error instanceof Error ? error.message : 'Invalid body',
          },
          400,
          cors,
        );
      }
    }

    if (url.pathname === '/presence/sync' && request.method === 'POST') {
      if (!allowRequest('presence', requestIp(request), 60)) {
        return json(
          { error: 'RATE_LIMITED', message: 'Too many status checks. Try again shortly.' },
          429,
          cors,
        );
      }
      try {
        const body = PresenceSyncSchema.parse(await readJson(request));
        const stub = env.DEVICE_PRESENCE.get(env.DEVICE_PRESENCE.idFromName('global'));
        const response = await stub.fetch(
          new Request('https://presence.internal/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
        );
        return json(await response.json(), response.status, cors);
      } catch (error) {
        return json(
          {
            error: 'BAD_REQUEST',
            message: error instanceof Error ? error.message : 'Invalid body',
          },
          400,
          cors,
        );
      }
    }

    if (url.pathname === '/fast-connect/request' && request.method === 'POST') {
      if (!allowRequest('fast-connect', requestIp(request), 30)) {
        return json(
          { error: 'RATE_LIMITED', message: 'Too many requests. Try again in a minute.' },
          429,
          cors,
        );
      }
      try {
        const body = FastConnectRequestSchema.parse(await readJson(request));
        const toCode = normalizeRoomCode(body.toCode);
        const fromCode = normalizeRoomCode(body.fromCode);
        if (!isValidRoomCode(toCode) || !isValidRoomCode(fromCode)) {
          return json({ error: 'BAD_REQUEST', message: 'Invalid drop code.' }, 400, cors);
        }

        const message: ServerMessage = {
          t: 'fast-connect-request',
          v: PROTOCOL_VERSION,
          fromSessionId: body.fromSessionId,
          fromName: body.fromName,
          fromCode,
        };
        const response = await notifyRoom(env, toCode, body.toSessionId, message);
        if (response.status === 404) {
          return json(
            { error: 'OFFLINE', message: 'That device is no longer available.' },
            404,
            cors,
          );
        }
        return json(
          await response.json().catch(() => ({ ok: response.ok })),
          response.status,
          cors,
        );
      } catch (error) {
        return json(
          {
            error: 'BAD_REQUEST',
            message: error instanceof Error ? error.message : 'Invalid body',
          },
          400,
          cors,
        );
      }
    }

    if (url.pathname === '/fast-connect/decline' && request.method === 'POST') {
      if (!allowRequest('fast-connect', requestIp(request), 30)) {
        return json(
          { error: 'RATE_LIMITED', message: 'Too many requests. Try again in a minute.' },
          429,
          cors,
        );
      }
      try {
        const body = FastConnectDeclineSchema.parse(await readJson(request));
        const toCode = normalizeRoomCode(body.toCode);
        if (!isValidRoomCode(toCode)) {
          return json({ error: 'BAD_REQUEST', message: 'Invalid drop code.' }, 400, cors);
        }

        const message: ServerMessage = {
          t: 'fast-connect-decline',
          v: PROTOCOL_VERSION,
          fromSessionId: body.fromSessionId,
          fromName: body.fromName,
        };
        const response = await notifyRoom(env, toCode, body.toSessionId, message);
        return json(
          await response.json().catch(() => ({ ok: response.ok })),
          response.status,
          cors,
        );
      } catch (error) {
        return json(
          {
            error: 'BAD_REQUEST',
            message: error instanceof Error ? error.message : 'Invalid body',
          },
          400,
          cors,
        );
      }
    }

    if (url.pathname === '/rooms' && request.method === 'POST') {
      if (!allowRequest('create', requestIp(request), 60)) {
        return json(
          { error: 'RATE_LIMITED', message: 'Too many drops. Try again in a minute.' },
          429,
          cors,
        );
      }
      try {
        const body = CreateRoomRequestSchema.parse(await readJson(request));

        for (let attempt = 0; attempt < 5; attempt++) {
          const code = generateRoomCode();
          const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
          const init: InitBody = {
            code,
            hostSessionId: body.sessionId,
            name: body.name ?? 'Host',
            ttlMs: 2 * 60 * 60 * 1000,
          };

          const response = await stub.fetch(
            new Request('https://room.internal/init', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(init),
            }),
          );

          if (response.ok) {
            const data = (await response.json()) as { expiresAt: number };
            return json({ code, expiresAt: data.expiresAt }, 201, cors);
          }
        }

        return json(
          { error: 'CODE_EXHAUSTED', message: 'Could not allocate a drop code.' },
          503,
          cors,
        );
      } catch (error) {
        return json(
          {
            error: 'BAD_REQUEST',
            message: error instanceof Error ? error.message : 'Invalid body',
          },
          400,
          cors,
        );
      }
    }

    if (url.pathname === '/ws') {
      if (!allowRequest('join', requestIp(request), 60)) {
        return json(
          { error: 'RATE_LIMITED', message: 'Too many attempts. Try again in a minute.' },
          429,
          cors,
        );
      }

      const code = normalizeRoomCode(url.searchParams.get('code') ?? '');
      if (!isValidRoomCode(code)) {
        return json({ error: 'BAD_REQUEST', message: 'Invalid drop code.' }, 400, cors);
      }

      const session = SessionIdSchema.safeParse(url.searchParams.get('sessionId'));
      const name = DisplayNameSchema.safeParse(url.searchParams.get('name') ?? 'Guest');
      if (!session.success || !name.success) {
        return json({ error: 'BAD_REQUEST', message: 'Invalid session.' }, 400, cors);
      }

      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      // The Durable Object owns the WebSocket upgrade and room state.
      return stub.fetch(request);
    }

    return json({ error: 'NOT_FOUND', message: 'Not found' }, 404, cors);
  },
};

export class RoomDO implements DurableObject {
  private room: RoomState | null = null;
  private loaded = false;

  constructor(
    private ctx: DurableObjectState,
    private env: Env,
  ) {}

  private async load(): Promise<RoomState | null> {
    if (this.loaded) return this.room;
    this.room = deserializeRoom((await this.ctx.storage.get<string>('room')) ?? null);
    this.loaded = true;
    return this.room;
  }

  private async save(): Promise<void> {
    if (!this.room) return;
    await this.ctx.storage.put('room', serializeRoom(this.room));
    await this.ctx.storage.setAlarm(this.room.expiresAt);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/init' && request.method === 'POST') {
      const existing = await this.load();
      if (existing) {
        return json({ error: 'CODE_TAKEN' }, 409);
      }

      const body = (await request.json()) as InitBody;
      this.room = createRoomState({
        code: body.code,
        hostSessionId: body.hostSessionId,
        name: body.name,
        iceServers: [],
        ttlMs: body.ttlMs,
      });
      this.loaded = true;
      await this.save();
      return json({ ok: true, expiresAt: this.room.expiresAt }, 201);
    }

    if (url.pathname === '/notify' && request.method === 'POST') {
      const body = (await request.json()) as { toSessionId?: string; message?: unknown };
      if (!body.toSessionId || !body.message) {
        return json({ error: 'BAD_REQUEST' }, 400);
      }
      const socket = this.findSocket(body.toSessionId);
      if (!socket) return json({ error: 'OFFLINE' }, 404);
      try {
        socket.send(JSON.stringify(body.message));
      } catch {
        return json({ error: 'OFFLINE' }, 410);
      }
      return json({ ok: true });
    }

    if (url.pathname === '/ws') {
      const session = SessionIdSchema.safeParse(url.searchParams.get('sessionId'));
      const name = DisplayNameSchema.safeParse(url.searchParams.get('name') ?? 'Guest');
      if (!session.success || !name.success) {
        return json({ error: 'BAD_REQUEST' }, 400);
      }

      const room = await this.load();
      if (!room) return json({ error: 'ROOM_NOT_FOUND' }, 404);

      const result = joinRoom(room, session.data, name.data);
      if (!result.ok) {
        return json({ error: result.reason }, result.reason === 'ROOM_FULL' ? 409 : 410);
      }

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];

      const connectionId = crypto.randomUUID();
      const peer = room.peers[session.data];
      if (peer) peer.connectionId = connectionId;

      // A reconnect replaces the previous socket for this session.
      for (const existing of this.ctx.getWebSockets()) {
        const attachment = existing.deserializeAttachment() as Attachment | null;
        if (attachment?.sessionId === session.data) {
          try {
            existing.close(4001, 'replaced');
          } catch {
            // ignore
          }
        }
      }

      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({
        sessionId: session.data,
        name: name.data,
        connectionId,
      } satisfies Attachment);

      const iceServers = await getIceServers(this.env);
      room.iceServers = iceServers;

      server.send(
        JSON.stringify({
          t: 'welcome',
          v: PROTOCOL_VERSION,
          sessionId: session.data,
          code: room.code,
          hostSessionId: room.hostSessionId,
          peers: publicPeers(room),
          iceServers,
          expiresAt: room.expiresAt,
        }),
      );

      this.broadcast(
        {
          t: 'peer-join',
          v: PROTOCOL_VERSION,
          peer: {
            sessionId: session.data,
            name: name.data,
            connected: true,
          } satisfies PeerInfo,
        },
        session.data,
      );

      await this.save();
      return new Response(null, { status: 101, webSocket: client } as any);
    }

    return json({ error: 'NOT_FOUND' }, 404);
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (!attachment) return;

    const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
    if (text.length > 64 * 1024) {
      ws.close(1009, 'message-too-large');
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return;
    }

    const result = ClientMessageSchema.safeParse(parsed);
    if (!result.success) return;

    const room = await this.load();
    if (!room) {
      ws.close(1011, 'room-missing');
      return;
    }

    const message = result.data;
    if (message.t === 'ping') {
      ws.send(JSON.stringify({ t: 'pong', v: PROTOCOL_VERSION, ts: message.ts }));
      return;
    }

    if (message.t === 'signal') {
      const target = this.findSocket(message.to);
      target?.send(
        JSON.stringify({
          t: 'signal',
          v: PROTOCOL_VERSION,
          from: attachment.sessionId,
          data: message.data,
        }),
      );
      return;
    }

    if (message.t === 'leave') {
      if (room.hostSessionId === attachment.sessionId) {
        this.broadcast(
          {
            t: 'room-closed',
            v: PROTOCOL_VERSION,
            reason: 'The host left the drop.',
          },
          attachment.sessionId,
        );
        for (const socket of this.ctx.getWebSockets()) {
          if (socket !== ws) {
            try {
              socket.close(1000, 'room-closed');
            } catch {
              // ignore
            }
          }
        }
        await this.ctx.storage.deleteAll();
        this.room = null;
        this.loaded = true;
      } else {
        removePeer(room, attachment.sessionId);
        this.broadcast(
          {
            t: 'peer-leave',
            v: PROTOCOL_VERSION,
            sessionId: attachment.sessionId,
          },
          attachment.sessionId,
        );
        await this.save();
      }
      ws.close(1000, 'leave');
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (!attachment) return;

    const room = await this.load();
    if (!room) return;

    const peer = room.peers[attachment.sessionId];
    if (peer && peer.connectionId && peer.connectionId !== attachment.connectionId) {
      // A newer socket already took over this session; ignore the old close.
      return;
    }

    if (reason === 'leave') {
      removePeer(room, attachment.sessionId);
    } else {
      markDisconnected(room, attachment.sessionId);
    }

    this.broadcast(
      {
        t: 'peer-leave',
        v: PROTOCOL_VERSION,
        sessionId: attachment.sessionId,
      },
      attachment.sessionId,
    );

    await this.save();
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (!attachment) return;
    const room = await this.load();
    const peer = room?.peers[attachment.sessionId];
    if (room && (!peer?.connectionId || peer.connectionId === attachment.connectionId)) {
      markDisconnected(room, attachment.sessionId);
      await this.save();
    }
  }

  async alarm(): Promise<void> {
    const room = await this.load();
    if (!room) return;

    if (isExpired(room)) {
      this.broadcast({
        t: 'room-closed',
        v: PROTOCOL_VERSION,
        reason: 'This drop expired.',
      });
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.close(1000, 'room-closed');
        } catch {
          // ignore
        }
      }
      await this.ctx.storage.deleteAll();
      this.room = null;
      this.loaded = true;
      return;
    }

    await this.ctx.storage.setAlarm(room.expiresAt);
  }

  private findSocket(sessionId: string): WebSocket | null {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as Attachment | null;
      if (attachment?.sessionId === sessionId) return ws;
    }
    return null;
  }

  private broadcast(message: unknown, exceptSessionId?: string): void {
    const payload = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as Attachment | null;
      if (!attachment || attachment.sessionId === exceptSessionId) continue;
      try {
        ws.send(payload);
      } catch {
        // Socket is closing; close handler cleans up.
      }
    }
  }
}

export class NearbyDO implements DurableObject {
  private entries = new Map<string, NearbyEntry>();
  private loaded = false;

  constructor(private ctx: DurableObjectState) {}

  private async load(): Promise<void> {
    if (this.loaded) return;
    const stored = await this.ctx.storage.get<Record<string, NearbyEntry>>('entries');
    if (stored) {
      for (const [sessionId, entry] of Object.entries(stored)) {
        this.entries.set(sessionId, entry);
      }
    }
    this.loaded = true;
  }

  private async save(): Promise<void> {
    await this.ctx.storage.put('entries', Object.fromEntries(this.entries));
  }

  private prune(now = Date.now()): void {
    for (const [sessionId, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(sessionId);
    }
  }

  async fetch(request: Request): Promise<Response> {
    await this.load();
    const url = new URL(request.url);

    if (url.pathname === '/register' && request.method === 'POST') {
      const body = NearbyRequestSchema.parse(await request.json());
      const code = normalizeRoomCode(body.code);
      if (!isValidRoomCode(code)) return json({ error: 'BAD_CODE' }, 400);

      this.prune();
      if (body.visible) {
        this.entries.set(body.sessionId, {
          sessionId: body.sessionId,
          name: body.name,
          code,
          expiresAt: Date.now() + 45_000,
        });
        await this.save();
        await this.ctx.storage.setAlarm(Date.now() + 45_000);
      } else {
        this.entries.delete(body.sessionId);
        await this.save();
      }

      const peers: NearbyPeer[] = [...this.entries.values()]
        .filter((entry) => entry.sessionId !== body.sessionId)
        .map(({ sessionId, name, code }) => ({ sessionId, name, code }));
      return json({ peers });
    }

    if (url.pathname === '/leave' && request.method === 'POST') {
      const body = NearbyLeaveSchema.parse(await request.json());
      const existing = this.entries.get(body.sessionId);
      if (existing && (!body.code || normalizeRoomCode(body.code) === existing.code)) {
        this.entries.delete(body.sessionId);
        await this.save();
      }
      return json({ ok: true });
    }

    return json({ error: 'NOT_FOUND' }, 404);
  }

  async alarm(): Promise<void> {
    await this.load();
    this.prune();
    await this.save();
    if (this.entries.size > 0) {
      await this.ctx.storage.setAlarm(Date.now() + 15_000);
    }
  }
}

const DEVICE_PRESENCE_TTL_MS = 90_000;

type DevicePresenceEntry = {
  sessionId: string;
  name: string;
  code: string;
  expiresAt: number;
};

/** Global, short-lived directory for explicitly enabled recent-device presence. */
export class DevicePresenceDO implements DurableObject {
  private entries = new Map<string, DevicePresenceEntry>();
  private loaded = false;

  constructor(private ctx: DurableObjectState) {}

  private async load(): Promise<void> {
    if (this.loaded) return;
    const stored = await this.ctx.storage.get<Record<string, DevicePresenceEntry>>('entries');
    if (stored) {
      for (const [sessionId, entry] of Object.entries(stored)) {
        this.entries.set(sessionId, entry);
      }
    }
    this.loaded = true;
  }

  private async save(): Promise<void> {
    if (this.entries.size === 0) {
      await this.ctx.storage.delete('entries');
      return;
    }
    await this.ctx.storage.put('entries', Object.fromEntries(this.entries));
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + DEVICE_PRESENCE_TTL_MS);
    }
  }

  private prune(now = Date.now()): void {
    for (const [sessionId, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(sessionId);
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname !== '/sync' || request.method !== 'POST') {
      return json({ error: 'NOT_FOUND' }, 404);
    }

    await this.load();
    const body = PresenceSyncSchema.parse(await request.json());
    const now = Date.now();
    this.prune(now);

    if (body.enabled) {
      const code = normalizeRoomCode(body.code);
      if (!isValidRoomCode(code)) return json({ error: 'BAD_CODE' }, 400);
      this.entries.set(body.sessionId, {
        sessionId: body.sessionId,
        name: body.name,
        code,
        expiresAt: now + DEVICE_PRESENCE_TTL_MS,
      });
    } else {
      this.entries.delete(body.sessionId);
    }

    const seen = new Set<string>();
    const peers: PresencePeer[] = [];
    for (const sessionId of body.knownSessionIds) {
      if (sessionId === body.sessionId || seen.has(sessionId)) continue;
      seen.add(sessionId);
      const entry = this.entries.get(sessionId);
      if (entry && entry.expiresAt > now) {
        peers.push({
          sessionId: entry.sessionId,
          name: entry.name,
          code: entry.code,
        });
      }
    }

    await this.save();
    return json({ peers });
  }

  async alarm(): Promise<void> {
    await this.load();
    this.prune();
    await this.save();
  }
}
