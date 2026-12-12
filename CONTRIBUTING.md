# Contributing to AirDelivery

First: thank you. AirDelivery is a small, opinionated project and every useful issue, test,
browser report, or pull request makes it better.

## Ways to help

- **Report a real transfer failure** (browser, OS, network type, direct vs relayed, console errors).
- **Add a protocol or unit test** — the frame codec and room state machine are pure functions.
- **Improve browser compatibility** — especially Safari/iOS receive behavior.
- **Polish the UI** — mobile, accessibility, empty states, copy.
- **Write docs** — deployment, troubleshooting, architecture diagrams.
- **Star the repo / share it** — genuinely helps.
- **Send feedback** — use the [feedback form](https://github.com/yjid/airdelivery/issues/new?template=feedback.yml) or discussions.

Look for [`good first issue`](https://github.com/yjid/airdelivery/labels/good%20first%20issue)
or [`help wanted`](https://github.com/yjid/airdelivery/labels/help%20wanted).

Concrete starter tasks:

- Add a unit test for a frame edge case (empty payload, 4 GiB offset, corrupt CRC).
- Add a Playwright test for pause/resume or a folder transfer.
- Improve the mobile room layout or keyboard accessibility.
- Add a “copy code” or “scan QR on phone” affordance.
- Write a troubleshooting note for TURN/relay failures.
- Safari/iOS receive testing and a bug report with console output.

## Setup

Prerequisites: [Bun](https://bun.sh) ≥ 1.3 and Node ≥ 20 for tooling.

```bash
git clone https://github.com/yjid/airdelivery.git
cd airdelivery
bun install
bun dev
```

- UI: http://localhost:3000
- Signaling: http://localhost:8787

Optional: run the real Cloudflare Worker locally with
`cd services/signaling && bunx wrangler dev`.

## Before you open a PR

```bash
bun test            # unit tests (protocol, signaling)
bun run typecheck   # strict TypeScript across workspaces
bun run lint
bunx playwright install chromium   # once
bun run test:e2e                 # real browsers + real WebRTC
bun run --filter web build
```

All checks should pass. If a check is flaky, say so in the PR rather than disabling it.

## What goes where

```
apps/web/           Next.js UI, signaling client, WebRTC manager, transfer engine
libs/protocol/      wire schemas, frame codec, path safety (no DOM/browser APIs)
services/signaling/ Worker + Durable Object, Bun dev server, room state
tests/e2e/          Playwright specs
docs/               architecture and deployment
```

Rules of thumb:

- Keep protocol/types in `libs/protocol`; import them from both sides.
- Keep React out of the transfer engine and WebRTC manager.
- Never send file bytes or file names to signaling.
- Sanitize every remote path before touching the filesystem.
- Prefer backpressure and streams over timers and full-file buffers.
- Add a test when you fix a bug. The frame codec is a great place for property tests.

## Commit style

Conventional Commits are appreciated:

```
feat(transfer): resume from the last acknowledged offset
fix(signaling): notify peers when the host leaves
test(protocol): cover CRC corruption
docs(deploy): add Cloudflare TURN steps
```

Small, focused PRs get reviewed faster. If a change is large, open an issue or discussion first
so we can agree on the shape.

## Pull request checklist

- [ ] One clear purpose, described in the PR.
- [ ] Tests added/updated for behavior changes.
- [ ] `bun test`, `bun run typecheck`, `bun run lint` pass.
- [ ] No secrets, tokens, `.env.local`, or `.dev.vars` committed.
- [ ] UI changes include a screenshot or short clip.
- [ ] Docs updated if setup/deployment changed.

## Security

Please do **not** open a public issue for a vulnerability. Use GitHub’s private
[security advisory](https://github.com/yjid/airdelivery/security/advisories/new) flow.

## License

By contributing, you agree that your contribution is licensed under the project’s GPL-3.0
license.
