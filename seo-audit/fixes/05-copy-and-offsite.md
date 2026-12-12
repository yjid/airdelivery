# Copy and off-site edits

## 1. Homepage: add on-page content (currently only in nav dropdowns)

The homepage's only crawlable body copy is 66 words inside `<main>`; the FAQ and the three-step
explanation live in `hidden` nav dropdowns (`components/header.tsx`). Keep the dropdowns for UX
and render the same content on the page as real sections.

### Proposed section under the drop card

```html
<section aria-labelledby="how-it-works-heading" class="...">
  <h2 id="how-it-works-heading">How AirDelivery sends files</h2>
  <ol>
    <li><h3>Open AirDelivery on both devices</h3>
      <p>No account and no install. Any modern browser with WebRTC support works.</p></li>
    <li><h3>Share the four-character code, link or QR</h3>
      <p>On the same network, tap the other device in Fast connect instead of typing a code.</p></li>
    <li><h3>Send the files</h3>
      <p>Files stream directly to the other device over an encrypted WebRTC data channel. The server
      only introduces the two browsers; it never receives the file names or the bytes.</p></li>
  </ol>
</section>
```

### Proposed FAQ section (same Q&A as the dropdown, rendered as `<h2>` + `<h3>`)

```html
<section aria-labelledby="faq-heading">
  <h2 id="faq-heading">Frequently asked questions</h2>
  <h3>Do my files get uploaded to a server?</h3>
  <p>No. AirDelivery sends bytes directly between the two browsers over an encrypted WebRTC data
  channel. The signaling server only exchanges connection details; it never receives file names or
  file contents. If a direct path is impossible, an encrypted TURN relay carries ciphertext.</p>
  <!-- repeat for the remaining five questions -->
</section>
```

### Supporting line for the hero (keep the H1)

```text
<h1>Drop files here</h1>
<p>Send files and folders directly between devices — encrypted, with no upload and no size limit.</p>
```

Rationale: "Drop files here" is app UI, not a search phrase. Keep it as the H1 for product
consistency, but the supporting copy must carry the intent ("send files directly", "peer-to-peer",
"no upload").

## 2. Restore the removed guide

`/guide/p2p-file-sharing` was live (Wayback capture 2025-09-26) and still appears in web results,
but returns HTTP 404 with the homepage's title and canonical. Rebuild it from the archived outline
and link it from the homepage and footer. If it will not be rebuilt within a week, 301 it to `/`
so the indexed URL stops resolving to a soft 404.

`/why-ads` (captured 2025-07-16) is in the same state. Decide: rebuild as a trust page or 301.

## 3. Fix the trust surface

- The footer "Terms" button opens a modal (`components/terms.tsx`), so there is no `/terms` URL to
  link, cite or crawl. Publish `/terms` and `/privacy` as real pages and keep the modal as a shortcut.
- Add an `/about` page: who builds AirDelivery, why it exists, how it is funded, what the server
  does and does not see. Link the author profile, GitHub repo and X account.
- "Trusted by 300K+ people" is an unsourced claim on the page. Either link it to the source of the
  number (a public post or analytics screenshot) or soften it to a verifiable statement.

## 4. Off-site profile edits

| Surface | Current | Change |
| --- | --- | --- |
| GitHub `yjid/airdelivery` | Repo description mentions P2P; README still documents `packages/frontend` / `packages/backend` | Set the Website field to `https://airdelivery.site`; update README structure to `apps/web`, `services/signaling`, `libs/protocol`; add the live link near the top |
| X `@imgochi` | Personal | Add `airdelivery.site` to the profile link field; keep the pinned post linking the site |
| yashjangid.dev blog post | Links to the site | Add `rel="noopener"`-safe contextual links to the restored guide and `/about` |
| DEV.to post | Links to the site | Update with the current feature set (folders, Fast connect, encrypted relay) |
| alternativeto.net listing | Exists | Confirm name is exactly "AirDelivery", category "File Transfer", and the description matches the homepage |
| everydev.ai profile | Cites 20K+ first-month users, 300K+ visitors | Ask for a link to `https://airdelivery.site` and to the GitHub repo |

Do not add new off-site listings until the homepage and `/about` exist: a directory link that lands
on a 66-word app shell wastes the citation.
