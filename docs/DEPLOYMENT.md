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

Create a TURN key in the Cloudflare dashboard (Realtime → TURN), then:

```bash
cd services/signaling
bunx wrangler secret put TURN_KEY_ID
bunx wrangler secret put TURN_API_TOKEN
bunx wrangler deploy
```

Cloudflare may require a billing profile to enable Realtime; the first 1,000 GB of egress is still free.

The Worker mints short-lived credentials at `GET /turn`. If the TURN key is absent, it falls
back to `TURN_URL` / `TURN_USERNAME` / `TURN_CREDENTIAL` (coturn, Open Relay, Twilio, etc.).
STUN is always included.

Check that credentials are returned:

```bash
curl https://airdelivery-signaling.<account>.workers.dev/turn
# {"iceServers":[{"urls":[...]},{"urls":["turn:..."],"username":"...","credential":"..."}],"ttl":3600}
```

### Custom domain

Add a route to `wrangler.toml`:

```toml
routes = [
  { pattern = "signal.airdelivery.site", custom_domain = true }
]
```

Then `bunx wrangler deploy` again. DNS is created automatically if the zone is on Cloudflare.

### CORS

`ALLOWED_ORIGINS` in `wrangler.toml` must include every frontend origin:

```toml
[vars]
ALLOWED_ORIGINS = "https://airdelivery.site,https://www.airdelivery.site"
```

For preview deployments, add your Vercel preview pattern or use a wildcard origin only in a
staging Worker.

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

7. Deploy, then open two devices and run a transfer.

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
