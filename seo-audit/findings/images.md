# Images — airdelivery.site

## Facts

| Image | Format | Size | Dimensions | Alt | Notes |
| --- | --- | --- | --- | --- | --- |
| Header logo | PNG via `next/image` | small, 1x/2x | 24×24 (32/48 srcset) | `AirDelivery` | width/height set |
| Buy me a coffee | PNG | 170×48 declared | 170×48 | `Buy me a coffee` | third-party brand asset |
| Author avatar | JPG via `next/image` | small | 32×32 (32/64) | `""` | decorative, inside a link with text |
| OG banner | PNG | **225,006 B** | 1200×630 | alt text present | single image for all pages |
| Schema logo | `.ico` | 48×48 | — | — | referenced by `Organization.logo` |

`page_checks.py`: 3 images, 0 missing alt, 1 empty alt, 0 missing dimensions, first image not lazy
(correct — it is above the fold).

## What works

- No layout shift from images: every `<img>` carries width/height or an aspect ratio.
- Responsive `srcset` via `next/image` for the logo and avatar; modern formats negotiated by the
  image optimizer.
- The empty alt on the avatar is correct: the adjacent text names the person.

## Findings

### 1. `Organization.logo` is a favicon, not a logo (High, schema overlap)
The JSON-LD logo is `https://airdelivery.site/favicon.ico` (48×48 `.ico`), while the site's real
logo is `/icons/512.png` (used as the `WebSite` logo). Search and knowledge panels prefer a stable,
square raster logo ≥112×112.
Fix: point both at `/icons/512.png`; keep the favicon for the browser tab only.

### 2. One OG image for every URL (Medium)
`/supporters` and the 404 page reuse the homepage's `og-banner.png`. Once guide and comparison pages
exist, each needs its own 1200×630 image with the page title on it, or social shares of those pages
will look identical.
Fix: per-route `openGraph.images` (and `twitter.images`).

### 3. OG banner is a 225 KB PNG (Low)
Within spec (1200×630, well under the 300 KB–1 MB limits most platforms accept) but compressible.
A quantized PNG or a high-quality JPEG at ~100–140 KB keeps the same pixels and shaves ~40% off the
social-preview fetch. Do not switch to WebP for OG: some crawlers still do not render it.

### 4. No image sitemap or image alt strategy for content (Low)
Not needed today: there are no content images. When the guide pages land, add descriptive file
names, alt text that describes the diagram, and (optionally) an image sitemap for the illustrations.

### 5. Decorative shader background is code, not an image (Info)
The hero background is a WebGL shader (`paper shaders`). It costs no image bytes but does cost
JavaScript and fails without WebGL — see the performance finding. A static, pre-rendered gradient
image would be cheaper on low-end Android.
