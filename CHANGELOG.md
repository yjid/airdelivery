# Changelog

## Unreleased

### Added

- A single-page interface: the drop, share flow, transfer queue, live stats and FAQ all live on
  `/`. The separate room and guide routes are gone.
- **Fast connect**: same-network presence via a salted-IP `NearbyDO`, so two devices can tap each
  other instead of typing a code. Raw IPs are never stored.
- Four-character `a-z0-9` drop codes, quieter sharing, toasts and inline status.
- Full-screen, no-scroll canvas with a Paper Shaders dithered background, thin header/footer
  rails, hover menus, and a single drop lobby with separate connected / transfer views.
- Fast connect is now a handshake: nearby devices sit above the drop card with an
  accept/decline prompt and requester/decliner toasts.

### Removed

- `/flight/[code]` and `/guide/p2p-file-sharing`; the landing page and room UI are now one surface.
- Decorative marketing sections, card borders and the old 8-character code format.

### Changed

- Fast connect discovery is much quicker to populate: nearby devices are polled every 4 seconds
  (was 10) and recent-device presence every 15 seconds (was 30), with an immediate refresh when the
  tab regains focus. Presence requests now time out after 4 seconds, so one stuck call can no longer
  stall later refreshes.
- ICE now tries host/STUN paths first and only adds TURN after a short timeout, using
  `setConfiguration` + an ICE restart. Same-network transfers no longer get downgraded to a relay
  just because the relay answered first.
- Added extra STUN servers for better server-reflexive coverage on restrictive networks.

### Added

- A **Connection details** panel showing the selected candidate pair, per-side candidate counts and
  the browser's Local Network Access permission state.
- [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) with a direct-vs-relay checklist.

### Fixed

- A receiver no longer finalizes a file two seconds after the last byte. Hashing runs in a worker and
  can finish well after a quick transfer, so the receiver used to ack "done" before the sender's
  digest arrived, leaving the file unverified while the sender showed **Done**. The sender now
  publishes its digest as soon as it is ready, and the receiver waits for it (up to 30 seconds).
- The receive-side CRC32 is now computed in plain JavaScript while the bytes are written, instead
  of being taken from the hash worker. A device whose BLAKE3 digest disagrees with the sender's (or
  whose hash worker fails) now verifies an intact file as `Verified · CRC` instead of reporting
  `Checksum mismatch`. A hash that never answers also falls back to the main thread after 30
  seconds, so a transfer cannot hang in **Finishing**.
- The sender no longer claims a file is sent when it has only been handed to the browser. It waits
  in a new **Finishing** state for the receiver to write and verify every byte, then shows **Done**.
  Previously a 12 MB file could read 100% while 8 MB was still crossing a slow link.
- A receiver that stops getting data after the sender's `done` message is now reported as stalled
  after a minute instead of spinning forever. The sender is told, so its queue moves on.
- Verbose receive progress snapshots are actually written to the debug log every two seconds. The
  per-pump timer was reset on every frame, so a memory receive never logged progress at all.
- Large transfers no longer fail with a data-channel error. The sender window could grow to
  32 MB on high-latency links, but Chromium and Firefox cap their SCTP send queue at 16 MB and
  `send()` throws once it is full. The window is now clamped to 8 MB, full queues are retried,
  and an oversized frame is re-encoded at a smaller chunk size instead of failing the file.
- Received frames that arrived while a disk write was in flight could be stranded, leaving the
  receiver stuck at 99%. The write pump now drains until the queue is genuinely empty.
- A slow receiver could buffer an entire large file in memory. It now asks the sender to pause
  when 24 MB of frames are waiting for writes and resumes once the backlog drains.
- A receiver-side rejection (`cancel`/`error`) now shows the real reason on the sending side
  instead of a generic “Canceled”.
- Checksum verification is resilient to digest differences between devices. The sender now
  includes a plain-JS CRC32 next to the BLAKE3 digest, and the receiver falls back to it (or to
  SHA-256 for older peers) instead of reporting an intact transfer as corrupted. Mismatch logs
  now include both digests, both CRCs and the assembled size.

### Added

- An opt-in debug log: enable **Debug log** once under **Nerd?** to show a **Logs** capsule
  (remembered on the device), or use `?debug=1` for a single visit. It records transfer
  checkpoints, ICE/path changes, send/receive errors, and can be copied or saved as text.
  See [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md#5-reading-the-debug-log).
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
