'use client';

import type { ReactNode } from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import type { ConnectionInfo } from '@/lib/peer';
import type { LocalNetworkPermission } from '@/hooks/useLocalNetworkPermission';
import { ConnectionDetails } from '@/components/room/ConnectionDetails';

export default function RoomPanel({
  remoteName,
  connection,
  permission,
  toolbar,
  children,
  wide = false,
  dragging = false,
  dropAccent = 'blue',
}: {
  remoteName: string;
  connection: ConnectionInfo;
  permission: LocalNetworkPermission;
  toolbar?: ReactNode;
  children: ReactNode;
  wide?: boolean;
  dragging?: boolean;
  dropAccent?: 'blue' | 'green';
}) {
  const relayed = connection.path === 'relay';
  const dropHighlight =
    dropAccent === 'green'
      ? 'border-emerald-500/45 bg-emerald-500/[0.07] shadow-[0_24px_70px_-35px_rgba(16,185,129,0.38)] ring-1 ring-emerald-500/20'
      : 'border-cobalt/45 bg-cobalt/[0.07] shadow-[0_24px_70px_-35px_rgba(59,130,246,0.38)] ring-1 ring-cobalt/20';

  return (
    <section
      className={`w-full ${
        wide
          ? 'flex h-full min-h-0 max-w-[1600px] flex-col px-0 py-0 sm:px-5 sm:py-3'
          : 'max-w-2xl px-3 py-4 sm:px-6 sm:py-6'
      }`}
    >
      <header className={wide ? 'shrink-0' : ''}>
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
          <span
            role="status"
            aria-label={`Connected with ${remoteName}`}
            className="inline-flex min-w-0 items-center gap-2"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
            <span className="max-w-40 truncate font-medium text-zinc-700 dark:text-zinc-200">
              {remoteName}
            </span>
          </span>
          <span aria-hidden>·</span>
          {relayed ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
          <span>{relayed ? 'Relay' : 'Direct'}</span>
          {connection.rttMs != null && (
            <>
              <span aria-hidden>·</span>
              <span>{connection.rttMs} ms</span>
            </>
          )}
          <ConnectionDetails connection={connection} permission={permission} />
        </div>
      </header>

      {toolbar}

      <div
        className={`mt-5 rounded-[2rem] border backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300 ease-out motion-reduce:transition-none ${
          dragging
            ? dropHighlight
            : 'border-black/[0.05] bg-black/[0.03] shadow-[0_24px_70px_-40px_rgba(0,0,0,0.28)] dark:border-white/10 dark:bg-white/[0.05]'
        } ${
          wide
            ? 'mt-3 flex min-h-0 flex-1 flex-col overflow-hidden p-2 sm:p-4 lg:p-5'
            : 'p-4 sm:p-6 lg:p-8'
        }`}
      >
        {children}
      </div>
    </section>
  );
}
