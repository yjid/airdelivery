import { z } from 'zod';

export const PROTOCOL_VERSION = 1;
export const MAX_SDP_BYTES = 32 * 1024;
export const DEFAULT_ROOM_TTL_MS = 2 * 60 * 60 * 1000;
/** Two peers while the transfer engine is single-stream. Raise with mesh support. */
export const MAX_PEERS = 2;

/* -------------------------------------------------------------------------- */
/* Room codes                                                                 */
/* -------------------------------------------------------------------------- */

/** Crockford base32: no I, L, O or U, so codes cannot be misread. */
export const ROOM_CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function generateRoomCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (byte) => ROOM_CODE_ALPHABET[byte % 32]);
  return `${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`;
}

/** Accepts lowercase, spaces and missing dashes. Maps common look-alikes. */
export function normalizeRoomCode(input: string): string {
  const compact = input
    .trim()
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/I/g, '1')
    .replace(/L/g, '1')
    .replace(/O/g, '0');
  return compact.length === 8 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact;
}

export function isValidRoomCode(input: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(normalizeRoomCode(input));
}

/* -------------------------------------------------------------------------- */
/* Signaling                                                                  */
/* -------------------------------------------------------------------------- */

export const SessionIdSchema = z
  .string()
  .min(8)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/, 'Invalid session id');

export const DisplayNameSchema = z.string().trim().min(1).max(48);

export const PeerInfoSchema = z.object({
  sessionId: SessionIdSchema,
  name: DisplayNameSchema,
  connected: z.boolean().optional(),
});

export type PeerInfo = z.infer<typeof PeerInfoSchema>;

export const IceServerSchema = z.object({
  urls: z.union([z.string(), z.array(z.string())]),
  username: z.string().optional(),
  credential: z.string().optional(),
});

export type IceServer = z.infer<typeof IceServerSchema>;

export const SignalDataSchema = z.union([
  z.object({
    kind: z.literal('description'),
    description: z.object({
      type: z.enum(['offer', 'answer', 'pranswer', 'rollback']),
      sdp: z.string().max(MAX_SDP_BYTES).optional(),
    }),
  }),
  z.object({
    kind: z.literal('candidate'),
    candidate: z.object({
      candidate: z.string().max(2048),
      sdpMid: z.string().nullish(),
      sdpMLineIndex: z.number().nullish(),
      usernameFragment: z.string().nullish(),
    }),
  }),
]);

export type SignalData = z.infer<typeof SignalDataSchema>;

export const ClientMessageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('signal'), to: SessionIdSchema, data: SignalDataSchema }),
  z.object({ t: z.literal('ping'), ts: z.number().finite() }),
  z.object({ t: z.literal('leave') }),
]);

export type ClientMessage = z.infer<typeof ClientMessageSchema>;

export const ServerMessageSchema = z.discriminatedUnion('t', [
  z.object({
    t: z.literal('welcome'),
    v: z.literal(PROTOCOL_VERSION),
    sessionId: SessionIdSchema,
    code: z.string(),
    hostSessionId: SessionIdSchema,
    peers: z.array(PeerInfoSchema),
    iceServers: z.array(IceServerSchema),
    expiresAt: z.number(),
  }),
  z.object({ t: z.literal('peer-join'), v: z.literal(PROTOCOL_VERSION), peer: PeerInfoSchema }),
  z.object({
    t: z.literal('peer-leave'),
    v: z.literal(PROTOCOL_VERSION),
    sessionId: SessionIdSchema,
  }),
  z.object({
    t: z.literal('signal'),
    v: z.literal(PROTOCOL_VERSION),
    from: SessionIdSchema,
    data: SignalDataSchema,
  }),
  z.object({
    t: z.literal('room-closed'),
    v: z.literal(PROTOCOL_VERSION),
    reason: z.string().max(200),
  }),
  z.object({ t: z.literal('pong'), v: z.literal(PROTOCOL_VERSION), ts: z.number() }),
  z.object({
    t: z.literal('error'),
    v: z.literal(PROTOCOL_VERSION),
    code: z.string().max(64),
    message: z.string().max(300),
  }),
]);

export type ServerMessage = z.infer<typeof ServerMessageSchema>;

/* -------------------------------------------------------------------------- */
/* HTTP                                                                       */
/* -------------------------------------------------------------------------- */

export const CreateRoomRequestSchema = z.object({
  sessionId: SessionIdSchema,
  name: DisplayNameSchema.optional(),
});

export type CreateRoomRequest = z.infer<typeof CreateRoomRequestSchema>;

export type CreateRoomResponse = {
  code: string;
  expiresAt: number;
};
