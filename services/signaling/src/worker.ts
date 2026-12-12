import {
  ClientMessageSchema,
  CreateRoomRequestSchema,
  DisplayNameSchema,
  PROTOCOL_VERSION,
  SessionIdSchema,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  type IceServer,
  type PeerInfo,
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
  ALLOWED_ORIGINS?: string;
}

type Attachment = { sessionId: string; name: string; connectionId: string };

type InitBody = {
  code: string;
  hostSessionId: string;
  name: string;
  ttlMs: number;
};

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

    if (url.pathname === '/rooms' && request.method === 'POST') {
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
