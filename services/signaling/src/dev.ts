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
import type { ServerWebSocket } from 'bun';
import { corsHeaders, json, parseOrigins, preflight, readJson } from './http';
import {
  createRoomState,
  isExpired,
  joinRoom,
  markDisconnected,
  publicPeers,
  removePeer,
  type RoomState,
} from './room-core';
import { getIceServers } from './turn';

type SocketData = {
  code: string;
  sessionId: string;
  name: string;
  iceServers: IceServer[];
};

type RoomEntry = {
  room: RoomState;
  sockets: Map<string, ServerWebSocket<SocketData>>;
};

type NearbyEntry = {
  sessionId: string;
  name: string;
  code: string;
  expiresAt: number;
};

type DevicePresenceEntry = {
  sessionId: string;
  name: string;
  code: string;
  expiresAt: number;
};

const rooms = new Map<string, RoomEntry>();
const nearby = new Map<string, Map<string, NearbyEntry>>();
const devicePresence = new Map<string, DevicePresenceEntry>();
const DEVICE_PRESENCE_TTL_MS = 90_000;
const allowedOrigins = parseOrigins(process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000');
const port = Number(process.env.PORT ?? 8787);

function clientKey(request: Request, server: Bun.Server<SocketData>): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || server.requestIP(request)?.address || 'local';
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function allowRequest(bucket: string, ip: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const id = `${bucket}:${ip}`;
  const current = rateBuckets.get(id);

  if (!current || current.resetAt <= now) {
    rateBuckets.set(id, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

function turnEnv() {
  return {
    TURN_KEY_ID: process.env.TURN_KEY_ID,
    TURN_API_TOKEN: process.env.TURN_API_TOKEN,
    TURN_URL: process.env.TURN_URL,
    TURN_USERNAME: process.env.TURN_USERNAME,
    TURN_CREDENTIAL: process.env.TURN_CREDENTIAL,
  };
}

function welcome(entry: RoomEntry, sessionId: string, iceServers: IceServer[]) {
  return {
    t: 'welcome' as const,
    v: PROTOCOL_VERSION,
    sessionId,
    code: entry.room.code,
    hostSessionId: entry.room.hostSessionId,
    peers: publicPeers(entry.room),
    iceServers,
    expiresAt: entry.room.expiresAt,
  };
}

function send(socket: ServerWebSocket<SocketData>, message: unknown) {
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // Socket already closed; the close handler will clean up.
  }
}

function broadcast(entry: RoomEntry, message: unknown, exceptSessionId?: string) {
  for (const [sessionId, socket] of entry.sockets) {
    if (sessionId === exceptSessionId) continue;
    send(socket, message);
  }
}

function notifyRoom(entry: RoomEntry, toSessionId: string, message: ServerMessage): boolean {
  const socket = entry.sockets.get(toSessionId);
  if (!socket) return false;
  send(socket, message);
  return true;
}

function closeRoom(entry: RoomEntry, reason: string, exceptSessionId?: string) {
  broadcast(entry, { t: 'room-closed', v: PROTOCOL_VERSION, reason }, exceptSessionId);
  for (const socket of entry.sockets.values()) {
    try {
      socket.close(1000, 'room-closed');
    } catch {
      // ignore
    }
  }
  entry.sockets.clear();
  rooms.delete(entry.room.code);
}

function leave(entry: RoomEntry, sessionId: string) {
  const wasHost = entry.room.hostSessionId === sessionId;
  removePeer(entry.room, sessionId);
  entry.sockets.delete(sessionId);

  if (wasHost) {
    closeRoom(entry, 'The host left the drop.');
    return;
  }

  broadcast(entry, { t: 'peer-leave', v: PROTOCOL_VERSION, sessionId });
}

const server = Bun.serve<SocketData>({
  port,
  fetch: async (request, server) => {
    const url = new URL(request.url);
    const cors = corsHeaders(request.headers.get('origin'), allowedOrigins);

    if (request.method === 'OPTIONS') return preflight(cors);

    if (url.pathname === '/health') {
      return json({ ok: true, rooms: rooms.size, uptime: process.uptime() }, 200, cors);
    }

    if (url.pathname === '/turn' && request.method === 'GET') {
      return json({ iceServers: await getIceServers(turnEnv()), ttl: 3600 }, 200, cors);
    }

    if (url.pathname === '/nearby' && request.method === 'POST') {
      try {
        const body = NearbyRequestSchema.parse(await readJson(request));
        const code = normalizeRoomCode(body.code);
        if (!isValidRoomCode(code)) return json({ error: 'BAD_CODE' }, 400, cors);

        const key = clientKey(request, server);
        const now = Date.now();
        let list = nearby.get(key);
        if (!list) {
          list = new Map();
          nearby.set(key, list);
        }
        for (const [sessionId, entry] of list) {
          if (entry.expiresAt <= now) list.delete(sessionId);
        }
        if (body.visible) {
          list.set(body.sessionId, {
            sessionId: body.sessionId,
            name: body.name,
            code,
            expiresAt: now + 45_000,
          });
        } else {
          list.delete(body.sessionId);
        }

        const peers: NearbyPeer[] = [...list.values()]
          .filter((entry) => entry.sessionId !== body.sessionId)
          .map(({ sessionId, name, code }) => ({ sessionId, name, code }));
        return json({ peers }, 200, cors);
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
        const list = nearby.get(clientKey(request, server));
        const existing = list?.get(body.sessionId);
        if (existing && (!body.code || normalizeRoomCode(body.code) === existing.code)) {
          list?.delete(body.sessionId);
        }
        return json({ ok: true }, 200, cors);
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
      if (!allowRequest('presence', clientKey(request, server), 60)) {
        return json(
          { error: 'RATE_LIMITED', message: 'Too many status checks. Try again shortly.' },
          429,
          cors,
        );
      }
      try {
        const body = PresenceSyncSchema.parse(await readJson(request));
        const now = Date.now();
        for (const [sessionId, entry] of devicePresence) {
          if (entry.expiresAt <= now) devicePresence.delete(sessionId);
        }

        if (body.enabled) {
          const code = normalizeRoomCode(body.code);
          if (!isValidRoomCode(code)) return json({ error: 'BAD_CODE' }, 400, cors);
          devicePresence.set(body.sessionId, {
            sessionId: body.sessionId,
            name: body.name,
            code,
            expiresAt: now + DEVICE_PRESENCE_TTL_MS,
          });
        } else {
          devicePresence.delete(body.sessionId);
        }

        const seen = new Set<string>();
        const peers: PresencePeer[] = [];
        for (const sessionId of body.knownSessionIds) {
          if (sessionId === body.sessionId || seen.has(sessionId)) continue;
          seen.add(sessionId);
          const entry = devicePresence.get(sessionId);
          if (entry && entry.expiresAt > now) {
            peers.push({
              sessionId: entry.sessionId,
              name: entry.name,
              code: entry.code,
            });
          }
        }
        return json({ peers }, 200, cors);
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
      if (!allowRequest('fast-connect', clientKey(request, server), 30)) {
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
        const entry = rooms.get(toCode);
        if (!entry) {
          return json(
            { error: 'OFFLINE', message: 'That device is no longer available.' },
            404,
            cors,
          );
        }
        const message: ServerMessage = {
          t: 'fast-connect-request',
          v: PROTOCOL_VERSION,
          fromSessionId: body.fromSessionId,
          fromName: body.fromName,
          fromCode,
        };
        if (!notifyRoom(entry, body.toSessionId, message)) {
          return json(
            { error: 'OFFLINE', message: 'That device is no longer available.' },
            404,
            cors,
          );
        }
        return json({ ok: true }, 200, cors);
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
      if (!allowRequest('fast-connect', clientKey(request, server), 30)) {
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
        const entry = rooms.get(toCode);
        if (!entry) return json({ ok: true }, 200, cors);
        notifyRoom(entry, body.toSessionId, {
          t: 'fast-connect-decline',
          v: PROTOCOL_VERSION,
          fromSessionId: body.fromSessionId,
          fromName: body.fromName,
        });
        return json({ ok: true }, 200, cors);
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
      if (!allowRequest('create', clientKey(request, server), 60)) {
        return json(
          { error: 'RATE_LIMITED', message: 'Too many drops. Try again in a minute.' },
          429,
          cors,
        );
      }
      try {
        const body = CreateRoomRequestSchema.parse(await readJson(request));
        let code = generateRoomCode();
        for (let i = 0; i < 5 && rooms.has(code); i++) code = generateRoomCode();

        const iceServers = await getIceServers(turnEnv());
        const room = createRoomState({
          code,
          hostSessionId: body.sessionId,
          name: body.name ?? 'Host',
          iceServers,
        });

        rooms.set(code, { room, sockets: new Map() });
        return json({ code, expiresAt: room.expiresAt }, 201, cors);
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
      if (!allowRequest('join', clientKey(request, server), 60)) {
        return json(
          { error: 'RATE_LIMITED', message: 'Too many attempts. Try again in a minute.' },
          429,
          cors,
        );
      }
      const session = SessionIdSchema.safeParse(url.searchParams.get('sessionId'));
      const name = DisplayNameSchema.safeParse(url.searchParams.get('name') ?? 'Guest');
      const code = normalizeRoomCode(url.searchParams.get('code') ?? '');

      if (!session.success || !name.success || !isValidRoomCode(code)) {
        return json({ error: 'BAD_REQUEST', message: 'Invalid room parameters' }, 400, cors);
      }

      const entry = rooms.get(code);
      if (!entry) {
        return json({ error: 'ROOM_NOT_FOUND', message: 'This drop does not exist.' }, 404, cors);
      }

      const result = joinRoom(entry.room, session.data, name.data);
      if (!result.ok) {
        const status = result.reason === 'ROOM_FULL' ? 409 : 410;
        return json({ error: result.reason, message: 'This drop is unavailable.' }, status, cors);
      }

      const iceServers = await getIceServers(turnEnv());
      const upgraded = server.upgrade(request, {
        data: { code, sessionId: session.data, name: name.data, iceServers },
      });

      if (!upgraded) {
        return json({ error: 'UPGRADE_FAILED', message: 'WebSocket upgrade failed' }, 400, cors);
      }
      return undefined;
    }

    return json({ error: 'NOT_FOUND', message: 'Not found' }, 404, cors);
  },
  websocket: {
    open(socket) {
      const { code, sessionId, name, iceServers } = socket.data;
      const entry = rooms.get(code);
      if (!entry) {
        socket.close(1008, 'room-closed');
        return;
      }

      const previous = entry.sockets.get(sessionId);
      if (previous && previous !== socket) {
        try {
          previous.close(4001, 'replaced');
        } catch {
          // ignore
        }
      }

      entry.sockets.set(sessionId, socket);

      // The room may have been created before this socket connected; make sure
      // the peer record exists and is marked online.
      joinRoom(entry.room, sessionId, name);
      send(socket, welcome(entry, sessionId, iceServers));
      broadcast(
        entry,
        {
          t: 'peer-join',
          v: PROTOCOL_VERSION,
          peer: { sessionId, name, connected: true } satisfies PeerInfo,
        },
        sessionId,
      );
    },

    message(socket, raw) {
      const text = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
      if (text.length > 64 * 1024) {
        socket.close(1009, 'message-too-large');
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

      const entry = rooms.get(socket.data.code);
      if (!entry) return;

      const message = result.data;
      if (message.t === 'ping') {
        send(socket, { t: 'pong', v: PROTOCOL_VERSION, ts: message.ts });
        return;
      }

      if (message.t === 'signal') {
        const target = entry.sockets.get(message.to);
        if (target) {
          send(target, {
            t: 'signal',
            v: PROTOCOL_VERSION,
            from: socket.data.sessionId,
            data: message.data,
          });
        }
        return;
      }

      if (message.t === 'leave') {
        leave(entry, socket.data.sessionId);
        socket.close(1000, 'leave');
      }
    },

    close(socket, code, reason) {
      const entry = rooms.get(socket.data.code);
      if (!entry) return;

      const { sessionId } = socket.data;
      if (entry.sockets.get(sessionId) !== socket) return;
      entry.sockets.delete(sessionId);

      if (reason === 'leave') {
        leave(entry, sessionId);
        return;
      }

      markDisconnected(entry.room, sessionId);
      broadcast(entry, { t: 'peer-leave', v: PROTOCOL_VERSION, sessionId });
    },
  },
});

setInterval(() => {
  const now = Date.now();
  for (const entry of rooms.values()) {
    if (isExpired(entry.room, now)) {
      closeRoom(entry, 'This drop expired.');
    }
  }

  for (const [key, list] of nearby) {
    for (const [sessionId, entry] of list) {
      if (entry.expiresAt <= now) list.delete(sessionId);
    }
    if (list.size === 0) nearby.delete(key);
  }

  for (const [sessionId, entry] of devicePresence) {
    if (entry.expiresAt <= now) devicePresence.delete(sessionId);
  }
}, 30_000).unref?.();

console.log(`AirDelivery signaling (dev) listening on http://localhost:${server.port}`);
