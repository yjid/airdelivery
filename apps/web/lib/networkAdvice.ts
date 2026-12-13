import type { ConnectionInfo } from '@/lib/peer';
import type { LocalNetworkPermission } from '@/hooks/useLocalNetworkPermission';
import type { NetworkInfo } from '@/hooks/useNetworkInfo';
import type { StorageEstimateInfo } from '@/hooks/useStorageEstimate';
import type { RecvTransfer, SendTransfer } from '@/hooks/useFileTransfer';
import { MEMORY_LIMIT } from './constants';

export type SpeedAdviceAction = 'choose-save-folder';

export type SpeedAdvice = {
  id: string;
  tone: 'warning' | 'tip';
  title: string;
  body: string;
  hint?: string;
  action?: { label: string; type: SpeedAdviceAction };
};

export type SpeedAdviceInput = {
  permission: LocalNetworkPermission;
  connection: ConnectionInfo;
  queue: SendTransfer[];
  recvQueue: RecvTransfer[];
  saveFolder: string | null;
  fsSupported: boolean;
  network: NetworkInfo;
  storage: StorageEstimateInfo | null;
  touch: boolean;
  wakeLockSupported: boolean;
};

const LARGE_BYTES = 100 * 1024 * 1024;
const PENDING_STATUSES = new Set(['queued', 'sending', 'finishing', 'receiving', 'paused']);
const ACTIVE_STATUSES = new Set(['sending', 'receiving', 'finishing']);

function bytesOf(item: SendTransfer | RecvTransfer): number {
  return item.type === 'send' ? item.file.size : item.size;
}

/**
 * Picks the single highest-impact thing the user can fix right now. Returning
 * one item keeps the UI quiet: the details live in the connection panel.
 */
export function buildSpeedAdvice(input: SpeedAdviceInput): SpeedAdvice | null {
  const {
    permission,
    connection,
    queue,
    recvQueue,
    saveFolder,
    fsSupported,
    network,
    storage,
    touch,
    wakeLockSupported,
  } = input;

  const advice: SpeedAdvice[] = [];
  const relayed = connection.path === 'relay';
  const direct = connection.path === 'direct';
  const hostCandidates =
    (connection.localCandidates?.host ?? 0) + (connection.remoteCandidates?.host ?? 0);
  const srflxCandidates =
    (connection.localCandidates?.srflx ?? 0) + (connection.remoteCandidates?.srflx ?? 0);

  const pendingRecv = recvQueue.filter((item) => PENDING_STATUSES.has(item.status));
  const pendingAll = [...queue, ...recvQueue].filter((item) => PENDING_STATUSES.has(item.status));
  const activeTransfer = pendingAll.some((item) => ACTIVE_STATUSES.has(item.status));
  const largeTransfer = pendingAll.some((item) => bytesOf(item) >= LARGE_BYTES);
  const largeIncoming =
    pendingRecv.filter((item) => item.size >= LARGE_BYTES).sort((a, b) => b.size - a.size)[0] ??
    null;
  const incomingBytes = pendingRecv.reduce((sum, item) => sum + item.size, 0);
  const incomingOverLimit = pendingRecv.some((item) => item.size > MEMORY_LIMIT);

  // 1. The network blocks UDP/STUN altogether: direct ICE cannot work.
  if (relayed && hostCandidates === 0 && srflxCandidates === 0) {
    advice.push({
      id: 'relay-udp-blocked',
      tone: 'warning',
      title: 'Your network is blocking direct connections',
      body: 'UDP/STUN looks blocked, so this drop is using the slower relay. Turn off VPN or iCloud Private Relay, allow your browser through the firewall, and disable WebRTC-blocking extensions.',
      hint: 'Brave users: set WebRTC IP handling to Default in brave://settings/privacy.',
    });
  }

  // 2. The browser is explicitly hiding local addresses.
  if (permission === 'denied' && !direct) {
    advice.push({
      id: 'local-network-denied',
      tone: 'warning',
      title: 'Allow local network access',
      body: 'Your browser is blocking local addresses, so same-Wi-Fi transfers fall back to the relay. Open the lock icon → Site settings → Local network → Allow, then reconnect.',
      hint: 'On macOS, also allow your browser under System Settings → Privacy & Security → Local Network.',
    });
  }

  // 3. Host candidates exist but the pair never succeeds: mDNS, VPN, guest
  //    Wi-Fi or client isolation is likely getting in the way.
  if (relayed && hostCandidates > 0 && permission !== 'denied') {
    advice.push({
      id: 'relay-host-blocked',
      tone: 'warning',
      title: 'Direct LAN is being blocked',
      body: 'Both devices found local addresses but could not connect to them. Allow Local Network Access, turn off VPN/Private Relay, and avoid guest Wi-Fi or networks with client isolation.',
    });
  }

  // 4. A transfer may fail because origin storage is nearly full.
  if (!saveFolder && incomingOverLimit && storage?.quota && storage.usage != null) {
    const available = storage.quota - storage.usage;
    if (available < incomingBytes * 1.2) {
      advice.push({
        id: 'low-storage',
        tone: 'warning',
        title: 'Not enough browser storage',
        body: 'This device may not have enough space for the incoming file. Free up space or choose a save folder.',
        action: fsSupported ? { label: 'Choose folder', type: 'choose-save-folder' } : undefined,
      });
    }
  }

  // 5. Relay is expected on this NAT, but a closer network may be faster.
  if (relayed && hostCandidates === 0 && srflxCandidates > 0 && permission !== 'denied') {
    advice.push({
      id: 'relay-nat',
      tone: 'tip',
      title: 'Using the relay for now',
      body: "This network's NAT blocks a direct path, so traffic is going through the relay. If the other device is nearby, put both on the same Wi-Fi or a non-guest network for max speed.",
    });
  }

  // 6. This browser cannot stream large receives straight to disk.
  if (!fsSupported && largeIncoming) {
    const overLimit = largeIncoming.size > MEMORY_LIMIT;
    advice.push({
      id: 'browser-large-file',
      tone: overLimit ? 'warning' : 'tip',
      title: 'Use Chrome or Edge for large files',
      body: overLimit
        ? 'This file is larger than the in-memory limit and may fail here. Chrome or Edge can write it straight to disk.'
        : 'Chrome or Edge can write large receives straight to disk, which is faster and avoids the in-memory limit.',
    });
  }

  // 7. Direct-to-disk avoids OPFS staging and a second download copy.
  if (fsSupported && !saveFolder && largeIncoming) {
    advice.push({
      id: 'save-folder',
      tone: 'tip',
      title: 'Save large files straight to disk',
      body: 'Choose a save folder so incoming files go directly to your drive. It avoids a second copy and the browser-storage limit.',
      action: { label: 'Choose folder', type: 'choose-save-folder' },
    });
  }

  // 8. Mobile data is usually slower and more likely to need the relay.
  if ((network.type === 'cellular' || network.saveData) && largeTransfer) {
    advice.push({
      id: 'cellular',
      tone: 'tip',
      title: 'Mobile data is active',
      body: 'If the other device is nearby, join the same Wi-Fi for direct LAN speeds. Mobile networks often need the relay.',
    });
  }

  // 9. Without Wake Lock, mobile browsers may sleep and stall the transfer.
  if (activeTransfer && largeTransfer && touch && !wakeLockSupported) {
    advice.push({
      id: 'keep-screen-on',
      tone: 'tip',
      title: 'Keep this tab awake',
      body: 'Mobile browsers can pause transfers when the screen turns off. Keep this tab open and the screen on until it finishes.',
    });
  }

  return advice[0] ?? null;
}
