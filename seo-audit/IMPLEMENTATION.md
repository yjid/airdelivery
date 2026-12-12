# SEO implementation log — 2026-12-13

All items below are live in the code and verified against a local production build
(`next build` + `next start`). The existing app UI is unchanged; the only addition to existing
surfaces is two footer links (Guides, About). New pages reuse the existing design language.

## Content pages shipped

| Route | Type | Main-content words | Structured data | Targets |
| --- | --- | --- | --- | --- |
| `/guide/p2p-file-sharing` | Pillar guide | 1,471 | `TechArticle` + `BreadcrumbList` | p2p file sharing, send files without uploading |
| `/guide/send-large-files` | Guide | 1,022 | `TechArticle` + `BreadcrumbList` | send large files, how to send a 10 GB file |
| `/alternatives/airdrop` | Comparison | 1,036 | `TechArticle` + `BreadcrumbList` | airdrop alternative for windows/android |
| `/alternatives/we-transfer` | Comparison | 757 | `TechArticle` + `BreadcrumbList` | wetransfer alternative no sign up |
| `/vs/pairdrop` | Competitor comparison | 622 | `TechArticle` + `BreadcrumbList` | pairdrop alternative |
| `/about` | Trust page | 434 | `Organization` + `WebPage` + `BreadcrumbList` | brand entity, E-E-A-T |
| `/terms` | Legal | 479 | `WebPage` + `BreadcrumbList` | trust surface, legal link |
| `/privacy` | Legal | 551 | `WebPage` + `BreadcrumbList` | trust surface, "what the server sees" |

Every page: one H1, no heading-level skips, self-canonical, ≤160-char description, Open Graph +
Twitter card, breadcrumbs, related-reading links, a CTA back to the app, and links to the other
pages. `page_checks.py` reports **zero findings** on all eight.

Navigation: footer links **Privacy**, **Guides** and **About** on desktop and mobile; the Terms modal
now links to the full `/terms` and `/privacy` pages. The guide links to the large-file guide, the
two comparison pages and the PairDrop comparison; those link back.

## What changed

| File | Change |
| --- | --- |
| `apps/web/app/layout.tsx` | Removed the manual canonical / manifest / icon / charset / author tags and the `<meta itemProp="image">`; removed `keywords`, `robots` and root `alternates`; removed the JSON-LD graph; new title/description/OG/Twitter; removed the unused Google Fonts preconnects (fonts are self-hosted by `next/font`) |
| `apps/web/lib/schema.ts` (new) | Single source for JSON-LD: `Organization` (512 px logo, founder, contact, `sameAs` X + GitHub), `WebSite`, `SoftwareApplication` (feature list, free offer, publisher), `FAQPage`; `TechArticle`, `WebPage`, `BreadcrumbList` helpers |
| `apps/web/components/content/article.tsx` (new) | Shared article shell, breadcrumbs, section, callout, comparison table, FAQ, CTA and related-links components |
| `apps/web/app/page.tsx` | Homepage title + `alternates.canonical`; renders the homepage graph |
| `apps/web/app/supporters/page.tsx` | Self-canonical, new description, per-page Open Graph, `WebPage` JSON-LD |
| `apps/web/app/guide/p2p-file-sharing/page.tsx` (new) | Restores the URL that was indexed and 404ing |
| `apps/web/app/guide/send-large-files/page.tsx` (new) | Large-file guide with speed table and failure modes |
| `apps/web/app/alternatives/airdrop/page.tsx` (new) | AirDrop alternatives comparison |
| `apps/web/app/alternatives/we-transfer/page.tsx` (new) | WeTransfer alternatives comparison |
| `apps/web/app/vs/pairdrop/page.tsx` (new) | AirDelivery vs PairDrop comparison |
| `apps/web/app/about/page.tsx` (new) | Trust / entity page |
| `apps/web/app/terms/page.tsx` (new) | Full terms, replacing the modal-only version |
| `apps/web/app/privacy/page.tsx` (new) | Privacy policy grounded in the actual signaling/relay/analytics behaviour |
| `apps/web/app/sitemap.ts` (new) | Generated sitemap: 10 URLs |
| `apps/web/public/sitemap.xml` | Deleted (replaced by the route) |
| `apps/web/public/robots.txt` | Explicit `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`, `Applebot-Extended` groups (all allowed); Content-Signal line |
| `apps/web/public/llms.txt` (new) | 200 `text/plain` site summary with pages, facts and contact |
| `apps/web/next.config.ts` | 307 redirects for `/why-ads` and legacy `/flight/:code` (the guide redirect was removed once the page shipped) |
| `apps/web/components/footer.tsx` | Added Privacy, Guides + About links (desktop and mobile footer rows) |
| `apps/web/components/terms.tsx` | Modal now links to the full `/terms` and `/privacy` pages |
| `apps/web/app/globals.css` | Default dark surface on `html` (no white flash), staged boot animations (header/footer) and a fading boot veil instead of hiding `<main>` |
| `apps/web/components/ThemeToggle.tsx` | Dark is the default when no preference is stored; toggling writes `dark`/`light` classes and `color-scheme` |
| `apps/web/components/drop/dither-background.tsx` | Starts in the current theme (reads the `dark` class) instead of assuming light |

## Theme and first load

- **Default is dark.** A tiny inline script in `<head>` applies the theme class before the
  first paint, so there is no light flash. A stored `light` preference is respected on reload.
- **Smooth entrance, no LCP cost.** The header slides down (560 ms), the footer rises (560 ms,
  140 ms delay), and a full-page veil fades out over 720 ms. `<main>` is never hidden from the paint
  timeline: measured LCP is **116 ms** with animations vs 56 ms with reduced motion (Playwright,
  mobile viewport), and the veil is `pointer-events: none`.
- **Reduced motion** disables the header, footer, workspace and veil animations.
- The veil lives in the root layout, so it runs once per hard load — not on client-side navigation.

### Why titles moved out of the root layout

Next.js rendered the layout's default title **and** the built-in 404 title, producing two `<title>`
tags on every 404. The root layout no longer emits a title; each route sets its full title, so the
404 keeps only the built-in one.

## Verification (local production build)

| Check | Before | After |
| --- | --- | --- |
| `<title>` on `/` | 1 | 1 |
| `rel="canonical"` on `/` | 2 | **1** |
| `rel="manifest"` / `charset` / author meta | 2 / 2 / 2 | **1 / 1 / 1** |
| Canonical on `/supporters` | `https://airdelivery.site` (homepage) | **`https://airdelivery.site/supporters`** |
| 404 status | 404 | 404 |
| 404 `<title>` count | 2 | **1** |
| 404 robots | `noindex` + `index, follow` | **`noindex` only** |
| 404 canonical | homepage canonical | **none** |
| Schema nodes on `/` | WebSite, Organization, SoftwareApplication, FAQPage, **HowTo** | Organization, WebSite, SoftwareApplication, FAQPage (**no HowTo**) |
| `Organization.logo` | `favicon.ico` 48×48 | **`/icons/512.png` 512×512** |
| Meta description | 182 chars | **152 chars** |
| Sitemap URLs | 1 | **10** |
| `/llms.txt` | 404 | **200 `text/plain`** |
| Removed URLs | 404 | **307 to `/`** (except the guide, now 200) |
| Indexable content pages | 1 | **9** |
| Build / TypeScript | — | pass |
| ESLint + Prettier on changed files | — | pass |

Lighthouse on `/guide/p2p-file-sharing` (local production build, desktop preset):
performance **91**, accessibility **96**, best-practices **92**, SEO **100**, CLS 0.
Mobile layout checked at 390×844: no horizontal overflow, content scrolls inside `<main>`.

## Not done (needs product/content decisions or credentials)

1. **Legal review** — `/terms` and `/privacy` are written from the product's actual behaviour (authored
   by an engineer, not a lawyer). Have them reviewed before treating them as final; the terms avoid
   inventing a jurisdiction or governing-law clause.
2. **On-page content on `/`** — moving the FAQ / how-it-works copy out of the hidden nav dropdowns
   into `<main>` sections changes the homepage layout; copy is ready in
   `seo-audit/fixes/05-copy-and-offsite.md`.
3. **Performance** — lazy-loading the shader and QR/WebRTC panels (152 KiB unused JS), and enabling
   HTML edge caching in Cloudflare. Both are deployment/runtime changes, not metadata.
4. **Foundation checks** — GSC verification, CrUX access, Rich Results Test on the deployed build.
5. **Off-site** — GitHub README structure + website field, X profile link, directory names.

## Re-run the audit

```bash
# after deploying
curl -s https://airdelivery.site/ | grep -c 'rel="canonical"'   # 1
curl -s https://airdelivery.site/nope | grep -c '<title>'       # 1
curl -s https://airdelivery.site/sitemap.xml | grep -c '<loc>'  # 2+
```

Full recheck protocol: `seo-audit/ACTION-PLAN.md`, target date **2027-01-12**.
