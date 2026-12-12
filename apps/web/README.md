# AirDelivery Frontend

Next.js 16 app for AirDelivery: the landing page, drop/room UI, signaling client, WebRTC
manager and transfer engine.

Read the root [README](../../README.md) for the full architecture and deployment guide.

## Run

From the repository root:

```bash
bun install
bun dev
```

- UI: http://localhost:3000
- Signaling dev server: http://localhost:8787
- Production signaling URL: `NEXT_PUBLIC_SIGNAL_URL`

## Key files

| File                                                 | Purpose                                                |
| ---------------------------------------------------- | ------------------------------------------------------ |
| `lib/signaling.ts`                                   | typed WebSocket client, reconnect, session persistence |
| `lib/peer.ts`                                        | perfect negotiation, ICE restart, channels, stats      |
| `hooks/useFileTransfer.ts`                           | framing, backpressure, hashing, receive targets        |
| `lib/receiveTarget.ts`                               | FSA / OPFS / memory sinks                              |
| `lib/hash.ts` + `workers/hash.worker.ts`             | worker-side BLAKE3                                     |
| `lib/networkAdvice.ts` + `hooks/useNetworkAdvice.ts` | prioritized connection/performance tips                |
| `lib/fsAccess.ts` + `hooks/useSaveDirectory.ts`      | shared save-folder state                               |
| `hooks/useWakeLock.ts`                               | keeps mobile screens awake during transfers            |
| `lib/nearby.ts`                                      | same-network Fast connect presence                     |
| `components/workspace.tsx`                           | state machine and shared drop handlers                 |
| `components/drop/*`                                  | drop lobby, connected and transfer views               |
| `components/drop/dither-background.tsx`              | Paper Shaders animated dither canvas                   |
| `lib/faq.ts`                                         | header dropdown content and JSON-LD source             |
