# Troubleshooting connections

AirDelivery tries a **direct** peer-to-peer path first. TURN is only added after a short
timeout, so a working LAN is never downgraded to a relay just because the relay answered first.
When the badge says **"Relayed via TURN"**, bytes are travelling
`device → relay → device`, which is slower and has more latency than a direct link.

## 1. Read the connection details

On the drop page, open **Connection details** under _Peers_. It shows:

- the selected candidate pair and protocol,
- how many `host`, `srflx` and `relay` candidates each side gathered,
- whether the TURN fallback was enabled,
- the browser's Local Network Access permission state.

Then open `chrome://webrtc-internals` on both devices and check the candidate list:

| What you see                                    | Meaning                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------ |
| `typ host` on both, but relaying                | mDNS/multicast is blocked, or the devices are on different VLANs/subnets |
| No `typ host`, no `typ srflx`, only `typ relay` | UDP/STUN is blocked by the network                                       |
| `typ srflx` on both, every pair failed          | Symmetric NAT / CGNAT on both sides; only TURN can work                  |

## 2. Fixes by network

### Same Wi-Fi

1. Put both devices on the **same SSID and band**. Guest networks, IoT VLANs and
   "AP isolation" block client-to-client traffic even when the devices look connected.
2. Allow **Local network access** for the site (see below).
3. Turn off VPNs, proxies and "WebRTC protection" extensions on both devices.
4. If it still relays, try `chrome://flags/#enable-webrtc-hide-local-ips-with-mdns` →
   **Disabled** as a diagnostic. If direct starts working, the network is failing to resolve
   mDNS names. This flag is not something end users should be asked to change.

### Mobile hotspot

Phone hotspots usually sit behind carrier-grade NAT and often isolate clients. There is no
direct LAN path and no NAT hairpin, so TURN is expected. Relaying is the only reliable option.

### College, guest, hotel or corporate Wi-Fi

These networks commonly enable client isolation and block outbound UDP 3478. A TURN relay over
TCP/TLS 443 is the only path that survives. If the network also requires a proxy or TLS
inspection, even TURN may fail.

### Browser permission

Chrome 142+ gates local network requests behind a **Local Network** permission, and newer
versions extend it to WebRTC. If it was denied once, host candidates are dropped and every
connection falls back to TURN.

- Chrome: open the **lock icon → Site settings → Local network → Allow**, then reload.
- macOS/iOS: allow the browser under **System Settings → Privacy & Security → Local Network**.
- Check the state in the **Connection details** panel. `denied` explains a forced relay;
  `prompt` means the browser may still ask.

### VPN, proxy or security software

A VPN can put the two devices on different virtual networks, disable UDP, or force address-
dependent NAT. Turn it off on both devices for the test.

## 3. What AirDelivery cannot fix

A web page cannot bypass client isolation, a UDP-blocking firewall, or carrier-grade NAT. On
those networks a relay is the correct and only working path. The app still encrypts the data
end-to-end; the TURN server only sees ciphertext.

For the fastest relay possible, keep TURN credentials fresh (the signaling Worker mints
short-lived Cloudflare credentials) and prefer TURN over UDP, then TCP/TLS 443 when UDP is
blocked. The Worker already lists all of those transports.

## 4. Reporting a slow transfer

Include:

- browser and version on both devices,
- the **Connection details** values (path, candidate counts, permission state),
- the candidate types from `chrome://webrtc-internals`,
- the network type (home, hotspot, college),
- whether either device has a VPN enabled.

## 5. Reading the debug log

Every tab keeps an in-memory debug log. It is opt-in: open **Nerd?** under the peer name and
turn on **Debug log**. A **Logs** capsule then appears in the bottom-left corner and stays
enabled on this device (stored locally). Loading the page with `?debug=1` shows the capsule
and opens the panel for that visit without changing the saved preference.

- **Copy** / **Save** produce a plain-text report that includes the browser, network type,
  transfer offsets, `bufferedAmount`, chunk size, receiver write backlog and every error.
- Error-level entries are always recorded, even with verbose mode off, so you can open the
  log after a transfer fails and still see what happened.
- The **Verbose** switch adds per-2-second progress snapshots. The preference is remembered
  in this browser.
- Nothing in the log is uploaded. Entries live in the tab and are cleared on reload.
- From DevTools, `airdelivery.log()` prints the report, `airdelivery.copy()` copies it and
  `airdelivery.entries()` returns the raw entries.

A failed large-file transfer usually shows one of these lines:

| Log line                                                         | Meaning                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Data channel rejected a frame as too large; retrying smaller`   | The browser advertised a larger message size than it accepts. Harmless; the sender adapts.                                                                                                                                                                                                                                                                        |
| `send failed` with `RTCDataChannel send queue is full`           | The browser's 16 MB send queue overflowed. The sender now retries instead of failing.                                                                                                                                                                                                                                                                             |
| `Receiver backlog high; asked sender to pause`                   | The receiver's disk is slower than the network. Expected on slow drives; it resumes itself.                                                                                                                                                                                                                                                                       |
| `Send queued; waiting for the receiver to confirm`               | Normal. Every byte was handed to the browser's send queue; the file stays **Finishing** until the other device writes and verifies it.                                                                                                                                                                                                                            |
| `No receiver confirmation; marking the send complete anyway`     | The peer advertised confirmation but no ack arrived within ten minutes, so the sender shows **Done** regardless. Possible on a very slow link or after a lost control message.                                                                                                                                                                                    |
| `Peer did not advertise confirmation; completing without an ack` | The other device runs an older build that never confirms. The sender completes the old way, as soon as the last byte is queued. Reload both tabs to update.                                                                                                                                                                                                       |
| `Receive stalled`                                                | After the sender's `done` message the receiver saw no data frames for 60 seconds while the file was still incomplete (for example, a wedged SCTP queue). It asks the sender to stop instead of waiting forever.                                                                                                                                                   |
| `Out-of-order chunk`                                             | A frame arrived with the wrong offset. The receiver asks the sender to stop; send again.                                                                                                                                                                                                                                                                          |
| `Receive failed` / `Could not write received file`               | The local target (folder, OPFS or memory) rejected a write. Check free space.                                                                                                                                                                                                                                                                                     |
| `Connection state changed` → `disconnected` / `failed`           | The network path dropped. Check both devices, then resume.                                                                                                                                                                                                                                                                                                        |
| `Receive checksum mismatch`                                      | The assembled bytes do not match the sender's digest. The entry includes `expectedHash`, `actualHash`, `expectedCrc32`, `actualCrc32` and the assembled size, which separates a real transfer problem from a digest implementation difference. `actualCrc32` is always present: it is computed locally while receiving, so it does not depend on the hash worker. |
| `BLAKE3 differed but CRC32 matched`                              | The bytes arrived intact; one device produced a different BLAKE3 digest. The file is verified with the locally computed CRC32 and shown as `Verified · CRC`.                                                                                                                                                                                                      |
| `Verified with the transport CRC32 only`                         | The hash worker failed or the sender could not hash, but the CRC32 proves the bytes landed. Shown as `Verified · CRC`.                                                                                                                                                                                                                                            |
| `Sender digest never arrived; finalizing unverified`             | A peer that advertises hashing never delivered a digest within 30 seconds of the last byte. The file is kept but shown without a verification badge.                                                                                                                                                                                                              |
| `Hash matched legacy SHA-256`                                    | The other device is running an older build that used SHA-256. The transfer is intact; reload both tabs to update.                                                                                                                                                                                                                                                 |

`"turnEnabled": false` next to a `Connection path resolved` line does **not** mean TURN is
unavailable. It means the TURN fallback was not activated because a direct path won. Relay
candidates can still appear in `Local ICE candidate` lines: they are gathered up front, held back
while direct is tried, and only signalled if the direct path fails. The same distinction applies to
**TURN fallback: not needed** in the Connection details panel.
