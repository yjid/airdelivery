# Backlinks and off-site authority — airdelivery.site

## Data collected

| Source | Metric | Value |
| --- | --- | --- |
| Common Crawl web graph (`cc-main-2026-sep-oct-nov`) | In crawl | yes |
| | PageRank estimate | 1.0047e-08 |
| | PageRank rank | 4,061,538 |
| | Harmonic centrality rank | 2,137,714 |
| | Hosts | 1 |
| Moz / Bing Webmaster | — | not configured (`backlinks_auth.py --check`), not collected |
| Google Search Console | — | not configured, not collected |

Verified referring URLs found during research (not a complete profile):

- `https://github.com/yjid/airdelivery` (repo README, header link on site)
- `https://www.yashjangid.dev/blog/airdelivery-p2p-file-sharing` (author's blog, long-form post)
- `https://dev.to/gochistuff/share-file-super-fast-easy-p2p-file-share-with-airdeliverysite-1epm`
- `https://alternativeto.net/software/air-delivery/about`
- `https://www.everydev.ai/developers/yash-jangid`

## Reading

A PageRank rank around 4.06M and a single-host neighbourhood is a **new-site profile**: a handful of
high-quality, relevant links (author blog, GitHub, directories) and almost no editorial links. That
is normal for a two-year-old open-source utility, and it is not the bottleneck right now — the site
has one indexable page. Authority spent on a 66-word app shell is wasted.

No toxic-link work is needed at this size. No disavow candidates were found in the sampled sources.

## Recommendations

1. **Earn links to content, not to the app.** The author's blog post is the only editorial asset.
   Publish the guide on the site and let the blog post link to it, then pitch it to the
   open-source/P2P roundups that already link PairDrop and LocalSend (awesome-selfhosted,
   selfh.st, r/selfhosted, Hacker News "Show HN").
2. **Fix the GitHub surface first.** The repo README is the most authoritative link the project
   controls. Update the structure section (`apps/web`, `services/signaling`, `libs/protocol`), the
   feature list, and add a "Website" field. Every directory that copies the README will then be
   accurate.
3. **Directories.** AlternativeTo and EveryDev are live; confirm both use the exact name
   "AirDelivery" and point to `https://airdelivery.site/`. Add Product Hunt launch and a
   "Show HN" post only after `/guide/p2p-file-sharing` exists.
4. **Author entity.** Link the author's blog from an `/about` page and add the blog + GitHub to
   `Organization.sameAs`. This is entity building, not link building, and it is what makes brand
   queries resolve to the right product.
5. **Re-measure in 90 days** with Moz or Bing credentials (or GSC Links) instead of Common Crawl:
   Common Crawl lags by a quarter and reports domain-level aggregates only.

## Limits

Common Crawl is quarterly and domain-level; it does not list individual referring pages or anchor
text. The URL list above came from research, not from a crawler-verified backlink index. Do not
treat the count as complete.
