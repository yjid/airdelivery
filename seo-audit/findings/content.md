# Content quality & E-E-A-T — airdelivery.site

## Measured

| Page | Main-content words (`<main>`) | H2 in main | Total HTML words | Indexable |
| --- | --- | --- | --- | --- |
| `/` | **66** | **0** | ~1,340 (includes hidden nav/FAQ) | yes |
| `/supporters` | ~62 | 2 | ~1,690 | canonical → `/` |

`content_quality.py` on the homepage HTML: overall 91/100, information density 1.0, no AI patterns,
but flagged `repetitive` (58). The prose is clear and honest; there is simply very little of it and
the useful parts are hidden.

## What works

- Specific, non-marketing answers in the FAQ: it explains the signaling server's role, the TURN
  relay, OPFS/memory limits, and what happens when the tab closes.
- Product claims match the code and README (256 KB frames, DTLS, no server-side storage).
- Named author (`Yash Jangid`, `@imgochi`) in metadata and a real X profile.
- No AI filler, no keyword stuffing, no hidden text, and no prompt-injection style content.

## Findings

### 1. The homepage is an app shell, not a landing page (Critical)
`<main>` contains 66 words: "Fast connect", "No other device found", "Drop files here", one
sub-headline, "Trusted by 300K+ people" and three buttons. Everything that explains or sells the
product — the three steps and six FAQs — is inside `hidden` nav dropdowns in
`components/header.tsx` (`<div hidden={open !== 'faq'}>`). Hidden, repeated-in-nav content is
treated as boilerplate; it is not a substitute for page content.
No query in the audit's keyword set can be answered by this page.

### 2. No support content at all (Critical)
The site is one URL. There is no `/about`, no `/how-it-works`, no `/guide/*`, no comparison page, no
blog, no changelog, no terms or privacy URL (Terms is a modal), and no author page. For a
privacy-sensitive file transfer product, that removes every surface that could rank, be cited by an
AI assistant, or prove experience. Competitors in the same SERP (PairDrop, LocalSend, ToFile,
Wormhole, SpeedyShare) all publish guides and comparison pages.

### 3. Removed pages that were already indexed (High)
`/guide/p2p-file-sharing` — an "Ultimate Guide to P2P File Sharing" — was live in Sept 2025 and
still ranks for brand queries, but now returns 404. `/why-ads` is in the same state. The content
already existed; it was deleted, not replaced.

### 4. Trust claims are unsourced (High)
"Trusted by 300K+ people" is a bare claim with no link, date or definition (visitors? users?
sessions?). A third-party profile (everydev.ai) repeats "20K+ users in its first month and 300K+
visitors", so the number is probably defensible — but on the page it reads as unverifiable social
proof, and E-E-A-T raters are told to discount unsupported claims.

### 5. No author or organisation transparency (High)
`Organization` schema has one `sameAs` (X). The site never says who runs it, where the code lives,
how it is funded, or what the signaling server logs. The GitHub repo (26 stars, GPL-3.0) and the
author's blog exist but are not linked from an About page. For a tool whose pitch is "your files
never touch our server", explaining the trust model is the content.

### 6. The "rename" banner undermines the product (Medium)
A top-of-page banner reads "Looking for a new name for this site. Got an idea? Ping me on X." It is
the first text on the page, above the H1. It signals an unfinished product and competes with the
value proposition. Keep the request, move it to the footer or a dedicated post.

### 7. Supporters page is empty and indexable-in-name-only (Medium)
"Supporters 0 listed · No supporters yet · Sponsors 0 listed". Publish it when there are names, or
`noindex` it until then; an empty social-proof page is worse than no page.

## What content to build (in priority order)

1. `/guide/p2p-file-sharing` — restore and expand the removed guide (2,000+ words, H2 per question,
   link to the app with anchor text).
2. `/guide/send-large-files` — "how to send a 10 GB file without uploading it".
3. `/alternatives/airdrop` and `/alternatives/we-transfer` — comparison pages with a real table.
4. `/vs/pairdrop` — direct competitor comparison.
5. `/about` — who, why, trust model, funding, source code.
6. `/terms` + `/privacy` — real URLs, linked in the footer.

Each page: one H1 matching the query, H2/H3 structure, an answer-first paragraph in the first 60
words, internal links to `/` with descriptive anchors, and one JSON-LD type that matches the page
(`Article`/`TechArticle` for guides, `WebPage` for comparisons).
