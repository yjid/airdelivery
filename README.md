<div align="center">

<img src="apps/web/public/og-banner.png" alt="AirDelivery — peer-to-peer file sharing" width="100%" />

# AirDelivery

**Send files. Directly.**

The easiest way to transfer files between devices. No uploads, no accounts, no waiting.

[**Try AirDelivery →**](https://airdelivery.site)

[![CI](https://github.com/yjid/airdelivery/actions/workflows/ci.yml/badge.svg)](https://github.com/yjid/airdelivery/actions/workflows/ci.yml)
[![GitHub Stars](https://img.shields.io/github/stars/yjid/airdelivery?style=social)](https://github.com/yjid/airdelivery)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-orange.svg)](LICENSE)
[![Hosting](https://img.shields.io/badge/hosting-%240%2Fmonth-brightgreen.svg)](#deploy-for-free)

[Website](https://airdelivery.site) · [Architecture](docs/ARCHITECTURE.md) · [Deployment](docs/DEPLOYMENT.md) · [Feedback](https://github.com/yjid/airdelivery/issues/new?template=feedback.yml)

</div>

---

## How it works

1. **Open AirDelivery** — Visit [airdelivery.site](https://airdelivery.site).
2. **Connect your devices** — Share a short code or scan a QR code.
3. **Send your files** — Pick files or folders and transfer directly.

No installation. No registration. Just open and send.

## Why AirDelivery?

- **Direct transfers** — Files travel between devices, not through cloud storage.
- **Private by design** — Every WebRTC data channel is DTLS-encrypted. A TURN relay only sees ciphertext.
- **Zero server-side file storage** — Signaling exchanges SDP/ICE only. File names and bytes never touch the server.
- **Fast** — 256 KB frames, event-driven backpressure, no per-chunk timers and no pre-upload step.
- **Cross-device** — Phone ↔ laptop, desktop ↔ desktop, QR or short code.
- **Completely free** — No accounts, subscriptions or paywalls. The recommended hosting stack starts at $0.
- **Resilient** — Session reconnect, ICE restart, checksum verification and direct/relay diagnostics.

## Performance

These are protocol facts, not a universal throughput promise:

| Metric | Value |
|---|---|
| Frame header | **28 bytes** |
| Max payload per message | **262,116 bytes** (256 KB SCTP limit) |
| Framing overhead at full payload | **0.011%** |
| Per-chunk timer | **0 ms** — backpressure driven |
| File data stored on a server | **0 bytes** |
| Main-thread hashing | **0 bytes** — SHA-256 in a Web Worker |
| In-memory receive fallback | **256 MB** |
| Room code entropy | **40 bits** |
| Peers per drop | **2** |

Actual speed depends on the network, browser and disk. Measure your own hardware:

```bash
bun run bench
```

The benchmark transfers 40 MB between two local Chromium contexts and prints MB/s. When sharing a result, include the browser, CPU and whether the connection was direct or relayed.

## Architecture

```mermaid
flowchart LR
  A[Browser A] -- WebSocket<br/>SDP + ICE --> S[Cloudflare Worker<br/>+ Durable Object]
  B[Browser B] -- WebSocket<br/>SDP + ICE --> S
  A == WebRTC DataChannel<br/>encrypted ==> B
  S -. short-lived credentials .-> T[Cloudflare TURN]
  A -. relay fallback .-> T
  T -. relay fallback .-> B
```

- `apps/web` — Next.js UI, signaling client, WebRTC manager and transfer engine.
- `libs/protocol` — shared Zod schemas, binary frame codec and path safety.
- `services/signaling` — Cloudflare Worker + one Durable Object per drop, plus a Bun dev server.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run locally

Prerequisites: [Bun](https://bun.sh) ≥ 1.3.

```bash
git clone https://github.com/yjid/airdelivery.git
cd airdelivery
bun install
bun dev
```

- UI: http://localhost:3000
- Signaling: http://localhost:8787

```bash
bun test                  # unit tests
bun run typecheck         # all workspaces
bun run lint
bun run test:e2e          # two real browsers, real WebRTC
bun run bench             # 40 MB local throughput
bun run build
```

Copy `apps/web/.env.example` and `services/signaling/.dev.vars.example` for environment variables.
Without TURN the app still works on many networks, but symmetric NAT needs a relay.

## Deploy for free

| Layer | Service | Free tier |
|---|---|---|
| UI | Vercel | 100 GB transfer, 1M requests (non-commercial Hobby) |
| Signaling | Cloudflare Worker + Durable Objects | 100k requests/day, hibernating WebSockets |
| Relay | Cloudflare Realtime TURN | 1 TB egress/month |
| Database | none | — |

Step-by-step instructions: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Contributing

Contributions are welcome — protocol tests, browser compatibility reports, accessibility and UI polish especially.

- Read [CONTRIBUTING.md](CONTRIBUTING.md).
- Look for [`good first issue`](https://github.com/yjid/airdelivery/labels/good%20first%20issue).
- Send feedback with the [feedback form](https://github.com/yjid/airdelivery/issues/new?template=feedback.yml) or start a [discussion](https://github.com/yjid/airdelivery/discussions).
- Report security issues privately via a [security advisory](https://github.com/yjid/airdelivery/security/advisories/new).

## Help us grow

- ⭐ **[Star the repo](https://github.com/yjid/airdelivery)** — it helps more people find AirDelivery.
- 𝕏 **[Follow @imgochi](https://x.com/imgochi)** — updates and new projects.
- 💬 **[Share feedback](https://github.com/yjid/airdelivery/issues/new?template=feedback.yml)** — tell us what works and what does not.

## License

GPL-3.0. See [LICENSE](LICENSE).

<div align="center">

**Built by [Yash Jangid](https://x.com/imgochi) and contributors.**

[Website](https://airdelivery.site) · [GitHub](https://github.com/yjid/airdelivery) · [X / @imgochi](https://x.com/imgochi)

_Free. Open source. Made for everyone._

</div>
