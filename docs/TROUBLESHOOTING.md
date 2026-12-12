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
