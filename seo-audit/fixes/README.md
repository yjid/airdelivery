# Ready-to-Paste Fix Kit — airdelivery.site

Audit date: 2026-12-13 · Target: `apps/web` (Next.js App Router) on Vercel behind Cloudflare.

## Files

| File | Target | Impact |
| --- | --- | --- |
| `01-organization-schema.jsonld` | Replace the `Organization` + `WebSite` nodes in `apps/web/app/layout.tsx` | High |
| `02-software-application-schema.jsonld` | Replace the `SoftwareApplication` node in `apps/web/app/layout.tsx` | High |
| `03-robots.txt` | `apps/web/public/robots.txt` | Medium |
| `llms.txt` | `apps/web/public/llms.txt` (new) | Medium |
| `04-titles-and-descriptions.csv` | `metadata` exports per route | High |
| `05-copy-and-offsite.md` | Homepage sections, `/about`, `/terms`, off-site profiles | High |

## Deploy checklist

1. **Remove duplicate head tags.** In `apps/web/app/layout.tsx` delete the manual
   `<link rel="canonical">`, `<link rel="manifest">`, `<link rel="icon">` and `<meta charSet="utf-8">`
   elements. Next.js already emits each of them from the `metadata` export; the page currently
   ships two canonicals, two manifests, two favicons and two charset tags.
2. **Fix the 404 metadata.** The not-found route emits two `<title>` tags, a homepage canonical and
   both `noindex` and `index, follow`. Emit one title, `robots: { index: false, follow: false }`,
   and no canonical (or a self-canonical on the 404 URL).
3. **`/supporters` canonical.** `app/supporters/page.tsx` inherits the root `alternates.canonical`,
   so the page declares the homepage as canonical. Add
   `alternates: { canonical: 'https://airdelivery.site/supporters' }`, then add the URL to
   `public/sitemap.xml`. While the lists are empty ("0 listed", "No supporters yet"), consider
   `robots: { index: false }` until there are real names.
4. **Schema.** Replace the graph in `layout.tsx` with `01` + `02`. Delete the `HowTo` node
   (deprecated Sept 2023). Keep the `FAQPage` node only as-is; Google retired FAQ rich results for
   all sites on 2026-05-07, so it earns no SERP feature — it is not harmful, just inert.
5. **Description.** Swap the 182-character description for the one in `04-titles-and-descriptions.csv`.
6. **On-page content.** Move the How-it-works and FAQ copy out of the `hidden` nav dropdowns into
   real `<h2>`/`<h3>` sections (copy in `05-copy-and-offsite.md`).
7. **Restore or redirect.** `/guide/p2p-file-sharing` and `/why-ads` are 404 today but were indexed.
   Rebuild them, or add 301s to `/`.
8. **llms.txt.** Add `public/llms.txt` from this kit.
9. **Sitemap.** Replace the static one-URL sitemap with `app/sitemap.ts` listing `/`, `/supporters`,
   `/about`, `/terms`, `/guide/p2p-file-sharing` (and any new comparison pages).

## Verification

```bash
curl -sI https://airdelivery.site/flight/ABC123 | head -1        # 404 expected
curl -s https://airdelivery.site/nope | grep -c '<title>'        # 1 after the fix
curl -s https://airdelivery.site/nope | grep -o 'name="robots" content="[^"]*"'  # noindex only
curl -s https://airdelivery.site/supporters | grep -o 'rel="canonical" href="[^"]*"'
curl -s https://airdelivery.site/sitemap.xml | grep -c '<loc>'
```

Then run Rich Results Test on `/` and confirm: one `SoftwareApplication`, one `Organization`,
no `HowTo`, no duplicate canonical.

## TO CONFIRM (do not ship as facts until checked)

- Exact launch year (2024 is implied by the Oct 2024 DEV.to post — `foundingDate` was left out of
  the JSON-LD for that reason).
- Whether "300K+ people" means visitors, users or sessions, and the source that can be linked.
- The canonical X/GitHub handles to put in `sameAs` (the GitHub repo moved from `GochiStuff` to
  `yjid`; confirm the account URL that will not redirect).
- Whether `/guide/p2p-file-sharing` and `/why-ads` are being rebuilt or permanently retired.
- Legal entity name, if one should appear in `Organization`.
