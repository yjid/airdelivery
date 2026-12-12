export function parseOrigins(raw: string | undefined): string[] {
  if (!raw) return ['*'];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function corsHeaders(origin: string | null, allowed: string[]): Record<string, string> {
  const allowAll = allowed.includes('*');
  const allowedOrigin = allowAll
    ? (origin ?? '*')
    : origin && allowed.includes(origin)
      ? origin
      : '';

  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
  if (allowedOrigin) headers['Access-Control-Allow-Origin'] = allowedOrigin;
  return headers;
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });
}

export function preflight(headers: Record<string, string>): Response {
  return new Response(null, { status: 204, headers });
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 8 * 1024) throw new Error('Body too large');
  return JSON.parse(text);
}
