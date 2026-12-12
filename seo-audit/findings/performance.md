# Performance (Core Web Vitals) — airdelivery.site

Lab measurements, Lighthouse 13.5.0 via local Chrome, 2026-12-12. No CrUX field data (no API key),
PSI quota for the shared anonymous project was exhausted (HTTP 429), so the numbers below are lab,
not field.

| Metric | Mobile | Desktop | Threshold |
| --- | --- | --- | --- |
| Performance score | **92** | **96** | — |
| FCP | 1.9 s | 0.9 s | ≤ 1.8 s |
| LCP | **2.7 s** | 0.9 s | ≤ 2.5 s |
| TBT (INP proxy) | 0 ms | 0 ms | ≤ 200 ms |
| CLS | 0.021 | 0.008 | ≤ 0.1 |
| Speed Index | **4.5 s** | 1.7 s | ≤ 3.4 s |
| TTI | 3.0 s | — | — |
| Server response | 150 ms | — | — |
| Page weight | 500 KiB | — | — |

Network (five warm document requests from this machine): TTFB 0.69–0.77 s. First cold request:
**2.84 s**. Cloudflare `cf-cache-status: DYNAMIC`, Vercel `x-vercel-cache: HIT`.

## What works

- Zero Total Blocking Time and excellent CLS on both form factors; the UI does not jump when the
  drop card, fonts or QR panel paint.
- Fonts are preloaded from the same origin (`/_next/static/media/*.woff2`), so there is no
  render-blocking Google Fonts request at runtime (only `preconnect` hints).
- 11 JS chunks ≈ 359 KB compressed for a WebRTC app is reasonable; images are lazy/responsive via
  `next/image`.
- Mobile SEO category is 100; the shell paints fast enough that a 92 Performance score is close to
  the practical ceiling for an interactive app.

## Findings

### 1. Mobile LCP 2.7 s and Speed Index 4.5 s (Medium)
LCP is 0.2 s over the "good" threshold; Speed Index is 1.1 s over. LCP breakdown for the run: TTFB
448 ms + element render delay 448 ms, with the LCP element a paragraph inside the drop card. The
gap between those parts and the reported 2.7 s points at paint timing (font swap / hydration)
rather than a slow server.
Fix: `font-display: swap` on the heading font, preload the LCP paragraph's font subset, and remove
the client-side hydration gate on the hero copy so text paints from SSR HTML immediately.

### 2. 152 KiB of unused JavaScript (Medium)
Lighthouse estimates 152 KiB of unused JS, plus 24 KiB of legacy JS for older browsers. The WebGL
"paper shaders" background (`1062v2jdmboef.js`) and the QR/WebRTC panels are loaded before they are
needed.
Fix: `next/dynamic` with `ssr: false` for the shader background and the QR/join panels; import the
WebRTC client only after the user drops files. Target: < 200 KiB JS on first load.

### 3. HTML is not edge-cached; cold TTFB 2.84 s (Medium)
`cache-control: public, max-age=0, must-revalidate` plus Cloudflare `DYNAMIC` means every document
request hits Vercel. With two proxies in series, the cold path is 4× the warm one.
Fix: pick one edge for HTML (Cloudflare cache rule with a short TTL + stale-while-revalidate, or
Vercel-only DNS), and keep the signaling WebSocket on its own subdomain.

### 4. Forced reflow and render-blocking CSS (Low)
Lighthouse flags `forced-reflow-insight` and one render-blocking stylesheet. The CSS is a single
Next chunk; the reflow likely comes from the drop-card measurement on mount.
Fix: measure the drop zone with `ResizeObserver` or CSS only.

### 5. WebGL background throws in browsers without WebGL (Low)
Console error in headless Chrome: `Paper Shaders: WebGL is not supported in this browser`. The page
still renders, but the error fires on every no-WebGL environment (some VMs, locked-down browsers,
old GPUs). Wrap the shader in a feature check and render a static gradient fallback.

### 6. Cache lifetimes (Low)
Lighthouse estimates only 4 KiB of savings from longer cache lives; static chunks are already
immutable. No action beyond confirming `_next/static` keeps `max-age=31536000, immutable`.

## Measurement limits

- No field data: CrUX and PSI were unavailable, so real-user LCP/INP is unknown. The lab run uses
  simulated mobile throttling; a real 300K-visitor site's p75 may differ in either direction.
- The page opens a WebSocket to the signaling service, which is why automated `load` waits time out;
  screenshots in `screenshots/` were captured at `domcontentloaded` + 5 s settle.
