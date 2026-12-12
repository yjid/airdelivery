# Structured data — airdelivery.site

One JSON-LD block, `@graph` with 5 nodes: `WebSite`, `Organization`, `SoftwareApplication`,
`FAQPage` (6 questions), `HowTo` (3 steps). Parsed cleanly (`jsonld_invalid: 0`).

## What works

- The graph is well-formed, uses `@id` references (`publisher` → `#organization`), and every claim
  in it matches the visible page (free, no upload, browser-based).
- `SoftwareApplication` has `offers.price = 0` — correct, and no fake `aggregateRating`.
- FAQ answers in schema are the same text users see, not hidden keyword copy.

## Findings

### 1. `HowTo` is deprecated (Medium)
`HowTo` rich results were retired by Google in Sept 2023. The node adds bytes and no eligibility.
Delete it from `app/layout.tsx`; the steps still belong in the page as normal HTML.

### 2. `FAQPage` no longer earns a rich result (Info)
Google retired FAQ rich results for all sites on 2026-05-07. Keeping the markup is harmless and it
is still inside the page's content, but it should not be counted as an SEO win, and adding more
FAQPage markup will not produce a SERP feature. Do not remove it; do not invest in it either. For
genuine user-to-user Q&A use `QAPage`.

### 3. `Organization.logo` points at a favicon (High)
`"logo": {"url": "https://airdelivery.site/favicon.ico"}` — a 48×48 `.ico`. `WebSite.logo` uses
`icons/192.png` while `Organization` uses the favicon, so the graph is internally inconsistent.
Google's logo guidance wants a crawlable raster image (≥112×112, square-ish, on a stable URL).
Fix: use `/icons/512.png` for both, with `width`/`height`, as in `fixes/01-organization-schema.jsonld`.

### 4. The entity graph is thin (Medium)
`Organization.sameAs` has a single entry (`https://x.com/imgochi`). The GitHub repo, the author's
site and the blog post that describes the project are not connected. That weakens entity resolution
for both Google and AI assistants — exactly the surfaces that decide whether "AirDelivery" is a
recognised product or an unknown string.
Fix: add verified `sameAs` (GitHub, author site) and a `founder` Person; do not add profiles that do
not resolve.

### 5. `SoftwareApplication` is missing the fields that describe the product (Medium)
No `featureList`, `screenshot`, `applicationSubCategory`, `isAccessibleForFree`, `publisher` or
`softwareVersion`. `operatingSystem: "All"` is vague; the real requirement is a modern browser with
WebRTC. Replace with `fixes/02-software-application-schema.jsonld`.

### 6. No page-level type (Low)
There is no `WebPage` node tying `/supporters` to the site, and the same graph is injected on every
route including 404s. Consider a per-route graph: `WebPage` for `/supporters`, `Article`/`TechArticle`
for future guides, and no JSON-LD at all on the 404 route.

## Validation

After the fix, run the Rich Results Test and Schema Markup Validator on `/` and confirm:
one `Organization`, one `WebSite`, one `SoftwareApplication`, zero `HowTo`, and a 512×512 logo URL
that returns 200 `image/png`.
