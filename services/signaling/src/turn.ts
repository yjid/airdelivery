import type { IceServer } from '@airdelivery/protocol';

export type TurnEnv = {
  TURN_KEY_ID?: string;
  TURN_API_TOKEN?: string;
  TURN_URL?: string;
  TURN_USERNAME?: string;
  TURN_CREDENTIAL?: string;
};

const STUN_SERVERS: IceServer[] = [
  {
    urls: [
      'stun:stun.cloudflare.com:3478',
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
      'stun:global.stun.twilio.com:3478',
    ],
  },
];

function staticTurn(env: TurnEnv): IceServer[] {
  if (!env.TURN_URL || !env.TURN_USERNAME || !env.TURN_CREDENTIAL) return [];
  return [
    {
      urls: env.TURN_URL.split(',')
        .map((url) => url.trim())
        .filter(Boolean),
      username: env.TURN_USERNAME,
      credential: env.TURN_CREDENTIAL,
    },
  ];
}

function hasTurnUrl(server: IceServer): boolean {
  const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
  return urls.some((url) => url.startsWith('turn:') || url.startsWith('turns:'));
}

/**
 * Returns ICE servers for a client.
 *
 * Preferred: Cloudflare Realtime TURN short-lived credentials
 * (1 TB/month free egress). Fallback: a static coturn/Open Relay credential.
 * Always includes STUN so direct connections are attempted first.
 */
export async function getIceServers(env: TurnEnv): Promise<IceServer[]> {
  if (env.TURN_KEY_ID && env.TURN_API_TOKEN) {
    try {
      const response = await fetch(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.TURN_API_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ttl: 3600 }),
        },
      );

      if (response.ok) {
        const data = (await response.json()) as {
          iceServers?: IceServer | IceServer[];
        };
        const generated = Array.isArray(data.iceServers)
          ? data.iceServers
          : data.iceServers
            ? [data.iceServers]
            : [];

        const turnServers = generated.filter(hasTurnUrl);
        if (turnServers.length > 0) {
          return [...STUN_SERVERS, ...turnServers];
        }
      }
    } catch (error) {
      console.error('[turn] Cloudflare credential request failed', error);
    }
  }

  return [...STUN_SERVERS, ...staticTurn(env)];
}
