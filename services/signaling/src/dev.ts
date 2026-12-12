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

const rooms = new Map<string, RoomEntry>();
const allowedOrigins = parseOrigins(process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000');
const port = Number(process.env.PORT ?? 8787);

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

    if (url.pathname === '/rooms' && request.method === 'POST') {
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
}, 30_000).unref?.();

console.log(`AirDelivery signaling (dev) listening on http://localhost:${server.port}`);
