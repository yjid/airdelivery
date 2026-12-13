# Architecture

AirDelivery moves file bytes directly between browsers. A small signaling service exchanges
SDP and ICE; it never receives file names or file contents.

## Runtime topology

```mermaid
flowchart LR
  A[Browser A] -- WebSocket<br/>SDP + ICE --> S[Cloudflare Worker<br/>+ Durable Object]
  B[Browser B] -- WebSocket<br/>SDP + ICE --> S
  A == WebRTC DataChannel<br/>encrypted ==> B
  S -. short-lived credentials .-> T[Cloudflare TURN]
  A -. relay only when needed .-> T
  T -. relay only when needed .-> B
```

| Component            | Responsibility                                                |
| -------------------- | ------------------------------------------------------------- |
| `apps/web`           | Next.js UI, signaling client, WebRTC manager, transfer engine |
| `libs/protocol`      | Shared schemas, binary frame codec, path safety               |
| `services/signaling` | Worker + one Durable Object per drop, plus a Bun dev server   |
| Cloudflare TURN      | Encrypted relay for symmetric NAT / restrictive firewalls     |

## Room lifecycle

1. `POST /rooms` allocates a 4-character base36 code (`a-z0-9`) and initializes a Durable Object.
2. Each peer opens `wss://…/ws?code=…&sessionId=…`; the DO joins or re-binds the session.
3. The host creates two ordered DataChannels: `control` and `fileTransfer`.
4. Perfect negotiation handles offers, answers, glare and ICE restarts.
5. ICE gathers STUN and TURN candidates together, but relay candidates are held back
   (trickled and stripped from the first SDP) so host/srflx pairs always get a real chance.
6. If no direct pair connects within a short grace period, the client releases the
   already-gathered relay candidates. No second gathering pass or ICE restart is needed,
   and if direct fails the same encrypted DTLS packets continue over the relay.
7. Rooms expire after two hours; explicit host leave closes the room immediately.
8. A short-lived `NearbyDO` presence list, keyed by a salted hash of the public IP, powers
   Fast connect without ever storing the raw address. The client re-registers every 4 seconds
   and refreshes immediately when the tab regains focus.
9. A short-lived device-presence directory lets a browser look up its locally stored recent peers
   across networks when the peer has “Show me to recent connections” visibility enabled (on by
   default). It stores only active presence; the 50-device history stays in the browser, and
   incoming Fast connect requests still require acceptance. The client syncs every 15 seconds
   and on focus.

Sessions use a persisted client ID rather than a socket ID, so a refresh or network blip can
rejoin the same peer slot. A replacement socket invalidates the old socket's close event.

## Signaling protocol

JSON frames, validated with Zod, capped at 64 KB:

- client → server: `signal`, `ping`, `leave`
- server → client: `welcome`, `peer-join`, `peer-leave`, `signal`, `room-closed`, `pong`, `error`

SDP is capped at 32 KB and ICE candidates at 2 KB. Peer IDs are session IDs, not socket IDs.

## DataChannel framing

Fixed 28-byte little-endian header:

| Offset | Size | Field                     |
| ------ | ---- | ------------------------- |
| 0      | 2    | magic `0xAD1F`            |
| 2      | 1    | version                   |
| 3      | 1    | frame type (`DATA`)       |
| 4      | 4    | stream ID                 |
| 8      | 4    | sequence                  |
| 12     | 8    | byte offset (two uint32s) |
| 20     | 4    | payload length            |
| 24     | 2    | flags                     |
| 26     | 2    | header CRC16-CCITT        |
| 28     | n    | payload                   |

- Payload size is negotiated from `RTCSctpTransport.maxMessageSize`, capped at 256 KB.
  If a browser rejects a frame as too large, the sender halves the payload size and retries,
  so an over-reported limit cannot strand a transfer.
- The sender waits on `bufferedAmountLow`, not on timers, and retries a `send()` that hits a
  full browser queue instead of failing the file.
- The receiver validates offsets and reassembles by stream ID.
- The receiver applies backpressure: when more than 24 MB of frames are waiting for disk
  writes it sends a `pause` control message and asks the sender to resume once the backlog
  drains. A slow disk therefore cannot balloon the receiver's memory.
- BLAKE3 runs in a Web Worker while the file streams. The sender publishes the digest in a
  `hash` control message as soon as it is ready (usually before the last byte) and repeats it in
  `done`; the receiver verifies before showing “Checksum verified”. A receiver that knows the
  sender will hash waits up to 30 seconds for the digest instead of finalizing as soon as the
  last byte lands.
- `done` only means the sender handed every byte to the browser's SCTP queue, so the file stays
  in **Finishing** until the receiver writes it, verifies it and sends an `ack`. A receiver that
  never sends `ready` (an older build) is completed the old way after a short grace period.
- After `done`, a receiver that sees no data frames for 60 seconds fails the transfer and tells
  the sender, instead of waiting forever for a stuck tail.
- The sender also sends a CRC32 of the same bytes. The receiver does not trust the worker for it:
  it computes its own CRC32 in plain JavaScript while the bytes are written, so the check survives
  a hash worker that fails, times out or produces a different BLAKE3 digest on one device. A
  mismatched BLAKE3 with a matching CRC is shown as `Verified · CRC`; peers on the older SHA-256
  build are verified against SHA-256 as well.
- The sender's buffer window scales with the measured RTT (4–8 MB). It is deliberately kept
  below the 16 MB SCTP send-queue cap that Chromium and Firefox enforce.
- Disk-backed receives batch writes into 4 MB blocks; OPFS writes use a worker with a
  synchronous access handle when the browser supports it.

## Diagnostics

`apps/web/lib/debug.ts` keeps a bounded, in-tab ring buffer of transfer, peer, ICE and
signaling events. It is surfaced through an opt-in **Logs** capsule, enabled once from the
**Nerd?** connection panel (the choice is persisted in `localStorage`), or shown for a
single visit with `?debug=1`. Entries stay in the tab — no diagnostics are sent to the
signaling server. Error-level entries are always captured, so a failed transfer can be
inspected after the fact; verbose mode adds per-2-second progress snapshots with byte
offsets, `bufferedAmount` and the receiver's queued bytes.

## Receive targets

| Browser capability                 | Target                                   |
| ---------------------------------- | ---------------------------------------- |
| File System Access + chosen folder | Direct stream to disk, any size          |
| OPFS (Chromium)                    | Disk-backed staging, then a download URL |
| No disk API                        | In-memory Blob up to 256 MB              |

Remote paths are normalized; `..`, absolute paths, drive letters, control characters and
Windows-reserved names are rejected or escaped before any filesystem call. Existing files are
kept and the incoming file is renamed `name (1)`.

## Performance facts

These are protocol-level and verifiable:

| Metric                      | Value                                              |
| --------------------------- | -------------------------------------------------- |
| Frame header                | **28 bytes**                                       |
| Maximum payload             | **262,116 bytes** with a 256 KB SCTP message limit |
| Framing overhead            | **0.011%** at full payload                         |
| Per-chunk pacing            | **none** (event-driven backpressure)               |
| Main-thread hashing         | **0 bytes** (Web Worker)                           |
| File data stored on servers | **0 bytes**                                        |
| Room code entropy           | **~20.7 bits** (4× base36, rate-limited)           |
| Concurrent peers per drop   | **2**                                              |
| Signaling message cap       | **64 KB**                                          |
| Free TURN allowance         | **1 TB egress/month**                              |

Throughput is link-limited, not server-limited. Measure your own network with
`bun run bench` (see below); do not publish a single “MB/s” claim without the hardware,
browser and network details.

## Contextual speed tips

The workspace derives at most one dismissible tip from client-side signals:

- Local Network Access status and relay/host/srflx candidate patterns.
- Cellular or data-saver hints from the Network Information API.
- Large incoming files without a save folder, or on browsers that cannot stream to disk.
- Origin storage estimates before a large OPFS receive.
- Touch devices without Screen Wake Lock support.

Dismissals are stored in `sessionStorage`. No diagnostics or device details are sent to
the signaling server. The detailed candidate/path view remains in the **Nerd?** disclosure.

## Browser support

- Chromium/Edge: full support, including FSA/OPFS large-file receive.
- Firefox/Safari: transfer and receive work; large files use the bounded in-memory path.
- HTTPS or localhost is required for WebRTC, workers, clipboard and FSA.

## Security boundaries

- DTLS encrypts every DataChannel. TURN sees ciphertext only.
- Signaling sees room codes, display names, session IDs and SDP/ICE.
- Recent-device history stays in local storage. Opt-in presence exposes the current session ID,
  display name and room code temporarily to peers whose IDs are in a local history lookup.
- The room code is the access boundary; there are no accounts.
- CSP, frame denial, permissions policy and path sanitization are enforced in the app.
- Optional password rooms and SAS verification are planned.
