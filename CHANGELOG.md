# Changelog

## Unreleased

### Changed

- ICE now tries host/STUN paths first and only adds TURN after a short timeout, using
  `setConfiguration` + an ICE restart. Same-network transfers no longer get downgraded to a relay
  just because the relay answered first.
- Added extra STUN servers for better server-reflexive coverage on restrictive networks.

### Added

- A **Connection details** panel showing the selected candidate pair, per-side candidate counts and
  the browser's Local Network Access permission state.
- [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) with a direct-vs-relay checklist.

### Fixed

- The direct/relay badge now uses the candidate pair the browser actually selected instead of the
  last successful pair, which could label a direct transfer as relayed.

## 2.0.0 — December 2026

### Added

- Peer-to-peer file and folder transfer over WebRTC DataChannels.
- Cloudflare Worker + Durable Object signaling, with a Bun development server.
- Shared typed protocol package with Zod schemas and a binary frame codec.
- TURN-ready signaling endpoint with short-lived credentials and a static fallback.
- SHA-256 verification in a Web Worker.
- File System Access, OPFS and bounded-memory receive targets.
- Session-based reconnect, room expiry, and owner-leave handling.
- Direct/relay diagnostics with candidate types and RTT.
- QR, link and code sharing; installable PWA.
- Unit tests, two-browser Playwright tests, and GitHub Actions CI.
- Public architecture and deployment documentation.

### Changed

- Files and folders stream without pre-zipping.
- Transfer pacing uses DataChannel backpressure rather than timers.
- Progress updates and thumbnails are throttled off the transfer hot path.

### Fixed

- Remote paths are sanitized before filesystem access.
- Concurrent receives no longer share a single integrity buffer.
- Host disconnects no longer leave the other peer in an invalid room.
