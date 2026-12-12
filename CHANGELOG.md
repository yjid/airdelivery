# Changelog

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
