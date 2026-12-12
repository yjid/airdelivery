# On-page SEO — airdelivery.site

Source: `page_checks.py` on the fetched HTML plus the rendered DOM.

## Facts

| Field | Value |
| --- | --- |
| Title | `AirDelivery — Direct, private file sharing` (42 chars, 1 tag) |
| Meta description | 182 chars (over the ~160 display heuristic) |
| H1 | `Drop files here` (1, in `<main>`) |
| H2 in `<main>` | 0 |
| Word count (`<main>`) | 66 |
| Title relevance | **0.0** |
| Description relevance | 0.33 |
| Canonical | `https://airdelivery.site` (×2 tags) |
| Meta robots | `index, follow` (plus a second conflicting tag on 404s) |
| Lang | `en` |
| Internal links | 13, of which 1 is a site page (`/supporters`); the rest are assets or GitHub/X |
| OG / Twitter | Complete: title, description, url, site_name, 1200×630 image, alt, `summary_large_image` |

## What works

- The title is a clean brand + value line with no stuffing; the description is specific and
  mentions the differentiator (direct when possible, encrypted relay when not).
- One H1 on the page, no heading-level skips, `lang="en"`, viewport present.
- Open Graph and Twitter cards are complete, including image dimensions and alt text.
- Anchor text is non-generic; no `http` links on HTTPS; no mixed content.

## Findings

### 1. H1 and title target nothing (High)
The only H1 is `Drop files here` — a drop-zone instruction, not a query. `title_relevance` is 0.0,
meaning the title and the page's own text share no meaningful terms. The page never states the
category phrase ("peer-to-peer file sharing", "send large files") in an H1 or H2.
Fix: keep the H1 as the product's voice, but add real sections with H2s — see
`fixes/05-copy-and-offsite.md`.

### 2. No heading structure for the content that exists (High)
The FAQ and "How it works" use styled `<p>`/`<span>`/`<summary>` elements inside nav dropdowns, with
no `<h2>`/`<h3>`. Google gets one H1 and no outline. The section titles ("How it works", "FAQ") are
`<p class="text-sm font-semibold">`.
Fix: render the same copy in `<main>` with `<h2>` per section and `<h3>` per step/question.

### 3. Meta description will truncate (Medium)
182 characters. The last clause ("Direct when possible, encrypted TURN relay when NAT gets in the
way") is the first thing lost.

### 4. Title omits the job to be done (Medium)
42 characters is short for the space available, and "Direct, private file sharing" is abstract next
to the queries this site wants ("send large files", "send files without uploading"). Proposed title
in `fixes/04-titles-and-descriptions.csv` is 50 characters.

### 5. No contextual internal linking (Medium)
The only internal page link is the footer's "Supporters". There is no hub, no related links, no
breadcrumb, and no path from the homepage to any explanatory URL. Once guide pages exist, link them
from the hero area and the FAQ answers with descriptive anchors.

### 6. `/supporters` declares the homepage as canonical (High)
Inherited from the root `alternates`, so the page is excluded from the index under its own URL while
still being linked and crawled. Fix before adding it to the sitemap.

### 7. Redundant meta keywords (Low)
The 20-term `keywords` array is emitted. Google ignores it; it only exposes the target list to
competitors. Harmless, optional to remove.

### 8. Above-the-fold proof is thin on mobile (Low)
Mobile shows the drop card, "Trusted by 300K+ people", two CTAs and a GitHub star line before any
explanation. There is no answer to "what happens to my files?" above the fold; the FAQ that answers
it is a dropdown at the bottom of the page.
