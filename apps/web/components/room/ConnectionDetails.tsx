'use client';

import { useSyncExternalStore } from 'react';
import { ChevronDown, TriangleAlert } from 'lucide-react';
import type { CandidateSummary, ConnectionInfo } from '@/lib/peer';
import type { LocalNetworkPermission } from '@/hooks/useLocalNetworkPermission';
import { getDebugSnapshot, setDebugCapsuleEnabled, subscribeDebug } from '@/lib/debug';
import { Switch } from '@/components/ui/switch';

function formatCandidates(summary: CandidateSummary | undefined): string {
  if (!summary || summary.total === 0) return 'none gathered';
  const parts: string[] = [];
  if (summary.host > 0) parts.push(`host ${summary.host}`);
  if (summary.srflx > 0) parts.push(`srflx ${summary.srflx}`);
  if (summary.prflx > 0) parts.push(`prflx ${summary.prflx}`);
  if (summary.relay > 0) parts.push(`relay ${summary.relay}`);
  return parts.length > 0 ? parts.join(' · ') : `${summary.total} gathered`;
}

type RelayIssue = 'blocked-udp' | 'unreachable-host' | 'nat-failed';

/** Why a relay was needed, based on which candidates the browser gathered. */
function relayIssue(connection: ConnectionInfo): RelayIssue | null {
  if (connection.path !== 'relay') return null;

  const anyHost =
    (connection.localCandidates?.host ?? 0) + (connection.remoteCandidates?.host ?? 0) > 0;
  const anySrflx =
    (connection.localCandidates?.srflx ?? 0) + (connection.remoteCandidates?.srflx ?? 0) > 0;

  if (!anyHost && !anySrflx) return 'blocked-udp';
  if (anyHost) return 'unreachable-host';
  return 'nat-failed';
}

const relayIssueMessages: Record<RelayIssue, string> = {
  'blocked-udp':
    'No local or STUN candidates were usable. This network is blocking UDP/direct traffic, so the relay is the only working path.',
  'unreachable-host':
    'Local addresses were found but could not be reached. mDNS/multicast is often blocked by guest networks, client isolation or VLANs.',
  'nat-failed': 'Direct NAT traversal failed on this network, so traffic is being relayed.',
};

/**
 * Explains which path the browser actually chose and why. Kept in a
 * disclosure so it never competes with the transfer UI.
 */
export function ConnectionDetails({
  connection,
  permission,
}: {
  connection: ConnectionInfo;
  permission: LocalNetworkPermission;
}) {
  const relayed = connection.path === 'relay';
  const issue = relayIssue(connection);
  // A host candidate that never connected is usually a fixable local-network
  // block, so flag it next to the disclosure instead of hiding it inside.
  const showRelayAlert = issue === 'unreachable-host';
  const debug = useSyncExternalStore(subscribeDebug, getDebugSnapshot, getDebugSnapshot);

  return (
    <details className="group relative shrink-0 text-xs">
      <summary
        aria-label={
          showRelayAlert
            ? 'Connection details — local addresses unreachable, relay in use'
            : 'Connection details'
        }
        className="flex cursor-pointer list-none items-center gap-1 rounded-full px-2 py-1 font-medium text-zinc-600 transition hover:bg-black/[0.05] hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
      >
        <span>Nerd?</span>
        {showRelayAlert && (
          <span
            title="Local addresses were found but could not be reached — using the relay. Open for details."
            className="inline-flex"
          >
            <TriangleAlert
              aria-hidden
              data-testid="relay-warning"
              className="h-3.5 w-3.5 text-amber-500"
            />
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
      </summary>

      <div className="absolute right-0 top-full z-40 mt-2 w-[min(88vw,24rem)] rounded-2xl border border-black/10 bg-[var(--paper)] p-4 text-sm shadow-[0_18px_48px_-20px_rgba(0,0,0,0.35)] dark:border-white/10 dark:bg-zinc-900">
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-zinc-500 dark:text-zinc-400">
          <dt className="font-medium text-zinc-600 dark:text-zinc-300">Path</dt>
          <dd>
            {relayed ? 'TURN relay' : connection.path === 'direct' ? 'Peer-to-peer' : 'Unknown'}
          </dd>
          <dt className="font-medium text-zinc-600 dark:text-zinc-300">Round trip</dt>
          <dd>{connection.rttMs != null ? `${connection.rttMs} ms` : '—'}</dd>
          <dt className="font-medium text-zinc-600 dark:text-zinc-300">Selected pair</dt>
          <dd>
            {connection.localCandidate ?? '—'} → {connection.remoteCandidate ?? '—'}
            {connection.pairState ? ` (${connection.pairState})` : ''}
          </dd>
          <dt className="font-medium text-zinc-600 dark:text-zinc-300">Local candidates</dt>
          <dd>{formatCandidates(connection.localCandidates)}</dd>
          <dt className="font-medium text-zinc-600 dark:text-zinc-300">Remote candidates</dt>
          <dd>{formatCandidates(connection.remoteCandidates)}</dd>
          <dt className="font-medium text-zinc-600 dark:text-zinc-300">TURN fallback</dt>
          <dd>{connection.turnEnabled ? 'released after direct timeout' : 'not needed'}</dd>
        </dl>

        {relayed && issue && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 leading-relaxed text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            {relayIssueMessages[issue]} The relay is slower than a direct link.
          </p>
        )}

        {permission === 'denied' && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 leading-relaxed text-red-700 dark:bg-red-950/30 dark:text-red-200">
            Local network access is blocked for this site. Open the lock icon → Site settings →
            Local network → Allow, then reconnect. Without it the browser hides your LAN addresses
            and falls back to TURN.
          </p>
        )}
        {permission === 'prompt' && (
          <p className="mt-3 rounded-xl bg-zinc-100 px-3 py-2 leading-relaxed text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
            If your browser asks for Local network access, choose Allow. That lets the two devices
            find each other directly on the same Wi-Fi instead of using the relay.
          </p>
        )}

        <p className="mt-3 leading-relaxed text-zinc-500 dark:text-zinc-400">
          Guest, college and hotspot networks often isolate clients from each other. On those
          networks a TURN relay is expected — no browser can bypass it.
        </p>

        <div className="mt-3 flex items-start justify-between gap-3 border-t border-black/10 pt-3 dark:border-white/10">
          <div className="min-w-0">
            <p className="font-medium text-zinc-600 dark:text-zinc-300">Debug log</p>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Show a Logs button with transfer diagnostics and errors. Remembered on this device.
            </p>
          </div>
          <Switch
            checked={debug.capsule}
            onCheckedChange={setDebugCapsuleEnabled}
            id="debug-capsule-toggle"
            aria-label="Show debug log button"
            className="mt-0.5"
          />
        </div>
      </div>
    </details>
  );
}
