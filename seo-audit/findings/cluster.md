# Keyword opportunities and content cluster — airdelivery.site

Data source: `keyword_discover.py` on the crawl corpus (on-site n-grams, autocomplete disabled) plus
the zero-paid-tool WebSearch fallback. **Search volume, difficulty score and position are
unmeasured (`null`)**; difficulty and opportunity below are qualitative, inferred from what ranks.
No keywords were sent to Google/DuckDuckGo autocomplete.

## Keyword opportunity table

| # | Keyword | Cluster | Intent | Est. difficulty | Opportunity | Current ranking | Action | Target URL |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | send large files | Large-file transfer | Commercial | High | High | Not in top 10 (WebSearch) | Create dedicated page | /guide/send-large-files |
| 2 | send files without uploading | Privacy | Informational | Medium | High | Not in top 10 | Create dedicated page | /guide/p2p-file-sharing |
| 3 | p2p file sharing | Core category | Informational | High | High | Not in top 10 | Restore + expand | /guide/p2p-file-sharing |
| 4 | webrtc file transfer | Core category | Informational | Medium | Medium | Not in top 10 | Create dedicated page | /guide/webrtc-file-transfer |
| 5 | airdrop alternative for windows | Alternatives | Commercial | High | High | Not in top 10 | Create dedicated page | /alternatives/airdrop |
| 6 | wetransfer alternative no sign up | Alternatives | Commercial | High | High | Not in top 10 | Create dedicated page | /alternatives/we-transfer |
| 7 | pairdrop alternative | Competitor | Commercial | Medium | Medium | Not in top 10 | Create comparison | /vs/pairdrop |
| 8 | send files from phone to laptop | Use case | Informational | High | High | Not in top 10 | Create dedicated page | /guide/phone-to-laptop |
| 9 | file transfer without cloud | Privacy | Commercial | Medium | Medium | Not in top 10 | Create dedicated page | /guide/p2p-file-sharing |
| 10 | send files without sign up | Core category | Commercial | Medium | Medium | Not in top 10 | Optimize homepage | / |
| 11 | free file transfer no size limit | Core category | Commercial | Medium | High | Not in top 10 | Optimize homepage | / |
| 12 | secure file transfer in browser | Privacy | Commercial | Medium | Medium | Not in top 10 | Create dedicated page | /guide/encrypted-file-transfer |
| 13 | how to send a 10gb file | Large-file transfer | Informational | Medium | Medium | Not in top 10 | Create dedicated page | /guide/send-large-files |
| 14 | direct file transfer between devices | Core category | Informational | Low | Medium | Not in top 10 | Create dedicated page | /guide/p2p-file-sharing |
| 15 | is p2p file sharing safe | Trust | Informational | Low | Medium | Not in top 10 | Create dedicated page | /guide/is-p2p-safe |
| 16 | airdrop for android | Alternatives | Commercial | High | Medium | Not in top 10 | Create dedicated page | /alternatives/airdrop |
| 17 | transfer files without internet (LAN) | Use case | Informational | Low | Low | Not in top 10 | Add section | /guide/phone-to-laptop |
| 18 | snapdrop alternative | Competitor | Commercial | Medium | Medium | Not in top 10 | Create comparison | /alternatives/snapdrop |
| 19 | localsend alternative | Competitor | Commercial | Medium | Medium | Not in top 10 | Create comparison | /vs/localsend |
| 20 | air delivery file transfer | Brand | Navigational | Low | Low | Observed top result (WebSearch) | Keep | / |

## Questions (question-mining fallback)

Live Google PAA boxes are hidden from this WebSearch proxy; these are inferred from the top-ranking
guides and their headings. None is answered by an indexable URL today.

| Question | Funnel | Answered on site? | Format that wins |
| --- | --- | --- | --- |
| Do files get uploaded to a server? | TOFU | No (hidden FAQ JSON only) | Direct answer block |
| Is peer-to-peer file transfer safe? | TOFU | No | Direct answer + encryption explainer |
| Is there a file size limit? | TOFU | No (hidden FAQ) | Short answer + table |
| Can I send a 10 GB file for free? | MOFU | No | How-to steps |
| How do I send files from phone to laptop without an app? | MOFU | No | How-to steps + screenshots |
| Does it work if one device is behind a corporate firewall? | MOFU | No (relay only mentioned post-connection) | Direct answer |
| What happens if the connection drops mid-transfer? | MOFU | No | Direct answer |
| PairDrop vs AirDelivery — which is better? | BOFU | No | Comparison table |
| Is there a WeTransfer alternative with no upload? | BOFU | No | Comparison table |

## Cluster architecture (hub and spoke)

```
/                                   (hub: product + 3-step explainer + FAQ)
├── /guide/p2p-file-sharing         (pillar: how browser P2P works)
│   ├── /guide/webrtc-file-transfer
│   ├── /guide/encrypted-file-transfer
│   └── /guide/is-p2p-safe
├── /guide/send-large-files         (pillar: size limits and large transfers)
│   └── /guide/phone-to-laptop
├── /alternatives/airdrop           (commercial)
├── /alternatives/we-transfer       (commercial)
├── /alternatives/snapdrop
├── /vs/pairdrop                    (competitor)
├── /vs/localsend
└── /about · /terms · /privacy
```

Internal linking rule: every spoke links up to its pillar and across to one sibling; the hub links
to the three pillars with descriptive anchors ("how peer-to-peer file sharing works"), never "read
more".

## Competitor snapshot

| Competitor | Why it ranks | What it has that AirDelivery does not |
| --- | --- | --- |
| pairdrop.net | Brand + category pages, open-source docs, long-standing domain | Explainer pages, self-hosting docs, PWA |
| localsend.org | Product site + docs + GitHub ecosystem | Docs, download page, protocol page |
| Wormhole (wormhole.app) | Product + FAQ + end-to-end encryption explainer | Clear size tiers, FAQ URL |
| ToffeeShare / FilePizza | Product + "how it works" + no-upload positioning | Dedicated how-it-works URL |
| SpeedyShare / JustDrop | Programmatic how-to and comparison content | Dozens of long-tail pages |

## Content gap matrix

| Gap | Type | Funnel | Why it matters | Format | Priority |
| --- | --- | --- | --- | --- | --- |
| No P2P explainer | Missing page | TOFU | 3/3 category SERPs reward explainers; the removed guide already ranked | Guide | Critical |
| No alternatives/comparison pages | Missing comparison | BOFU | 6/6 commercial answers are comparison tables | Comparison | Critical |
| No "send large files" page | Missing page | MOFU | Highest-intent query in the category | How-to + table | High |
| No phone-to-laptop how-to | Missing page | MOFU | Most common real use case | How-to + screenshots | High |
| No About/trust page | Missing proof | MOFU | Privacy product with no explanation of the trust model | About page | High |
| No resume/dropped-connection answer | Thin coverage | MOFU | Every competitor page raises it | FAQ + section | Medium |
| No Terms/Privacy URL | Missing page | — | Trust, linking, and legal surface | Legal pages | Medium |
