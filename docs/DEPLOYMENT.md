# Deployment

AirDelivery is designed to run for **$0/month** for a personal/OSS project:

| Layer     | Service                             | Why                                     | Free tier                             |
| --------- | ----------------------------------- | --------------------------------------- | ------------------------------------- |
| Frontend  | Vercel                              | Next.js DX, previews, CDN               | 100 GB transfer, 1M requests, 4 CPU-h |
| Signaling | Cloudflare Worker + Durable Objects | one room per DO, hibernating WebSockets | 100k req/day, 13k GB-s/day            |
| Relay     | Cloudflare Realtime TURN            | connects restrictive NATs               | 1,000 GB egress/month                 |
| Storage   | none                                | file bytes never leave the peers        | —                                     |

> **Vercel Hobby is for personal, non-commercial use.** Donations are allowed; ads, paid work,
> or selling a product require Pro ($20/mo). If ads are part of the plan, deploy the frontend
> to Cloudflare Pages instead or budget Pro.

---

## 1. Deploy signaling to Cloudflare

```bash
cd services/signaling
bunx wrangler login
bun run deploy   # or: bun run deploy:signaling from the repo root
```

The first deploy prints a `*.workers.dev` URL. Test it:

```bash
curl https://airdelivery-signaling.<account>.workers.dev/health
# {"ok":true,"service":"airdelivery-signaling"}
```

### Add TURN credentials

1. Open Cloudflare dashboard → **Realtime** → **TURN Server**
   ([direct link](https://dash.cloudflare.com/?to=/:account/realtime/turn)).
2. **Create TURN key**. Name it something like `airdelivery-production`.
3. Copy both values immediately:
   - **Key ID** (`uid`) → `TURN_KEY_ID`
   - **Key secret / API token** (`secret`) → `TURN_API_TOKEN`

The secret is shown **once**. If you lose it, create a new key.

These are not the same as a general Cloudflare API token. If you create the key from the
dashboard, you do not need a general API token at all. Only the API route
(`POST /accounts/{account_id}/calls/turn_keys`, permission `Realtime Admin`) needs one.

Store them as Worker secrets:

```bash
cd services/signaling
bunx wrangler secret put TURN_KEY_ID
bunx wrangler secret put TURN_API_TOKEN
bun run deploy
```

Cloudflare may require a billing profile to enable Realtime; the first 1,000 GB of egress is still free.

The Worker mints short-lived credentials at `GET /turn`. If the TURN key is absent, it falls
back to `TURN_URL` / `TURN_USERNAME` / `TURN_CREDENTIAL` (coturn, Open Relay, Twilio, etc.).
STUN is always included.

Check that credentials are returned:

```bash
curl https://signal.airdelivery.site/turn
# {"iceServers":[{"urls":[...]},{"urls":["turn:..."],"username":"...","credential":"..."}],"ttl":3600}
```

### Custom domain

Because `airdelivery.site` already uses Cloudflare nameservers, attaching the Worker domain is a
one-click operation:

1. Cloudflare dashboard → **Workers & Pages** → `airdelivery-signaling` → **Settings** →
   **Domains & Routes** → **Add** → **Custom domain**.
2. Enter `signal.airdelivery.site` and confirm.

Cloudflare creates the DNS record and certificate automatically. Do **not** add a manual CNAME
for `signal`; that would conflict with the Worker route.

If you prefer config-as-code, uncomment this in `wrangler.toml` and redeploy:

```toml
routes = [
  { pattern = "signal.airdelivery.site", custom_domain = true }
]
```

Only do that in a deployment where the zone belongs to the same Cloudflare account. Leave it
commented in the public repo so forks can deploy with their own `*.workers.dev` URL.

If the zone lives somewhere else, move its nameservers to Cloudflare first, or skip the custom
domain and use the `*.workers.dev` URL.

### CORS

`ALLOWED_ORIGINS` in `wrangler.toml` must include every frontend origin:

```toml
[vars]
ALLOWED_ORIGINS = "https://airdelivery.site,https://www.airdelivery.site"
```

For preview deployments, add your Vercel preview pattern or use a wildcard origin only in a
staging Worker.

Do not put `http://localhost:3000` in `wrangler.toml`. Local development uses
`services/signaling/.dev.vars` instead, so production never accepts local origins.

---

## 2. Deploy the frontend to Vercel

1. Import `https://github.com/yjid/airdelivery` in Vercel.
2. **Root Directory:** `apps/web`
3. **Framework Preset:** Next.js (auto-detected)
4. Install/build commands come from `apps/web/vercel.json`:
   - install: `cd ../.. && bun install --frozen-lockfile`
   - build: `bun run build`
5. No Vercel build override is needed.
6. **Environment variable:**

```bash
NEXT_PUBLIC_SIGNAL_URL=https://signal.airdelivery.site
```

If the Worker custom domain is not attached yet, use the deployed `workers.dev` URL instead:

```bash
NEXT_PUBLIC_SIGNAL_URL=https://airdelivery-signaling.<account>.workers.dev
```

No trailing slash. Changing this variable requires a redeploy on Vercel.

7. Deploy, then open two devices and run a transfer.

### Domain and DNS when the zone is on Cloudflare

Cloudflare Registrar means the domain already uses Cloudflare nameservers, so there is **no NS
change**. You only add records for the Vercel frontend:

1. In Vercel → project → **Settings → Domains**, add `airdelivery.site` and `www.airdelivery.site`.
2. Vercel shows the exact records to create. They are usually:
   - `A` · `@` → the Vercel IP shown in the dashboard (for example `76.76.21.21`)
   - `CNAME` · `www` → `cname.vercel-dns.com`
3. Open Cloudflare → the `airdelivery.site` zone → **DNS → Records** and add them.
4. Set **Proxy status to DNS only** (grey cloud) for these two records. Vercel issues and renews
   its own certificate; proxying the record through Cloudflare can break domain verification or
   cause redirect loops. Use the values Vercel displays if they differ from the example.
5. Keep `signal.airdelivery.site` pointed at the Worker (the custom domain created in step 1),
   not at Vercel.

Cloudflare supports CNAME flattening at the apex, so a `CNAME @ → cname.vercel-dns.com`
record also works instead of the `A` record if Vercel offers it. Either way, DNS only.

The end state:

| Record                    | Points to                         | Proxy               |
| ------------------------- | --------------------------------- | ------------------- |
| `airdelivery.site`        | Vercel                            | DNS only            |
| `www.airdelivery.site`    | Vercel (`cname.vercel-dns.com`)   | DNS only            |
| `signal.airdelivery.site` | Cloudflare Worker (custom domain) | Proxied (automatic) |

`ALLOWED_ORIGINS` already lists `https://airdelivery.site` and `https://www.airdelivery.site`.
If you deploy Vercel preview URLs and want them to work, add each preview origin (or a staging
Worker with a wildcard) — do not loosen production CORS to `*`.

### Why not run signaling on Vercel?

You can — Vercel Functions support WebSockets (GA in late 2026), but:

- a connection is pinned to one Function instance;
- two peers can land on different instances, so room state needs Redis;
- Hobby closes every WebSocket at 300 seconds, forcing a rejoin;
- idle connections still consume provisioned memory.

Durable Objects solve all four with one per-room object and hibernation. Use Vercel for the UI,
Cloudflare for signaling.

---

## 3. Verify the deployment

```bash
# health
curl https://signal.airdelivery.site/health

# room creation
curl -X POST https://signal.airdelivery.site/rooms \
  -H 'content-type: application/json' \
  -d '{"sessionId":"deploy-check-1234","name":"Deploy"}'
# {"code":"7KQ2-M9XA","expiresAt":...}

# TURN
curl https://signal.airdelivery.site/turn
```

Then in the browser:

1. Open the site on device A and drop a small file.
2. Open the link on device B.
3. Confirm the header shows **Direct connection** or **Relayed via TURN**.
4. Confirm **Checksum verified** on the receiver.

If the transfer works on the same LAN but fails on mobile data, TURN is missing or misconfigured.

---

## 4. Local development

```bash
bun install
bun dev
```

- UI: http://localhost:3000
- Signaling (Bun): http://localhost:8787
- Worker emulation (optional): `cd services/signaling && bunx wrangler dev`

The browser connects to `NEXT_PUBLIC_SIGNAL_URL` (default `http://localhost:8787`).

---

## 5. Alternatives

### All-Cloudflare (absolute cheapest at scale)

- Build the frontend with `@opennextjs/cloudflare` or convert it to a Vite SPA.
- Deploy to Cloudflare Pages/Workers.
- Keep the same Durable Object signaling and TURN.
- Free plan: unlimited static bandwidth, 100k Worker requests/day.

Cloudflare Pages is a great fit because the app is client-heavy; the only server-rendered
content is marketing/SEO.

### Fly.io / small VPS

If you prefer one simple stateful server:

- Run `services/signaling/src/dev.ts` (Bun) behind Caddy/nginx.
- Add a coturn instance for TURN.
- ~$4–6/month for a small VM; TURN bandwidth is the real cost.

This gives full control over signaling and TURN, but it is not $0.

---

## 6. Cost guardrails

- Cloudflare TURN: 1 TB free; monitor egress in the dashboard. Relayed transfers are the first
  real cost.
- Cloudflare Workers/DO free limits are daily; a hobby project will not approach them.
- Vercel Hobby has no overage billing: if you exceed limits, features pause instead of charging.
- Add uptime checks for `/health` and a synthetic two-peer transfer after each deploy.

## 7. Rolling back

- Vercel: “Instant Rollback” to a previous deployment.
- Worker: `bunx wrangler rollback` (or redeploy a previous git tag).
- Signaling is stateless across deploys except active rooms; clients reconnect automatically and
  the transfer continues over WebRTC.
