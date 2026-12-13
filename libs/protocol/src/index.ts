import { z } from 'zod';

export const PROTOCOL_VERSION = 1;
export const MAX_SDP_BYTES = 32 * 1024;
export const DEFAULT_ROOM_TTL_MS = 2 * 60 * 60 * 1000;
/** Two peers while the transfer engine is single-stream. Raise with mesh support. */
export const MAX_PEERS = 2;

/* -------------------------------------------------------------------------- */
/* Room codes                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Lowercase letters and digits. Four characters keep a drop easy to say and
 * type; the signaling server rate-limits joins to make guessing impractical.
 */
export const ROOM_CODE_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';
export const ROOM_CODE_LENGTH = 4;

export function generateRoomCode(): string {
  const chars: string[] = [];
  // Rejection sampling keeps all 36 symbols equally likely (252 = 7 × 36).
  while (chars.length < ROOM_CODE_LENGTH) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= 252) continue;
      chars.push(ROOM_CODE_ALPHABET.charAt(byte % 36));
      if (chars.length === ROOM_CODE_LENGTH) break;
    }
  }
  return chars.join('');
}

/** Accepts uppercase, spaces and punctuation; always returns lowercase. */
export function normalizeRoomCode(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^0-9a-z]/g, '');
}

const ROOM_CODE_PATTERN = new RegExp(`^[0-9a-z]{${ROOM_CODE_LENGTH}}$`);

export function isValidRoomCode(input: string): boolean {
  return ROOM_CODE_PATTERN.test(normalizeRoomCode(input));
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
    t: z.literal('fast-connect-request'),
    v: z.literal(PROTOCOL_VERSION),
    fromSessionId: SessionIdSchema,
    fromName: DisplayNameSchema,
    fromCode: z.string(),
  }),
  z.object({
    t: z.literal('fast-connect-decline'),
    v: z.literal(PROTOCOL_VERSION),
    fromSessionId: SessionIdSchema.optional(),
    fromName: DisplayNameSchema,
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

/* -------------------------------------------------------------------------- */
/* Nearby (same-network fast connect)                                         */
/* -------------------------------------------------------------------------- */

export const NearbyRequestSchema = z.object({
  sessionId: SessionIdSchema,
  name: DisplayNameSchema,
  code: z.string().min(1).max(16),
  /** Whether this peer should be listed to others on the same network. */
  visible: z.boolean().default(true),
});

export type NearbyRequest = z.infer<typeof NearbyRequestSchema>;

export const NearbyLeaveSchema = z.object({
  sessionId: SessionIdSchema,
  /** When present, only remove the entry if it still belongs to this drop. */
  code: z.string().max(16).optional(),
});

export type NearbyLeave = z.infer<typeof NearbyLeaveSchema>;

export const NearbyPeerSchema = z.object({
  sessionId: SessionIdSchema,
  name: DisplayNameSchema,
  code: z.string(),
});

export type NearbyPeer = z.infer<typeof NearbyPeerSchema>;

/* -------------------------------------------------------------------------- */
/* Recent-device presence                                                     */
/* -------------------------------------------------------------------------- */

export const PresenceSyncSchema = z.object({
  sessionId: SessionIdSchema,
  name: DisplayNameSchema,
  code: z.string().min(1).max(16),
  enabled: z.boolean(),
  knownSessionIds: z.array(SessionIdSchema).max(50),
});

export type PresenceSync = z.infer<typeof PresenceSyncSchema>;

export const PresencePeerSchema = NearbyPeerSchema;
export type PresencePeer = z.infer<typeof PresencePeerSchema>;

/* -------------------------------------------------------------------------- */
/* Fast connect handshake                                                     */
/* -------------------------------------------------------------------------- */

export const FastConnectRequestSchema = z.object({
  fromSessionId: SessionIdSchema,
  fromName: DisplayNameSchema,
  fromCode: z.string().min(1).max(16),
  toSessionId: SessionIdSchema,
  toCode: z.string().min(1).max(16),
});

export type FastConnectRequest = z.infer<typeof FastConnectRequestSchema>;

export const FastConnectDeclineSchema = z.object({
  fromSessionId: SessionIdSchema,
  fromName: DisplayNameSchema,
  toSessionId: SessionIdSchema,
  toCode: z.string().min(1).max(16),
});

export type FastConnectDecline = z.infer<typeof FastConnectDeclineSchema>;
