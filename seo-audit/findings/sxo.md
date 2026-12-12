# Search experience (SXO) — airdelivery.site

## Page-type and intent check

| Query the site wants | What the SERP rewards | What AirDelivery serves | Verdict |
| --- | --- | --- | --- |
| send large files (no upload) | Listicles, 1,500–3,000 word guides, comparison tables | A drop zone + 66 words | Mismatch |
| airdrop alternative for windows | "Best X alternatives" posts with 6–10 tools and a table | One product page, no comparison | Mismatch |
| p2p file sharing / webrtc file transfer | Explainers with diagrams, "how it works", FAQ | One line in a hidden nav dropdown | Mismatch |
| transfer files phone to laptop | Step-by-step how-to with screenshots | An app that assumes both devices are already paired | Partial |
| AirDelivery (brand) | The product itself | The product itself | Match |

The homepage is a **transactional app page** being asked to do **informational and commercial**
jobs. Brand queries are served; discovery queries are not. This is the single structural reason the
site has one ranking page.

## SERP features and question signals

- The category SERPs are full of **list-style comparison tables** and **FAQ blocks**. Being absent
  from them means being absent from AI Overviews assembled from them.
- Every top result repeats the same objection set: both devices must stay online, no resume on a
  dropped connection, corporate networks block P2P. AirDelivery answers two of the three on the
  page (tab close, relay) and never addresses resume.
- The strongest informational hook the product has — "the server never sees your file names or
  bytes" — is buried in an FAQ dropdown, not in a headline or a diagram.

## Personas and scoring (1–5, 5 = best served today)

| Persona | Job to be done | Score | Why |
| --- | --- | --- | --- |
| Phone → laptop mover | Move 40 photos without a cable | 3 | Fast when it works; no explanation of what to do on the second device beyond a code |
| Privacy-conscious sender | Send a contract without a cloud copy | 3 | The promise is there; the proof (server role, relay, logs) is in a dropdown |
| Creator sending a large video | 4 GB file, needs to know it will not fail | 2 | No "resume" answer, no size/throughput expectations before starting |
| Developer comparing tools | PairDrop vs AirDelivery vs Wormhole | 1 | No comparison page, no feature table |
| Locked-down corporate user | No install, maybe no direct path | 2 | Relay behaviour is explained only after a connection exists |
| Open-source enthusiast | Verify the claim, find the repo | 3 | GitHub is in the header/footer, but not in an About/trust page |

## Recommendations

1. Give each persona one URL: `/guide/phone-to-laptop`, `/guide/send-large-files`,
   `/guide/is-p2p-safe`, `/alternatives/airdrop`, `/vs/pairdrop`.
2. Put the trust model in the first screen's supporting copy ("the server only introduces the two
   browsers"), then prove it in an About page.
3. Add a comparison table to every "alternatives" page — the SERP format is the table.
4. Answer the three objections (both tabs open, dropped connection, corporate network/relay) on the
   page, not only in the FAQ dropdown.
