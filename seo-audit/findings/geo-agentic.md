# AI search readiness (GEO) & agent readiness — airdelivery.site

## Crawler and agent matrix

| Surface | State | Evidence |
| --- | --- | --- |
| robots.txt | 200, one `*` group, everything allowed | `agentic_check`: `robots_status: ok`; 3 pages crawled, 0 errors |
| Named AI groups | none | `named_groups: []` — GPTBot, ClaudeBot, PerplexityBot all fall through to `*` and are allowed |
| Content-Signal | absent | `content-signal: info`, no lines |
| `llms.txt` | **404** | `agentic_check`, direct request; `/llms-full.txt` also 404 |
| Markdown delivery | not offered | `markdown-delivery: info` |
| `/.well-known/ai-catalog.json` | **404** | direct request; `ard-catalog: na` |
| WebMCP tools | none | 0 forms annotated, 0 tools registered |
| Server-rendered content | pass | 459 words without JavaScript, no JS-shell marker |
| Lighthouse Agentic Browsing | **2/2 (mobile and desktop)** | accessibility tree well-formed, CLS pass; WebMCP N/A |
| HTTP 404 for unknown URLs | pass | unknown paths return 404 |
| AI crawler WAF | no block observed | pages fetched with normal UA; no challenge page |

## Findings

### 1. No `llms.txt` (Medium)
An answer engine that wants a compact, link-rich description of the site has to scrape the app shell.
`fixes/llms.txt` is a ready draft. Google Search ignores the file; OpenAI, Perplexity and several
assistants do read it. Do not expect a ranking effect — expect better, more accurate answers when
someone asks an assistant about the product.

### 2. Nothing on the site is citable (Critical, shared with content)
AI Overviews and assistants cite passages, not apps. The homepage has 66 words of body content and
no URL that answers a question. In the Search & Entity Grounding check below, AirDelivery appeared
for brand queries and **never** for category or use-case queries, while listicles and comparison
pages owned those answers.

### 3. The entity is thin and slightly inconsistent (High)
- `Organization.sameAs` has one link (X). GitHub is not linked from the schema, `about` page or
  homepage.
- The brand appears as "AirDelivery" and "Air Delivery" across surfaces (site title vs terms modal,
  GitHub README, directory listings).
- The GitHub README still describes `packages/frontend` and `packages/backend`; the repo is now
  `apps/web` + `services/signaling` + `libs/protocol`. An AI assistant summarising the project today
  would repeat stale structure.
Fix: one canonical name, `sameAs` to X + GitHub, a real `/about`, and a README refresh.

### 4. No agent actions (Low)
WebMCP is not registered, so an agent browsing the site cannot start or join a transfer
programmatically; it can only read. That is acceptable for a consumer tool — but it means the
"send a file" workflow is invisible to agentic browsing. Watch this space; no action yet.

### 5. Markdown negotiation absent (Low)
`Accept: text/markdown` returns HTML. Serving a lightweight markdown version of the guide pages later
is cheap and makes them easier for answer engines to quote accurately.

## Search & Entity Grounding Check (WebSearch Proxy)

Method: six queries run through web search on 2026-12-12/13; this is a directional proxy, not a live
assistant transcript. Point-in-time; answers vary by model, session and location. Recheck 2027-01-12.

| Query | Type | AirDelivery appeared | What ranked instead | Factual issues observed |
| --- | --- | --- | --- | --- |
| `AirDelivery airdelivery.site peer to peer file sharing` | Brand | **Yes** (top) | Own site, GitHub, DEV.to, yashjangid.dev | `/guide/p2p-file-sharing` surfaced as result #1 but returns 404 |
| `"airdelivery" file transfer review` | Brand + review | **Yes** | Own site, GitHub, alternativeto, everydev | Legacy homepage copy ("your file transfer ticket") still in the index |
| `best way to send large files without uploading to cloud 2026` | Category | No | ShelbyAI, SpeedyShare, GetShared, Fastio, bishare | — |
| `webrtc file transfer browser p2p alternatives pairdrop localsend wormhole` | Category | No | PairDrop, LocalSend, Wormhole, DashBeam, Perkoon | — |
| `send files from phone to laptop without app or account` | Use case | No | FastShare, Relay, JustDrop, LocalSend, TransferWow | — |
| `airdrop alternative for windows and android browser` | Use case / commercial | No | SwiftClip, TransP2P, Foldr, Zippit, ClipGaint, PairDrop | — |

**Read:** the brand is known (and appears alongside credible open-source peers), but the product
does not exist for the queries that create new users. Six of six non-brand answers are owned by
pages with an H1 that matches the query and 1,000+ words of comparison or how-to content.

## Off-site entity consistency

| Platform | URL | Links to site | Name match | Facts status | Notes |
| --- | --- | --- | --- | --- | --- |
| X | https://x.com/imgochi | No profile link verified | Split (`imgochi` vs AirDelivery) | Aligned | Add the site to the profile link field |
| GitHub | https://github.com/yjid/airdelivery | Yes (README) | Exact | **Stale** | README describes the old `packages/*` layout; 26 stars |
| Personal blog | https://www.yashjangid.dev/blog/airdelivery-p2p-file-sharing | Yes | Exact | Aligned | Best existing E-E-A-T asset; not linked from the site |
| DEV.to | https://dev.to/gochistuff/…-1epm | Yes | Split ("Air Delivery") | Aligned | Oct 2024 launch post |
| AlternativeTo | https://alternativeto.net/software/air-delivery/about | Yes | Split ("Air Delivery") | Aligned | Category: file sharing |
| EveryDev.ai | https://www.everydev.ai/developers/yash-jangid | Yes | Exact | Aligned | Repeats "300K+ visitors"; a source for the on-page claim |

Contradictions to fix: brand spelling (AirDelivery vs Air Delivery), GitHub repository description
and README structure, and the stale legacy pages still in the search index.
