# AirDelivery — Full SEO Audit

**Site:** https://airdelivery.site · **Audit date:** 2026-12-13 · **Recheck:** 2027-01-12
**Business type:** SaaS / consumer web utility (open-source P2P file transfer)
**Scope:** 3 URLs crawled, 2 HTML pages, 1 sitemap URL, live lab performance, web-search grounding check

---

## Executive Verdict

AirDelivery is a working, fast product whose website tells search engines almost nothing: the only
indexable page is a 66-word app shell, and every explanation sits inside hidden navigation dropdowns.
The technical foundation is solid — HTTPS, valid sitemap, honest 404s, 92 mobile Lighthouse
performance — but the site has no page that can rank for a query other than its own brand, and two
previously indexed content pages now return 404. **SEO Health Score: 57/100.**

**Single biggest lever:** turn the content the product already explains (P2P, no upload, large
files, privacy) into indexable pages with query-matched H1s, then link them from the homepage.

**Top 3 blockers**
1. One thin page: 66 words in `<main>`, zero H2s, FAQ copy hidden in a nav dropdown.
2. Removed content: `/guide/p2p-file-sharing` (live 2025-09-26) and `/why-ads` return 404 and are
   still surfaced in search results; the sitemap lists only `/`.
3. On-page mismatch: H1 "Drop files here", title relevance 0.0, `/supporters` canonicalised to the
   homepage, duplicate canonical/robots tags on 404s.

---

## Coverage & Data Limitations

| Item | Value |
| --- | --- |
| URLs crawled | 3 (homepage, `/supporters`, one Cloudflare email-protection 404 artifact) |
| HTML pages with content | 2 |
| Sitemap URLs | 1 (`/`) |
| Crawl errors | 0 |
| Tools run | `render_page`, `crawl_site`, `sitemap_discovery`, `page_checks`, `transport_check`, `content_quality`, `keyword_discover`, `agentic_check`, `lighthouse_agentic`, local Lighthouse 13.5.0, Common Crawl web graph, web search |
| Unavailable | GSC, GA4, CrUX, DataForSEO, Moz, Bing Webmaster, PageSpeed Insights (HTTP 429 quota) |
| Consequence | No field Core Web Vitals, no traffic/click data, no measured keyword volume. Rankings and difficulty are qualitative SERP observations. |

Screenshots: `screenshots/desktop.png`, `screenshots/mobile.png` (captured at `domcontentloaded` + 5 s
because the signaling WebSocket prevents a `load`-event wait).

---

## Weighted Score Breakdown

| Category | Weight | Score | Weighted points | Top takeaway |
| --- | --- | --- | --- | --- |
| Technical SEO | 22% | 72 | 15.84 | Clean transport and crawl; duplicate tags and stale 404s |
| Content Quality | 23% | 35 | 8.05 | 66-word main; all explanation hidden; no support pages |
| On-Page SEO | 20% | 45 | 9.00 | H1 and title target nothing; no H2 outline |
| Schema / Structured Data | 10% | 62 | 6.20 | Valid graph, deprecated HowTo, favicon logo |
| Performance (CWV) | 10% | 82 | 8.20 | 92 mobile lab; LCP 2.7 s, SI 4.5 s |
| AI Search Readiness | 10% | 58 | 5.80 | Readable by agents, nothing citable, no llms.txt |
| Images | 5% | 78 | 3.90 | Clean image markup; favicon used as schema logo |
| **Total** | **100%** | — | **56.99 → 57** | |

---

## Keyword Opportunities & Questions

Volumes, difficulty scores and positions are **unmeasured** (`null`); difficulty and opportunity are
inferred from what ranks. Source: `keyword_discover.py` on the crawl corpus + the zero-paid-tool web
search fallback.

| # | Keyword | Cluster | Intent | Est. difficulty | Opportunity | Current | Action | Target URL |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | send large files | Large-file transfer | Commercial | High | High | Not in top 10 | Create page | `/guide/send-large-files` |
| 2 | send files without uploading | Privacy | Informational | Medium | High | Not in top 10 | Create page | `/guide/p2p-file-sharing` |
| 3 | p2p file sharing | Core | Informational | High | High | Not in top 10 | Restore + expand | `/guide/p2p-file-sharing` |
| 4 | webrtc file transfer | Core | Informational | Medium | Medium | Not in top 10 | Create page | `/guide/webrtc-file-transfer` |
| 5 | airdrop alternative for windows | Alternatives | Commercial | High | High | Not in top 10 | Create page | `/alternatives/airdrop` |
| 6 | wetransfer alternative no sign up | Alternatives | Commercial | High | High | Not in top 10 | Create page | `/alternatives/we-transfer` |
| 7 | pairdrop alternative | Competitor | Commercial | Medium | Medium | Not in top 10 | Create comparison | `/vs/pairdrop` |
| 8 | send files from phone to laptop | Use case | Informational | High | High | Not in top 10 | Create page | `/guide/phone-to-laptop` |
| 9 | file transfer without cloud | Privacy | Commercial | Medium | Medium | Not in top 10 | Create page | `/guide/p2p-file-sharing` |
| 10 | send files without sign up | Core | Commercial | Medium | Medium | Not in top 10 | Optimize `/` | `/` |
| 11 | free file transfer no size limit | Core | Commercial | Medium | High | Not in top 10 | Optimize `/` | `/` |
| 12 | secure file transfer in browser | Privacy | Commercial | Medium | Medium | Not in top 10 | Create page | `/guide/encrypted-file-transfer` |
| 13 | how to send a 10gb file | Large-file | Informational | Medium | Medium | Not in top 10 | Create page | `/guide/send-large-files` |
| 14 | direct file transfer between devices | Core | Informational | Low | Medium | Not in top 10 | Create page | `/guide/p2p-file-sharing` |
| 15 | is p2p file sharing safe | Trust | Informational | Low | Medium | Not in top 10 | Create page | `/guide/is-p2p-safe` |
| 16 | airdrop for android | Alternatives | Commercial | High | Medium | Not in top 10 | Create page | `/alternatives/airdrop` |
| 17 | transfer files without internet | Use case | Informational | Low | Low | Not in top 10 | Add section | `/guide/phone-to-laptop` |
| 18 | snapdrop alternative | Competitor | Commercial | Medium | Medium | Not in top 10 | Create comparison | `/alternatives/snapdrop` |
| 19 | localsend alternative | Competitor | Commercial | Medium | Medium | Not in top 10 | Create comparison | `/vs/localsend` |
| 20 | air delivery file transfer | Brand | Navigational | Low | Low | Observed top result | Keep | `/` |

### Questions (question-mining fallback; live PAA box hidden)

| Question | Funnel | Answered on site? | Format that wins | Target |
| --- | --- | --- | --- | --- |
| Do files get uploaded to a server? | TOFU | No (FAQ JSON only) | Direct answer block | `/guide/p2p-file-sharing` |
| Is peer-to-peer file transfer safe? | TOFU | No | Answer + encryption explainer | `/guide/is-p2p-safe` |
| Is there a file size limit? | TOFU | No (hidden FAQ) | Short answer + table | `/guide/send-large-files` |
| Can I send a 10 GB file for free? | MOFU | No | How-to steps | `/guide/send-large-files` |
| How do I send files from phone to laptop without an app? | MOFU | No | How-to + screenshots | `/guide/phone-to-laptop` |
| Does it work behind a corporate firewall? | MOFU | No | Direct answer | `/guide/p2p-file-sharing` |
| What happens if the connection drops? | MOFU | No | Direct answer | `/guide/send-large-files` |
| PairDrop vs AirDelivery: which is better? | BOFU | No | Comparison table | `/vs/pairdrop` |
| Is there a WeTransfer alternative with no upload? | BOFU | No | Comparison table | `/alternatives/we-transfer` |

---

## Competitor Snapshot & Content Gap Matrix

Selected from the top organic results for three category queries. AirDelivery ranked for none of them.

| Dimension | AirDelivery | pairdrop.net / localsend.org / wormhole.app | Winner |
| --- | --- | --- | --- |
| Indexable content pages | 1 product page + 1 empty supporters page | 5–40 docs, guides and comparison pages | Competitors |
| Query-matched H1 | "Drop files here" | "Send files without uploading", "P2P file sharing explained" | Competitors |
| Comparison content | None | Alternatives and vs pages with tables | Competitors |
| Trust explanation | FAQ dropdown; no About page | How-it-works and privacy pages | Competitors |
| App speed and clarity | Fast single-page app, 92 mobile Lighthouse, no ads | Mixed; several are ad-heavy or cluttered | **AirDelivery** |

| Gap | Type | Funnel | Why it matters | Priority |
| --- | --- | --- | --- | --- |
| P2P explainer | Missing page | TOFU | 3/3 category SERPs reward explainers; the removed guide already ranked | Critical |
| Alternatives / comparison pages | Missing comparison | BOFU | 6/6 commercial answers are comparison tables | Critical |
| "Send large files" how-to | Missing page | MOFU | Highest-intent query in the category | High |
| Phone-to-laptop how-to | Missing page | MOFU | Most common real use case | High |
| About + trust model | Missing proof | MOFU | Privacy product with no explanation of who runs it or what the server sees | High |
| Dropped-connection / resume | Thin coverage | MOFU | Every competitor raises it; the site answers only tab-close | Medium |

---

## AI / Agentic Readiness & Entity Grounding

| Check | Result |
| --- | --- |
| robots.txt | 200, one `*` group, everything allowed; no named AI groups |
| Content-Signal | absent |
| `llms.txt` | **404** |
| `/.well-known/ai-catalog.json` | **404** |
| Markdown delivery | not offered (`Accept: text/markdown` returns HTML) |
| WebMCP tools | none registered |
| Server-rendered content | pass — 459 words without JavaScript |
| Lighthouse Agentic Browsing | **2/2** mobile and desktop (accessibility tree well-formed, CLS) |
| HTTP 404 handling | pass |

**Verdict:** agents can read the site; there is simply nothing worth quoting. AI visibility is a
content problem here, not a crawler-access problem.

### Search & Entity Grounding Check (WebSearch Proxy)

Web-search proxy, 2026-12-12/13. Directional, not a live assistant transcript; recheck 2027-01-12.

| Query | Type | Site appeared | What ranked instead | Issue |
| --- | --- | --- | --- | --- |
| AirDelivery airdelivery.site peer to peer file sharing | Brand | **Yes** | Own site, GitHub, DEV.to, blog | `/guide/p2p-file-sharing` is result #1 but 404s |
| "airdelivery" file transfer review | Brand | **Yes** | Own site, AlternativeTo, EveryDev | Legacy homepage copy still indexed |
| best way to send large files without uploading to cloud 2026 | Category | No | ShelbyAI, SpeedyShare, GetShared, Fastio | — |
| webrtc file transfer browser p2p alternatives | Category | No | PairDrop, LocalSend, Wormhole, DashBeam | — |
| send files from phone to laptop without app or account | Use case | No | FastShare, JustDrop, LocalSend | — |
| airdrop alternative for windows and android browser | Use case | No | SwiftClip, TransP2P, Zippit, PairDrop | — |

### Off-Site Entity Consistency

| Platform | URL | Links to site | Name | Facts | Action |
| --- | --- | --- | --- | --- | --- |
| X | x.com/imgochi | Not verified | Split | Aligned | Add site link |
| GitHub | github.com/yjid/airdelivery | Yes | Exact | **Stale** | Fix README structure + website field |
| Blog | yashjangid.dev/blog/airdelivery-p2p-file-sharing | Yes | Exact | Aligned | Link from `/about` |
| DEV.to | dev.to/gochistuff/… | Yes | Split | Aligned | Update feature set |
| AlternativeTo | alternativeto.net/software/air-delivery | Yes | Split | Aligned | Use exact name |
| EveryDev.ai | everydev.ai/developers/yash-jangid | Yes | Exact | Aligned | Source for "300K+" claim |

Contradictions: "AirDelivery" vs "Air Delivery"; README describes `packages/*` but the repo uses
`apps/web`, `services/signaling`, `libs/protocol`; a dead guide URL is still indexed.

---

## Top Inline Fixes

Full files in `seo-audit/fixes/`.

### 1. Remove the duplicate head tags (`apps/web/app/layout.tsx`)

```diff
-        <meta charSet="utf-8" />
         <meta itemProp="image" content="https://airdelivery.site/icons/512.png" />
-        <link rel="canonical" href="https://airdelivery.site" />
-        <link rel="icon" href="/favicon.ico" />
-        <link rel="manifest" href="/manifest.json" />
```

`metadata.alternates.canonical`, `metadata.icons` and `metadata.manifest` already render these; the
page currently ships two canonicals, two manifests, two charsets and three favicons.

### 2. Remove `HowTo` and use the 512 px logo

```diff
-      {
-        '@type': 'HowTo',
-        name: 'How to send files with AirDelivery',
-        ...
-      },
```

```diff
-        logo: { '@type': 'ImageObject', url: 'https://airdelivery.site/favicon.ico' },
+        logo: { '@type': 'ImageObject', url: 'https://airdelivery.site/icons/512.png' },
```

### 3. Make `/supporters` self-canonical (`app/supporters/page.tsx`)

```ts
export const metadata: Metadata = {
  title: 'Supporters & Sponsors',
  description: 'Meet the people and teams supporting AirDelivery…',
  alternates: { canonical: 'https://airdelivery.site/supporters' },
};
```

### 4. Fix the not-found metadata

One `<title>`, `robots: { index: false, follow: false }`, and no canonical on the 404 route.

### 5. Put the existing explanation on the page (copy in `fixes/05-copy-and-offsite.md`)

```html
<section aria-labelledby="how-it-works-heading">
  <h2 id="how-it-works-heading">How AirDelivery sends files</h2>
  <ol>
    <li><h3>Open AirDelivery on both devices</h3>…</li>
    <li><h3>Share the code, link or QR</h3>…</li>
    <li><h3>Send the files</h3>…</li>
  </ol>
</section>
```

---

## Category Findings

### Technical SEO — 72/100

**Works:** HTTPS on one hop, `www` → apex, TLS 1.3, valid certificate, HSTS, CSP, nosniff,
framing protection, referrer and permissions policies. robots.txt reachable and permissive, sitemap
valid, unknown paths return 404, HTML server-rendered.

- **High — Duplicate canonical/manifest/charset/favicon tags.** Two of each, from the metadata
  export plus manual `<head>` entries. `page_checks` flags `duplicate-meta-tags`.
- **High — 404 page carries homepage metadata.** Two titles, homepage canonical, and both
  `noindex` and `index, follow` on every 404.
- **High — Sitemap lists one URL; removed URLs still indexed.** `/supporters` is missing from the
  sitemap; `/guide/p2p-file-sharing` and `/why-ads` are 404 but still appear in search.
- **High — `/supporters` canonicalises to `/`.** It inherits the root `alternates`.
- **Medium — Cold TTFB 2.84 s, warm 0.69–0.77 s.** Cloudflare `DYNAMIC` in front of Vercel; HTML is
  never edge-cached.
- **Low — HSTS lacks `includeSubDomains`; CSP allows `unsafe-inline`.** `/SUPPORTERS` also 404s
  (case-sensitive routes).

### Content Quality — 35/100

**Works:** specific, honest FAQ answers; no filler, stuffing or hidden text; named author and real
profiles off-site.

- **Critical — 66-word `<main>`, no H2s.** The three steps and six FAQs live in `hidden` dropdowns.
- **Critical — no support content.** No About, guide, comparison, blog or legal URL.
- **High — removed pages that were indexed.** The P2P guide and `/why-ads` were deleted.
- **High — unsourced "Trusted by 300K+ people".** Corroborated third-party, unlinked on-page.
- **High — no author/organisation transparency.** Trust model never explained.
- **Medium — rename banner above the H1**; empty supporters page.

### On-Page SEO — 45/100

**Works:** single H1, `lang`, viewport, complete OG/Twitter cards, descriptive anchors, no mixed
content.

- **High — H1 and title target nothing.** `title_relevance: 0.0`; H1 "Drop files here".
- **High — no heading structure for the existing copy.**
- **Medium — 182-character description** (truncates).
- **Medium — no contextual internal links** beyond the footer.
- **Low — meta keywords array**; thin above-the-fold proof on mobile.

### Schema — 62/100

**Works:** one valid `@graph`, `@id` references, claims match the page, no invented ratings.

- **High — `Organization.logo` is `favicon.ico`** while `WebSite.logo` is `icons/192.png`.
- **Medium — deprecated `HowTo`** node.
- **Medium — thin entity graph** (one `sameAs`).
- **Medium — `SoftwareApplication` missing** `featureList`, `isAccessibleForFree`, `publisher`.
- **Info — `FAQPage` retired** for rich results on 2026-05-07; keep, do not invest.

### Performance (CWV) — 82/100

| Metric | Mobile | Desktop |
| --- | --- | --- |
| Lighthouse performance | 92 | 96 |
| FCP | 1.9 s | 0.9 s |
| LCP | 2.7 s | 0.9 s |
| TBT | 0 ms | 0 ms |
| CLS | 0.021 | 0.008 |
| Speed Index | 4.5 s | 1.7 s |
| Page weight | 500 KiB | — |

- **Medium — LCP 2.7 s / SI 4.5 s mobile.** TTFB 448 ms + render delay 448 ms on the LCP paragraph;
  font swap and hydration timing are the suspects.
- **Medium — 152 KiB unused JS** plus 24 KiB legacy JS; shader and QR/WebRTC panels load eagerly.
- **Medium — HTML not edge-cached** (cold TTFB 2.84 s).
- **Low — forced reflow; WebGL console error** where WebGL is unavailable.

### AI Search Readiness — 58/100

- **Critical — nothing citable.** No page answers a discovery query; 0/4 non-brand grounding
  queries returned the site.
- **Medium — no `llms.txt`.**
- **High — thin, inconsistently named entity.**
- **Low — no markdown delivery or WebMCP tools.**
- Lighthouse Agentic Browsing: 2/2 on both form factors.

### Images — 78/100

- **High — JSON-LD logo is a 48×48 favicon.**
- **Medium — one OG image reused on every route.**
- **Low — 225 KB OG PNG** (compressible); no content images yet.

### Supplementary — Backlinks, SXO, Visual

- **Backlinks:** Common Crawl PageRank rank ~4.06M, single-host neighbourhood. Verified referrers:
  GitHub, the author's blog, DEV.to, AlternativeTo, EveryDev. New-site profile; not the bottleneck.
- **SXO:** transactional app page competing for informational/commercial queries. Brand queries
  served; category and use-case queries not. Persona average 2.3/5.
- **Visual/mobile:** CTA and drop card above the fold on both form factors; no horizontal scroll;
  Lighthouse accessibility 96 with muted `zinc-500` text failing contrast in the footer and
  secondary copy.

---

## Limitations

- No GSC/GA4/CrUX/DataForSEO/Moz credentials: no traffic, field CWV or measured keyword data.
- PSI quota exhausted (HTTP 429); performance is local Lighthouse lab data.
- Rankings are qualitative web-search observations, not tracked positions.
- The crawl covered the entire public site (2 content pages) — site-wide counts are exact, not
  sampled.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Built by agricidaniel. Join the AI Marketing Hub community
🆓 Free  → https://www.skool.com/ai-marketing-hub
⚡ Pro   → https://www.skool.com/ai-marketing-hub-pro
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
