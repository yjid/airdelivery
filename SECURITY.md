# Security Policy

## Reporting a vulnerability

Please use GitHub’s private
[security advisory](https://github.com/yjid/airdelivery/security/advisories/new) flow.
Do not open a public issue for a vulnerability.

Include:

- affected package/route and version/commit,
- reproduction steps (two browsers if possible),
- impact (for example: path traversal, relay abuse, room takeover),
- any suggested fix.

You can expect an initial response within a few days. We will credit reporters who want credit
once a fix is available.

## Threat model (short)

- **Signaling** sees room codes, session IDs, display names, SDP/ICE, and connection metadata.
  It never receives file names or file bytes.
- **TURN** relays encrypted DTLS packets. It can see traffic volume and endpoints, not content.
- **Peers** are not authenticated by default. Anyone with the room code can join. Optional
  password/SAS verification is not implemented yet.
- **The server is not trusted for content integrity.** The receiver verifies SHA-256 when the
  sender provides a digest.

## Hardening already in place

- Room codes are 8 characters of Crockford base32 (40 bits).
- Remote filenames are sanitized; `..`, absolute paths, drive letters and control characters are
  rejected before any filesystem write.
- Signaling messages are schema-validated and size-capped.
- Rooms expire after two hours; explicit host leave closes the room.
- Security headers (CSP, frame denial, permissions policy) are set in `next.config.ts`.
- Dependencies are pinned in `bun.lock`; run `bun audit` / update regularly.

## Known limitations

- No app-layer end-to-end encryption beyond DTLS yet.
- No rate limiting at the edge beyond platform defaults for room creation.
- Firefox/Safari large-file receive is bounded by memory (use Chromium + a save folder for huge
  files).
