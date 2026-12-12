# AirDelivery — SEO Action Plan

Audit 2026-12-13 · Recheck 2027-01-12 · Health score 57/100
Ordered by what unblocks the most, not by category.

---

## Quick Wins — Days 1–7

### 1. Remove duplicate head tags
- **Priority:** High · **Surface:** Codebase/CMS · **Effort:** Low (~30 min)
- **Unblocks:** Clean canonical signals for every route; removes the "which canonical?" ambiguity
- **Verify / falsify:** `curl -s https://airdelivery.site/ | grep -c 'rel="canonical"'` → `1`. If 2, the manual tag is still in `layout.tsx`.
- **Leading indicator:** one canonical/title/robots tag per route in the rendered HTML.

### 2. Fix the 404 page metadata
- **Priority:** High · **Surface:** Codebase/CMS · **Effort:** Low
- **Unblocks:** Removes duplicate-content metadata on every mistyped URL
- **Verify / falsify:** `curl -s https://airdelivery.site/nope | grep -c '<title>'` → `1`; robots shows `noindex` only.
- **Leading indicator:** no `index, follow` on any 404 response.

### 3. Self-canonical `/supporters` + sitemap (or noindex while empty)
- **Priority:** High · **Surface:** Codebase/CMS · **Effort:** Low
- **Unblocks:** Either the page can rank as its own URL, or it stops being a thin page in the index
- **Verify / falsify:** canonical on `/supporters` equals its own URL and the URL appears in `sitemap.xml`; or `noindex` is present.
- **Leading indicator:** GSC "Page with redirect/excluded" reason changes from "alternate page with proper canonical" to indexed/noindex.

### 4. Schema corrections
- **Priority:** High · **Surface:** Codebase/CMS · **Effort:** Low
- **Unblocks:** Valid entity data for knowledge panels and AI answers
- **Verify / falsify:** Rich Results Test shows no `HowTo`; both logo URLs are 512×512 PNGs returning 200.
- **Leading indicator:** logo and sameAs resolve; zero schema errors in GSC "Enhancements".

### 5. Restore or 301 the two removed URLs
- **Priority:** High · **Surface:** Codebase/CMS · **Effort:** Medium (rebuild) / Low (301)
- **Unblocks:** The biggest existing content asset and the stale SERP entry
- **Verify / falsify:** `/guide/p2p-file-sharing` returns 200 with a unique H1, or 301 to a relevant page. If it still 404s in 30 days, the stale result persists.
- **Leading indicator:** the brand SERP stops linking to a 404.

### 6. Publish `llms.txt`
- **Priority:** Medium · **Surface:** Codebase/CMS · **Effort:** Low
- **Unblocks:** Accurate machine-readable summary for answer engines
- **Verify / falsify:** `curl -sI https://airdelivery.site/llms.txt` → 200 `text/plain`.
- **Leading indicator:** assistants describe the product correctly when asked.

### 7. Trim the meta description and align the title
- **Priority:** Medium · **Surface:** Codebase/CMS · **Effort:** Low
- **Unblocks:** Full description shown in results; title carries the job to be done
- **Verify / falsify:** description 120–160 chars; `page_checks` title relevance > 0.
- **Leading indicator:** CTR on brand + category impressions in GSC (needs GSC access).

### 8. Move the FAQ and how-it-works copy on-page
- **Priority:** High · **Surface:** Codebase/CMS · **Effort:** Medium
- **Unblocks:** Every other content action; gives the homepage an actual outline
- **Verify / falsify:** rendered `<main>` text > 500 words with ≥ 3 H2s. If word count stays at 66, the sections were not rendered server-side.
- **Leading indicator:** homepage starts appearing for long-tail questions in GSC.

---

## Strategic Investments — Weeks 2–8

### 9. Publish the P2P pillar guide
- **Priority:** Critical · **Surface:** Codebase/CMS · **Effort:** High
- **Depends on:** #8 (on-page structure), #5 (URL decision)
- **Unblocks:** The entire informational cluster and AI citation surface
- **Verify / falsify:** the page ranks in the top 50 for "p2p file sharing" within 60 days; if not, check indexation and internal links before writing more.
- **Leading indicator:** first non-brand impressions in GSC.

### 10. Publish `/guide/send-large-files` and `/guide/phone-to-laptop`
- **Priority:** High · **Surface:** Codebase/CMS · **Effort:** Medium
- **Depends on:** #9
- **Unblocks:** The two highest-intent use-case queries
- **Verify / falsify:** each page gets impressions within 45 days; otherwise the H1 does not match the query.
- **Leading indicator:** average position improving week over week for the target phrase.

### 11. Publish the commercial comparison pages
- **Priority:** Critical · **Surface:** Codebase/CMS · **Effort:** High
- **Depends on:** #10
- **Unblocks:** Bottom-of-funnel demand currently owned entirely by competitors
- **Verify / falsify:** `/alternatives/airdrop` and `/vs/pairdrop` receive any organic clicks in 60 days; a zero means the pages are not linked or not indexed.
- **Leading indicator:** impressions for "pairdrop alternative" and "airdrop alternative windows".

### 12. Publish `/about`, `/terms`, `/privacy`
- **Priority:** High · **Surface:** Codebase/CMS · **Effort:** Low–Medium
- **Unblocks:** E-E-A-T, legal surface, and a destination for off-site citations
- **Verify / falsify:** all three return 200 and are footer-linked. If Terms stays a modal, the trust gap remains.
- **Leading indicator:** `/about` acquires external links; Knowledge Panel entity matches.

### 13. Refresh the GitHub surface and directories
- **Priority:** High · **Surface:** Off-Site Accounts · **Effort:** Low
- **Depends on:** #12
- **Unblocks:** The strongest link the project controls, and every directory that copies the README
- **Verify / falsify:** repo README shows `apps/web` / `services/signaling` / `libs/protocol` and the website field points to the site.
- **Leading indicator:** referrals from GitHub in analytics.

### 14. Reduce first-load JS and fix mobile LCP
- **Priority:** Medium · **Surface:** Codebase/CMS · **Effort:** Medium
- **Unblocks:** Better mobile UX and a stronger Core Web Vitals signal
- **Verify / falsify:** repeat Lighthouse mobile runs show LCP < 2.5 s, SI < 3.4 s, unused JS < 50 KiB. If LCP stays at 2.7 s after font work, the shader/hydration is the cause.
- **Leading indicator:** CrUX p75 LCP once enough traffic is measured.

### 15. Single-edge HTML caching
- **Priority:** Medium · **Surface:** Hosting/DNS · **Effort:** Medium
- **Unblocks:** Warm TTFB < 0.5 s and a stable cold path
- **Verify / falsify:** five curl runs all under 0.5 s with a cache HIT at the edge that serves HTML.
- **Leading indicator:** lower p75 TTFB in CrUX; fewer 5xx/latency spikes.

---

## Dependency Graph (what unblocks what)

```
#1 #2 #3 #4  →  clean technical signals
#8           →  homepage outline
#8 + #5      →  #9 pillar guide
#9           →  #10 use-case guides → #11 comparison pages
#12          →  #13 off-site refresh → link acquisition
#14 #15      →  performance headroom
```

## 30-Day Recheck Protocol — 2027-01-12

1. **Technical**
   - `curl -s https://airdelivery.site/ | grep -c 'rel="canonical"'` → 1
   - `curl -s https://airdelivery.site/nope | grep -c '<title>'` → 1
   - `curl -s https://airdelivery.site/robots.txt` contains the sitemap and no accidental blocks
   - `curl -s https://airdelivery.site/sitemap.xml | grep -c '<loc>'` equals the number of indexable routes
2. **Indexation**
   - GSC URL Inspection on `/`, `/supporters` and the restored guide
   - Confirm the 404 SERP entry for `/guide/p2p-file-sharing` is gone or resolves
3. **Assistant grounding (same six queries)**
   - Brand ×2: site still appears; no dead URL in the answer
   - Category ×2 and use-case ×2: record whether `airdelivery.site` appears at all
   - Success threshold: ≥ 1 of 4 non-brand queries surfaces the site
4. **Performance**
   - Lighthouse mobile ×3: LCP < 2.5 s, SI < 3.4 s, unused JS < 50 KiB
   - CrUX/PSI p75 once available: LCP < 2.5 s, INP < 200 ms, CLS < 0.1
5. **Schema**
   - Rich Results Test: Organization, WebSite, SoftwareApplication valid; HowTo absent
6. **Content**
   - Count indexable URLs: target ≥ 6 (from 1)
   - Confirm `/about`, `/terms`, `/privacy` are live and linked

If the six grounding queries still return zero non-brand appearances after 30 days, do not write more
pages: check indexation and internal linking first, and verify the new pages have unique H1s and
answer-first openings.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Built by agricidaniel. Join the AI Marketing Hub community
🆓 Free  → https://www.skool.com/ai-marketing-hub
⚡ Pro   → https://www.skool.com/ai-marketing-hub-pro
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
