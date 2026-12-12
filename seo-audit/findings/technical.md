# Technical SEO — airdelivery.site

Engine: Next.js App Router on Vercel (`x-vercel-cache: HIT`, `x-nextjs-prerender: 1`) behind
Cloudflare (`server: cloudflare`, `cf-cache-status: DYNAMIC`).
Crawl: 3 URLs, 0 errors, robots 200, sitemap 1 URL, `crawl_complete: true`.

## What works

- HTTPS enforced in one hop (`http://` → 301 → `https://`), `www` → apex in one hop (308).
- TLS 1.3, valid Google Trust Services certificate covering `airdelivery.site` and `signal.*`.
- `X-Content-Type-Options`, `X-Frame-Options: DENY` + `frame-ancestors`, referrer policy,
  permissions policy and a CSP are all present.
- robots.txt is reachable, allows everything, and declares the sitemap; no crawl blockers.
- Status codes are honest: unknown paths return 404, not 200.
- Server-rendered HTML: 459 words are present without JavaScript (agentic_check), so the app shell
  and nav copy are crawlable.

## Findings

### 1. Duplicate canonical, manifest, charset and favicon tags (High)
The rendered `<head>` contains **two** `<link rel="canonical">`, **two** `<link rel="manifest">`,
**two** `<meta charSet="utf-8">` and three favicon links. `page_checks.py` flags
`duplicate-meta-tags`: "it is unclear which one search engines and social platforms read".
Cause: `app/layout.tsx` sets `metadata.alternates.canonical`, `metadata.manifest` and
`metadata.icons`, and also hand-writes `<link rel="canonical">`, `<link rel="manifest">` and
`<link rel="icon">` inside `<head>`.
Fix: delete the manual tags (checklist step 1 in `fixes/README.md`).

### 2. The 404 page leaks homepage metadata and contradicts itself (High)
`/flight/ABC123`, `/why-ads` and `/nope` all return HTTP 404 but render the full homepage shell with:
two `<title>` tags (`404: This page could not be found.` and the homepage title), the homepage
canonical, `<meta name="robots" content="noindex">` **and** `<meta name="robots" content="index, follow">`.
The status code prevents indexing, but the mixed signals are a live bug and make the error page a
duplicate of `/` in the HTML.
Fix: not-found route needs its own metadata — one title, `index: false, follow: false`, no canonical.

### 3. Site collapsed to one sitemap URL; removed URLs remain indexed (High)
`sitemap.xml` lists only `https://airdelivery.site/`. `/supporters` is crawlable, linked from the
footer and absent from the sitemap. Meanwhile `/guide/p2p-file-sharing` (Wayback capture 2025-09-26,
HTTP 200) and `/why-ads` (capture 2025-07-16) now return 404 — and `/guide/p2p-file-sharing` still
appears as the top web result for AirDelivery queries. That is a stale SERP entry pointing at a
dead URL.
Fix: rebuild or 301 the two removed URLs; generate the sitemap from routes (`app/sitemap.ts`).

### 4. `/supporters` canonicalises to the homepage (High, on-page/technical overlap)
The page's own `<link rel="canonical">` is `https://airdelivery.site` (inherited from the root
`alternates`), so it can never rank as its own URL. Its content is also empty: "Supporters 0 listed",
"No supporters yet", "Sponsors 0 listed".
Fix: self-canonical + sitemap entry once populated; `noindex` while the lists are empty.

### 5. Cold TTFB is slow and the HTML is not edge-cached (Medium)
Five warm requests: TTFB 0.69–0.77 s. First (cold) request: **2.84 s**. Cloudflare reports
`cf-cache-status: DYNAMIC`, so HTML is not served from the Cloudflare edge; Vercel answers
(`x-vercel-cache: HIT`). Two proxies in series add a hop to every document request.
Fix: decide which edge owns HTML (Cloudflare cache rule for HTML, or Cloudflare in DNS-only mode);
target TTFB < 0.5 s warm. Measure with `curl -w "%{time_starttransfer}"` before/after.

### 6. Case-sensitive paths return 404 (Low)
`/SUPPORTERS` returns 404. Next.js routes are case-sensitive; this is expected, but any uppercase
link in a post or directory will dead-end. Keep links lowercase and correct in off-site profiles.

### 7. HSTS is missing `includeSubDomains` (Low)
`Strict-Transport-Security: max-age=63072000` without `includeSubDomains`; `signal.airdelivery.site`
is covered by the certificate but not by the policy. Add `includeSubDomains` after confirming every
subdomain serves HTTPS.

### 8. CSP allows `'unsafe-inline'` scripts (Low, security)
`script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' …`. This does not affect rankings; it weakens
the header's value. Tighten with nonces if the Next.js build allows it.

## Crawl notes

- `/cdn-cgi/l/email-protection` was crawled as a 404 from the Cloudflare email-obfuscation rewrite
  (the supporters page "email me" link). It is a crawler artifact, not a site page; no action needed
  beyond linking `mailto:` or a real contact page.
- The homepage loads 11 JS chunks (≈359 KB compressed) and 2 preloaded WOFF2 fonts.
