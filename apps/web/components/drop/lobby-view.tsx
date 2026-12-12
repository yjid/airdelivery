'use client';

import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  ClipboardPaste,
  Copy,
  FolderOpen,
  KeyRound,
  Loader2,
  QrCode,
  Radar,
  Share2,
  Star,
  Upload,
} from 'lucide-react';
import type { NearbyPeer } from '@airdelivery/protocol';
import { GITHUB_REPO } from '@/lib/links';

export default function LobbyView({
  code,
  nearbyPeers,
  queuedCount,
  selfName,
  incomingRequests,
  requestingSessionIds,
  dragging,
  busy,
  joinOpen,
  setJoinOpen,
  joinCode,
  setJoinCode,
  onPickFiles,
  onPickFolder,
  onJoin,
  onCopyCode,
  onShare,
  onQR,
  onFastConnect,
  onAcceptFastConnect,
  onDeclineFastConnect,
}: {
  code: string;
  nearbyPeers: NearbyPeer[];
  queuedCount: number;
  selfName: string;
  incomingRequests: { fromSessionId: string; fromName: string; fromCode: string }[];
  requestingSessionIds: string[];
  dragging: boolean;
  busy: boolean;
  joinOpen: boolean;
  setJoinOpen: (value: boolean) => void;
  joinCode: string;
  setJoinCode: (value: string) => void;
  onPickFiles: () => void;
  onPickFolder: () => void;
  onJoin: () => void;
  onCopyCode: () => void;
  onShare: () => void;
  onQR: () => void;
  onFastConnect: (peer: NearbyPeer) => void;
  onAcceptFastConnect: (request: {
    fromSessionId: string;
    fromName: string;
    fromCode: string;
  }) => void;
  onDeclineFastConnect: (request: {
    fromSessionId: string;
    fromName: string;
    fromCode: string;
  }) => void;
}) {
  const hasCode = Boolean(code);
  const [mounted, setMounted] = useState(false);
  const titleWords = (dragging ? 'Drop it' : 'Drop files here').split(' ');

  useEffect(() => setMounted(true), []);

  const visibleName = mounted ? selfName : 'Guest';

  return (
    <div className="translate-y-12 flex max-h-full w-full flex-col items-center overflow-y-auto px-4 pt-3 pb-5 sm:translate-y-0 sm:px-4 sm:pt-5 sm:pb-7">
      {incomingRequests.length > 0 && (
        <section
          aria-label="Connection requests"
          className="mb-3 w-full max-w-[680px] divide-y divide-black/10 dark:divide-white/10"
        >
          {incomingRequests.length > 1 && (
            <p className="pb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Connection requests · {incomingRequests.length}
            </p>
          )}
          {incomingRequests.map((request) => (
            <div
              key={request.fromSessionId}
              className="flex flex-wrap items-center gap-3 py-3 first:border-t first:border-black/10 dark:first:border-white/10"
            >
              <PeerAvatar label={request.fromName} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {request.fromName} wants to connect
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Accept to join their drop.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onDeclineFastConnect(request)}
                  className="px-3 py-2 text-sm font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => onAcceptFastConnect(request)}
                  disabled={busy}
                  className="bg-cobalt px-3.5 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Accept
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      <div className="mt-3 mb-4 flex w-full max-w-[680px] flex-col items-center gap-2 text-center sm:mt-8 sm:mb-8">
        <p className="inline-flex flex-wrap items-center justify-center gap-x-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <Radar className="h-4 w-4" /> Fast connect
          <span aria-hidden className="text-zinc-400 dark:text-zinc-500">
            ·
          </span>
          <span className="font-normal text-zinc-500 dark:text-zinc-400">
            You appear as{' '}
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">{visibleName}</span>
          </span>
        </p>

        {nearbyPeers.length > 0 ? (
          <>
            <div
              role="group"
              aria-label="Nearby devices"
              className="flex max-w-full flex-wrap justify-center gap-x-5 gap-y-1"
            >
              {nearbyPeers.map((peer) => {
                const requested = requestingSessionIds.includes(peer.sessionId);
                return (
                  <button
                    key={peer.sessionId}
                    type="button"
                    onClick={() => onFastConnect(peer)}
                    disabled={requested || busy}
                    title={`Connect to ${peer.name}`}
                    aria-label={requested ? `Waiting for ${peer.name}` : `Connect to ${peer.name}`}
                    className="group inline-flex max-w-[16rem] items-center gap-2 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <PeerAvatar label={peer.name} />
                    <span className="truncate font-medium text-zinc-800 transition-colors group-hover:text-cobalt dark:text-zinc-100">
                      {peer.name}
                    </span>
                    {requested && (
                      <>
                        <Loader2 className="h-3 w-3 shrink-0 animate-spin text-zinc-400" />
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">Waiting</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">No other device found</p>
        )}
      </div>

      <div
        onClick={onPickFiles}
        className={`dropzone-shell w-full max-w-[680px] cursor-pointer rounded-[1.5rem] border px-5 py-8 text-center shadow-[0_24px_70px_-40px_rgba(0,0,0,0.3)] backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-500 ease-out motion-reduce:transition-none sm:rounded-[2rem] sm:px-10 sm:py-14 ${
          dragging
            ? 'is-dragging border-cobalt/40 bg-cobalt/[0.06]'
            : 'border-black/[0.05] bg-black/[0.03] hover:bg-black/[0.045] dark:border-white/10 dark:bg-white/[0.05] dark:hover:bg-white/[0.07]'
        }`}
      >
        <span aria-hidden="true" className="dropzone-beam" />
        <h1
          aria-label={titleWords.join(' ')}
          className="dropzone-title text-3xl font-semibold leading-tight tracking-tight text-zinc-950 min-[380px]:text-4xl sm:text-5xl dark:text-white"
        >
          {titleWords.map((word, wordIndex) => (
            <span aria-hidden="true" className="dropzone-title-word" key={`${word}-${wordIndex}`}>
              {Array.from(word).map((letter, letterIndex) => (
                <span
                  className="dropzone-title-letter"
                  key={`${letter}-${letterIndex}`}
                  style={{ animationDelay: `${(wordIndex * 5 + letterIndex) * 34}ms` }}
                >
                  {letter}
                </span>
              ))}
            </span>
          ))}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-600 sm:mt-3 sm:text-base dark:text-zinc-300">
          Send anything, straight from your browser to theirs. Encrypted, no uploads, no size
          limits.
        </p>
        <p className="mt-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Trusted by{' '}
          <span className="font-semibold text-zinc-700 dark:text-zinc-200">300K+ people</span>
        </p>

        <div
          className="mt-4 flex flex-col items-stretch justify-center gap-2 min-[360px]:flex-row min-[360px]:items-center sm:mt-5 sm:flex-wrap"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={onPickFiles}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-cobalt px-3 py-2.5 text-sm font-medium text-white transition hover:opacity-90 sm:min-h-0 sm:px-5"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Send files
          </button>
          <button
            type="button"
            onClick={() => setJoinOpen(!joinOpen)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-black/[0.05] px-3 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-black/[0.08] sm:min-h-0 sm:px-4 dark:bg-white/[0.08] dark:text-zinc-200 dark:hover:bg-white/[0.12]"
          >
            <KeyRound className="h-4 w-4" /> Join with code
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          <button
            type="button"
            onClick={onPickFolder}
            className="inline-flex items-center gap-1.5 rounded-sm px-1 transition hover:text-zinc-800 dark:hover:text-zinc-100"
          >
            <FolderOpen className="h-3.5 w-3.5" /> Folder
          </button>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <ClipboardPaste className="h-3.5 w-3.5" /> or press Ctrl + V to paste
          </span>
        </div>

        {joinOpen && (
          <div
            onClick={(event) => event.stopPropagation()}
            className="mx-auto mt-4 flex max-w-sm items-center gap-2 rounded-md bg-black/[0.04] p-1.5 pl-4 dark:bg-white/[0.06]"
          >
            <input
              autoFocus
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') onJoin();
                if (event.key === 'Escape') setJoinOpen(false);
              }}
              placeholder="a7k2"
              aria-label="Drop code"
              className="min-w-0 flex-1 bg-transparent font-mono text-base tracking-[0.2em] text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-50 dark:placeholder:text-zinc-600"
            />
            <button
              type="button"
              onClick={onJoin}
              disabled={busy || joinCode.length !== 4}
              className="rounded-md bg-cobalt px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Join
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm sm:mt-4">
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Code</span>
        <button
          type="button"
          onClick={onCopyCode}
          disabled={!hasCode}
          data-testid="drop-code"
          title={hasCode ? 'Copy code' : undefined}
          className="group inline-flex min-h-10 items-center gap-1.5 rounded px-1 font-mono text-sm tracking-[0.14em] text-zinc-800 transition hover:text-cobalt disabled:opacity-40 dark:text-zinc-100 dark:hover:text-cobalt"
        >
          {hasCode ? code : '••••'}
          <Copy className="h-3.5 w-3.5 text-zinc-400 transition group-hover:text-cobalt" />
        </button>
        <span aria-hidden className="text-zinc-300 dark:text-zinc-600">
          ·
        </span>
        <QuietButton onClick={onQR} disabled={!hasCode} icon={<QrCode className="h-4 w-4" />}>
          QR code
        </QuietButton>
        <span aria-hidden className="text-zinc-300 dark:text-zinc-600">
          ·
        </span>
        <QuietButton onClick={onShare} disabled={!hasCode} icon={<Share2 className="h-4 w-4" />}>
          Share
        </QuietButton>
      </div>

      {queuedCount > 0 && (
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {queuedCount} file{queuedCount === 1 ? '' : 's'} queued
        </p>
      )}

      <a
        href={GITHUB_REPO}
        target="_blank"
        rel="noreferrer"
        className="group mt-6 inline-flex shrink-0 max-w-full items-center gap-2 text-center text-sm font-medium text-zinc-700 transition hover:text-zinc-950 sm:mt-10 dark:text-zinc-300 dark:hover:text-white"
      >
        <Star aria-hidden className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />
        <span className="underline decoration-zinc-300 decoration-dotted underline-offset-4 transition group-hover:decoration-zinc-500 dark:decoration-zinc-600 dark:group-hover:decoration-zinc-400">
          If this site helps, star it on GitHub
        </span>
        <ArrowUpRight
          aria-hidden
          className="h-4 w-4 shrink-0 text-zinc-400 transition group-hover:text-zinc-600 dark:text-zinc-500 dark:group-hover:text-zinc-300"
        />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </div>
  );
}

function PeerAvatar({ label }: { label: string }) {
  const initial = label.trim().charAt(0).toUpperCase() || '?';

  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/10 bg-black/[0.025] text-xs font-medium text-zinc-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300"
    >
      {initial}
    </span>
  );
}

function QuietButton({
  children,
  icon,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-zinc-600 transition hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-300 dark:hover:text-white"
    >
      {icon}
      {children}
    </button>
  );
}
