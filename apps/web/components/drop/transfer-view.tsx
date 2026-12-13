'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bug,
  CheckCircle2,
  Code2,
  Download,
  File,
  FileArchive,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  LogOut,
  Pause,
  Play,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { RecvTransfer, SendTransfer } from '@/hooks/useFileTransfer';
import type { ConnectionInfo } from '@/lib/peer';
import type { LocalNetworkPermission } from '@/hooks/useLocalNetworkPermission';
import { formatBytes, formatEta, formatSpeed } from '@/lib/format';
import { getDebugSnapshot, openDebugLog, subscribeDebug } from '@/lib/debug';
import { Switch } from '@/components/ui/switch';
import { useSaveDirectory } from '@/hooks/useSaveDirectory';
import RoomPanel from './room-panel';
import { Action } from './ui';

type Meta = {
  totalSent: number;
  totalReceived: number;
  sendSpeedBps: number;
  receiveSpeedBps: number;
};

const statusLabels: Record<string, string> = {
  queued: 'Queued',
  sending: 'Sending',
  finishing: 'Finishing',
  paused: 'Paused',
  done: 'Done',
  error: 'Error',
  canceled: 'Canceled',
  receiving: 'Receiving',
};

export default function TransferView({
  queue,
  recvQueue,
  remoteName,
  meta,
  connection,
  permission,
  dragging,
  autoDownload,
  setAutoDownload,
  onPickFiles,
  onPickFolder,
  onPause,
  onResume,
  onCancel,
  onCancelReceive,
  onRemove,
  onDownload,
  onDownloadAll,
  onClear,
  onLeave,
}: {
  queue: SendTransfer[];
  recvQueue: RecvTransfer[];
  remoteName: string;
  meta: Meta;
  connection: ConnectionInfo;
  permission: LocalNetworkPermission;
  dragging: boolean;
  autoDownload: boolean;
  setAutoDownload: (value: boolean) => void;
  onPickFiles: () => void;
  onPickFolder: () => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
  onCancelReceive: (id: string) => void;
  onRemove: (item: SendTransfer | RecvTransfer) => void;
  onDownload: (item: RecvTransfer & { blobUrl: string }) => void;
  onDownloadAll: () => void;
  onClear: () => void;
  onLeave: () => void;
}) {
  const {
    name: savedTo,
    supported: fsSupported,
    choose: chooseSaveFolder,
    clear,
  } = useSaveDirectory();
  const [receiveSettingsOpen, setReceiveSettingsOpen] = useState(false);
  const debug = useSyncExternalStore(subscribeDebug, getDebugSnapshot, getDebugSnapshot);
  const [activeDirection, setActiveDirection] = useState<'send' | 'receive'>(() =>
    queue.length > 0 ? 'send' : 'receive',
  );
  const previousCounts = useRef({
    send: queue.length,
    receive: recvQueue.length,
  });

  useEffect(() => {
    if (!receiveSettingsOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setReceiveSettingsOpen(false);
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [receiveSettingsOpen]);

  /*
   * Follow a new transfer into the other direction only when the current tab is
   * empty. Comparing counts (instead of just checking emptiness) keeps an
   * explicit tab choice — like opening an empty Receiving tab while sending —
   * from snapping back to the previous tab.
   */
  useEffect(() => {
    const previous = previousCounts.current;
    previousCounts.current = { send: queue.length, receive: recvQueue.length };

    if (queue.length === 0 && recvQueue.length > previous.receive) {
      setActiveDirection('receive');
    } else if (recvQueue.length === 0 && queue.length > previous.send) {
      setActiveDirection('send');
    }
  }, [queue.length, recvQueue.length]);

  const sendTotal = queue.reduce((sum, item) => sum + item.file.size, 0);
  const sendDone = queue.reduce((sum, item) => sum + item.file.size * (item.progress / 100), 0);
  const sendPercent = sendTotal > 0 ? Math.min(100, (sendDone / sendTotal) * 100) : 0;
  const sendEta = meta.sendSpeedBps > 0 ? (sendTotal - sendDone) / meta.sendSpeedBps : null;

  const recvTotal = recvQueue.reduce((sum, item) => sum + item.size, 0);
  const recvDone = recvQueue.reduce((sum, item) => sum + item.size * (item.progress / 100), 0);
  const recvPercent = recvTotal > 0 ? Math.min(100, (recvDone / recvTotal) * 100) : 0;
  const recvEta = meta.receiveSpeedBps > 0 ? (recvTotal - recvDone) / meta.receiveSpeedBps : null;

  const anythingDownloadable = recvQueue.some(
    (item) => item.status === 'done' && item.blobUrl && !item.downloaded,
  );
  const activeQueue = activeDirection === 'send' ? queue : recvQueue;
  const activeTotal = activeDirection === 'send' ? sendTotal : recvTotal;
  const activeDone = activeDirection === 'send' ? sendDone : recvDone;
  const activePercent = activeDirection === 'send' ? sendPercent : recvPercent;
  const activeSpeed = activeDirection === 'send' ? meta.sendSpeedBps : meta.receiveSpeedBps;
  const activeEta = activeDirection === 'send' ? sendEta : recvEta;

  return (
    <div className="relative h-[calc(100svh-3.5rem)] min-h-0 w-full overflow-hidden md:h-full">
      <div className="flex h-full min-h-0 items-center justify-center px-2 pt-0 pb-0 sm:-translate-y-3 sm:px-5 sm:pt-1 sm:pb-12">
        <RoomPanel
          remoteName={remoteName}
          connection={connection}
          permission={permission}
          wide
          dragging={dragging}
          dropAccent={activeDirection === 'send' ? 'blue' : 'green'}
          toolbar={
            <div className="mt-3 w-full self-center sm:max-w-md">
              <div
                role="tablist"
                aria-label="Transfer direction"
                className="grid shrink-0 grid-cols-2 rounded-xl bg-black/[0.05] p-1 dark:bg-white/[0.06]"
              >
                <button
                  type="button"
                  id="sending-tab"
                  role="tab"
                  aria-selected={activeDirection === 'send'}
                  aria-controls="transfer-tab-panel"
                  onClick={() => setActiveDirection('send')}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition ${
                    activeDirection === 'send'
                      ? 'bg-cobalt text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  Sending
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                      activeDirection === 'send'
                        ? 'bg-white/20 text-white'
                        : 'bg-black/[0.06] dark:bg-white/[0.08]'
                    }`}
                  >
                    {queue.length}
                  </span>
                </button>
                <button
                  type="button"
                  id="receiving-tab"
                  role="tab"
                  aria-selected={activeDirection === 'receive'}
                  aria-controls="transfer-tab-panel"
                  onClick={() => setActiveDirection('receive')}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition ${
                    activeDirection === 'receive'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  Receiving
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                      activeDirection === 'receive'
                        ? 'bg-white/20 text-white'
                        : 'bg-black/[0.06] dark:bg-white/[0.08]'
                    }`}
                  >
                    {recvQueue.length}
                  </span>
                </button>
              </div>
            </div>
          }
        >
          <section
            role="tabpanel"
            id="transfer-tab-panel"
            aria-labelledby={activeDirection === 'send' ? 'sending-tab' : 'receiving-tab'}
            className="flex min-h-0 flex-1 flex-col"
            aria-label={activeDirection === 'send' ? 'Files being sent' : 'Files being received'}
          >
            <div className="mb-2 flex shrink-0 flex-wrap items-end justify-between gap-3 lg:mb-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-700 dark:text-zinc-200">
                  {dragging
                    ? `Drop files to send to ${remoteName}`
                    : `${activeDirection === 'send' ? 'To' : 'From'} ${remoteName} · ${activeQueue.length} file${activeQueue.length === 1 ? '' : 's'}`}
                </p>
              </div>
              <TransferStats
                completed={activeDone}
                total={activeTotal}
                speed={activeSpeed}
                eta={activeEta}
                percent={activePercent}
              />
            </div>
            {activeQueue.length > 0 ? (
              <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-x-3 gap-y-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 lg:gap-x-4 lg:gap-y-3 xl:grid-cols-8">
                {activeQueue.map((item) => (
                  <TransferTile
                    key={item.transferId}
                    item={item}
                    autoDownload={autoDownload}
                    showDebug={debug.capsule}
                    onPause={onPause}
                    onResume={onResume}
                    onCancel={onCancel}
                    onCancelReceive={onCancelReceive}
                    onRemove={onRemove}
                    onDownload={onDownload}
                  />
                ))}
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-black/10 px-4 py-8 text-center dark:border-white/10">
                {activeDirection === 'send' ? (
                  <Upload className="h-7 w-7 text-zinc-400" />
                ) : (
                  <Download className="h-7 w-7 text-zinc-400" />
                )}
                <p className="mt-2 text-sm font-medium text-zinc-700 dark:text-zinc-200">
                  No files {activeDirection === 'send' ? 'being sent' : 'received yet'}
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Files will appear here when the transfer starts.
                </p>
              </div>
            )}
          </section>

          <div className="mt-auto flex shrink-0 flex-wrap items-center justify-center gap-1.5 pt-3 sm:gap-2 sm:pt-4">
            {activeDirection === 'receive' && anythingDownloadable && (
              <Action
                onClick={onDownloadAll}
                variant="primary"
                icon={<Download className="h-4 w-4" />}
              >
                Download all
              </Action>
            )}
            <Action onClick={onPickFiles} icon={<Upload className="h-4 w-4" />}>
              Send more
            </Action>
            <Action onClick={onPickFolder} icon={<FolderOpen className="h-4 w-4" />}>
              Send folder
            </Action>
            <button
              type="button"
              onClick={() => setReceiveSettingsOpen(true)}
              aria-label="Receive settings"
              title="Receive settings"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-600 transition hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <Settings className="h-4 w-4" />
            </button>
            {debug.capsule && (
              <button
                type="button"
                onClick={openDebugLog}
                aria-label="Open debug log"
                title="Open debug log"
                data-testid="debug-log-inline-button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-600 transition hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <Bug className="h-4 w-4" />
              </button>
            )}
            <Action onClick={onClear} variant="quiet">
              Clear list
            </Action>
            <Action onClick={onLeave} icon={<LogOut className="h-4 w-4" />} variant="quiet">
              Leave
            </Action>
          </div>
        </RoomPanel>
      </div>
      {receiveSettingsOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setReceiveSettingsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="receive-settings-title"
            className="w-full max-w-md rounded-2xl bg-[var(--paper)] p-6 text-zinc-900 shadow-xl dark:bg-zinc-900 dark:text-zinc-100"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="receive-settings-title" className="text-lg font-semibold">
                Receive settings
              </h2>
              <button
                type="button"
                onClick={() => setReceiveSettingsOpen(false)}
                aria-label="Close receive settings"
                className="rounded-full p-2 text-zinc-500 transition hover:bg-black/5 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 flex flex-col gap-4 text-sm text-zinc-600 dark:text-zinc-300">
              <label className="flex items-center gap-2">
                <Switch
                  checked={autoDownload}
                  onCheckedChange={setAutoDownload}
                  id="auto-download-toggle"
                />
                Auto-download verified files
              </label>
              {fsSupported && (
                <button
                  type="button"
                  onClick={async () => {
                    if (savedTo) clear();
                    else await chooseSaveFolder();
                  }}
                  className="inline-flex w-fit items-center gap-1.5 rounded-full bg-cobalt/10 px-3 py-1.5 text-cobalt transition hover:bg-cobalt/15"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  {savedTo ? `Saving to ${savedTo}` : 'Choose a save folder'}
                </button>
              )}
              <p className="leading-relaxed text-zinc-500 dark:text-zinc-400">
                Without a folder, small files stay in memory and larger ones use OPFS. Keep both
                tabs open until the transfer finishes.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TransferStats({
  completed,
  total,
  speed,
  eta,
  percent,
}: {
  completed: number;
  total: number;
  speed: number;
  eta: number | null;
  percent: number;
}) {
  return (
    <div
      className="text-right text-xs tabular-nums text-zinc-500 dark:text-zinc-400"
      title={`${Math.round(percent)}% complete`}
    >
      <p className="font-medium text-zinc-700 dark:text-zinc-300">
        {formatBytes(completed)} / {formatBytes(total)}
      </p>
      <p>
        {formatSpeed(speed)}
        {percent < 100 && speed > 0 ? ` · ${formatEta(eta)}` : ''}
      </p>
    </div>
  );
}

function TransferTile({
  item,
  autoDownload,
  showDebug,
  onPause,
  onResume,
  onCancel,
  onCancelReceive,
  onRemove,
  onDownload,
}: {
  item: SendTransfer | RecvTransfer;
  autoDownload: boolean;
  showDebug: boolean;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
  onCancelReceive: (id: string) => void;
  onRemove: (item: SendTransfer | RecvTransfer) => void;
  onDownload: (item: RecvTransfer & { blobUrl: string }) => void;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [popupPosition, setPopupPosition] = useState<{ left: number; top: number } | null>(null);
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null);
  const tileRef = useRef<HTMLElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const showDetails = detailsOpen;
  const send = item.type === 'send';
  const name = item.name;
  const size = send ? item.file.size : item.size;
  const progress = Math.max(0, Math.min(100, item.progress || 0));
  const done = item.status === 'done';
  const failed = item.status === 'error';
  const receive = send ? undefined : item;
  const thumbnail = item.thumbnail;
  const extension = getFileExtension(name);
  const FileIcon = getFileIcon(extension);
  const relativePath = item.directoryPath !== name ? item.directoryPath : null;
  const speed = send ? item.speedBps : 0;
  const ringColor = failed ? 'text-red-500' : done ? 'text-emerald-500' : 'text-cobalt';
  const statusText = statusLabels[item.status] ?? item.status;
  const cardStatus =
    receive?.status === 'paused'
      ? 'Paused by sender'
      : receive?.savedToFolder && done
        ? 'Saved to folder'
        : receive?.downloaded && done
          ? 'Downloaded'
          : receive?.verified === true
            ? 'Checksum verified'
            : receive?.verified === false
              ? 'Checksum mismatch'
              : statusText;
  const canDownload = Boolean(
    receive && done && !autoDownload && receive.blobUrl && !receive.downloaded,
  );
  const isActivelyTransferring =
    item.status === 'sending' || item.status === 'receiving' || item.status === 'finishing';
  const showPercent = item.status === 'sending' || item.status === 'receiving';

  useEffect(() => {
    if (!showDetails) {
      setPopupPosition(null);
      return;
    }

    const updatePosition = () => {
      const rect = tileRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = 256;
      const gap = 12;
      const left =
        rect.right + width + gap <= window.innerWidth
          ? rect.right + gap
          : Math.max(8, rect.left - width - gap);
      const maxTop = Math.max(8, window.innerHeight - 268);
      const top = Math.min(Math.max(8, rect.top), maxTop);
      setPopupPosition({ left, top });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (tileRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      setDetailsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDetailsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [showDetails]);

  return (
    <article
      ref={tileRef}
      className={`group relative min-w-0 transition-transform duration-200 hover:-translate-y-0.5 ${
        showDetails ? 'z-20' : ''
      }`}
      onContextMenu={(event) => {
        event.preventDefault();
        setDetailsOpen((open) => !open);
      }}
    >
      <div className="rounded-xl border border-black/10 bg-white/70 px-2.5 py-2.5 shadow-sm dark:border-white/15 dark:bg-white/[0.075] sm:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/[0.05] dark:bg-white/[0.08]">
            {thumbnail && failedThumbnail !== thumbnail ? (
              <img
                src={thumbnail}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                onError={() => setFailedThumbnail(thumbnail)}
                className="h-full w-full object-cover"
              />
            ) : (
              <FileIcon className="h-6 w-6 text-cobalt" strokeWidth={1.6} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-[13px] font-medium leading-5 text-zinc-900 dark:text-zinc-100"
              title={name}
            >
              {name || 'File'}
            </p>
            <p className="truncate text-xs leading-4 text-zinc-500 dark:text-zinc-400">
              {formatBytes(size)} · {cardStatus}
              {showPercent ? ` · ${Math.round(progress)}%` : ''}
            </p>
            {isActivelyTransferring && (
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    failed ? 'bg-red-500' : 'bg-cobalt'
                  }`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {send && item.status === 'paused' && (
              <button
                type="button"
                title="Resume transfer"
                aria-label={`Resume ${name || 'file'} transfer`}
                onClick={() => onResume(item.transferId)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black/[0.05] text-zinc-700 transition hover:bg-black/[0.1] dark:bg-white/[0.08] dark:text-zinc-200"
              >
                <Play className="h-4 w-4" />
              </button>
            )}
            {send && item.status === 'sending' && (
              <button
                type="button"
                title="Pause transfer"
                aria-label={`Pause ${name || 'file'} transfer`}
                onClick={() => onPause(item.transferId)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-black/[0.05] text-zinc-700 transition hover:bg-black/[0.1] dark:bg-white/[0.08] dark:text-zinc-200"
              >
                <Pause className="h-4 w-4" />
              </button>
            )}
            {item.status !== 'done' && item.status !== 'error' && item.status !== 'canceled' && (
              <button
                type="button"
                title="Cancel transfer"
                aria-label={`Cancel ${name || 'file'} transfer`}
                onClick={() =>
                  send ? onCancel(item.transferId) : onCancelReceive(item.transferId)
                }
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-red-500/10 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-300"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            {canDownload && receive?.blobUrl && receive && (
              <button
                type="button"
                title="Download"
                aria-label="Download received file"
                onClick={() => onDownload({ ...receive, blobUrl: receive.blobUrl! })}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-cobalt text-white transition hover:opacity-90"
              >
                <Download className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              title="Remove from list"
              aria-label={`Remove ${name || 'file'} from the list`}
              onClick={() => onRemove(item)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-red-500/10 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-300"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="hidden sm:block">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black/[0.04] dark:bg-white/[0.06]">
          {thumbnail && failedThumbnail !== thumbnail ? (
            <img
              src={thumbnail}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setFailedThumbnail(thumbnail)}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-cobalt">
              <FileIcon className="h-8 w-8 stroke-[1.4] sm:h-10 sm:w-10" />
              <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-zinc-500 dark:bg-white/[0.08] dark:text-zinc-400">
                {extension}
              </span>
            </div>
          )}

          <div
            role="progressbar"
            aria-label={`${name || 'File'} transfer progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
            aria-valuetext={`${cardStatus}, ${Math.round(progress)}%`}
            className={`absolute bottom-2.5 right-2.5 flex items-center justify-center ${
              isActivelyTransferring
                ? 'h-11 w-11 rounded-full bg-white/95 shadow-md ring-1 ring-black/10 backdrop-blur dark:bg-zinc-950/90 dark:ring-white/10'
                : 'h-8 w-8'
            }`}
          >
            {isActivelyTransferring ? (
              <>
                <svg viewBox="0 0 36 36" className={`h-10 w-10 -rotate-90 ${ringColor}`}>
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.18"
                    strokeWidth="2"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r="15"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeDasharray={`${(progress / 100) * 94.25} 94.25`}
                    strokeLinecap="round"
                    className="transition-[stroke-dasharray] duration-500 ease-out"
                  />
                </svg>
                <span
                  aria-hidden="true"
                  className="absolute text-[10px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-200"
                >
                  {Math.round(progress)}%
                </span>
              </>
            ) : (
              <span
                aria-hidden="true"
                className={`h-3.5 w-3.5 rounded-full shadow-sm ${
                  done
                    ? 'bg-emerald-500'
                    : failed
                      ? 'bg-red-500'
                      : item.status === 'paused'
                        ? 'bg-amber-500'
                        : item.status === 'queued'
                          ? 'bg-zinc-500'
                          : 'bg-zinc-400'
                }`}
              />
            )}
          </div>

          <button
            type="button"
            aria-label={`Remove ${name || 'file'} from the list`}
            title="Remove from list"
            onClick={() => onRemove(item)}
            className="absolute right-2 top-2 z-10 hidden h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white shadow-sm backdrop-blur transition hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:inline-flex sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
          >
            <Trash2 className="h-4 w-4" />
          </button>

          <div className="absolute left-2 top-2 z-10 flex items-center gap-1">
            {send && item.status === 'paused' && (
              <button
                type="button"
                title="Resume transfer"
                aria-label={`Resume ${name || 'file'} transfer`}
                onClick={() => onResume(item.transferId)}
                className="hidden h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white shadow-sm backdrop-blur transition hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:inline-flex sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              >
                <Play className="h-4 w-4" />
              </button>
            )}
            {send && item.status === 'sending' && (
              <button
                type="button"
                title="Pause transfer"
                aria-label={`Pause ${name || 'file'} transfer`}
                onClick={() => onPause(item.transferId)}
                className="hidden h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white shadow-sm backdrop-blur transition hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:inline-flex sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              >
                <Pause className="h-4 w-4" />
              </button>
            )}
            {item.status !== 'done' && item.status !== 'error' && item.status !== 'canceled' && (
              <button
                type="button"
                title="Cancel transfer"
                aria-label={`Cancel ${name || 'file'} transfer`}
                onClick={() =>
                  send ? onCancel(item.transferId) : onCancelReceive(item.transferId)
                }
                className="hidden h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white shadow-sm backdrop-blur transition hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:inline-flex sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 min-w-0">
          <div className="flex min-w-0 items-center gap-1">
            <p
              className="min-w-0 flex-1 truncate text-xs font-medium text-zinc-800 dark:text-zinc-100"
              title={name}
            >
              {send ? (
                <ArrowUpRight className="mr-1 inline h-3 w-3 text-cobalt" />
              ) : (
                <ArrowDownLeft className="mr-1 inline h-3 w-3 text-cobalt" />
              )}
              {name || 'File'}
            </p>
          </div>
          {relativePath && (
            <p
              className="mt-0.5 truncate text-[11px] text-zinc-500 dark:text-zinc-400"
              title={relativePath}
            >
              {relativePath}
            </p>
          )}
          <div className="mt-0.5 flex items-center justify-between gap-1">
            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400" title={cardStatus}>
              {formatBytes(size)} · {cardStatus}
              {showPercent && <> · {Math.round(progress)}%</>}
            </p>
            {canDownload && receive?.blobUrl && receive && (
              <RowButton
                title="Download"
                label="Download received file"
                onClick={() => onDownload({ ...receive, blobUrl: receive.blobUrl! })}
              >
                <Download className="h-3.5 w-3.5" />
              </RowButton>
            )}
          </div>
        </div>
      </div>
      {showDetails &&
        popupPosition &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popupRef}
            role="region"
            aria-label={`Details for ${name || 'file'}`}
            onContextMenu={(event) => event.stopPropagation()}
            className="fixed z-[100] max-h-[min(260px,calc(100dvh-1rem))] w-64 overflow-y-auto rounded-xl bg-zinc-950/95 p-3 text-white shadow-xl ring-1 ring-white/10 backdrop-blur-sm"
            style={popupPosition}
          >
            <div>
              <p className="line-clamp-2 text-xs font-medium leading-snug">{name || 'File'}</p>
              <p className="mt-1 text-[11px] text-white/65">
                {statusText} · {formatBytes(size)}
              </p>
              {relativePath && (
                <p
                  className="mt-1 line-clamp-2 break-all text-[11px] text-white/65"
                  title={relativePath}
                >
                  {relativePath}
                </p>
              )}
              {speed > 0 && (
                <p className="mt-0.5 text-[11px] text-white/65">{formatSpeed(speed)}</p>
              )}
              {receive?.verified === true && (
                <div
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2 py-1 text-[11px] font-medium text-emerald-300"
                  title={
                    receive.verifiedBy === 'blake3'
                      ? 'BLAKE3 checksum matched'
                      : receive.verifiedBy === 'sha256'
                        ? 'Verified with the legacy SHA-256 digest'
                        : receive.verifiedBy === 'crc32'
                          ? 'BLAKE3 disagreed, but CRC32 confirms the received bytes are intact'
                          : 'Checksum verified'
                  }
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {receive.verifiedBy === 'crc32'
                      ? 'Verified · CRC'
                      : receive.verifiedBy === 'sha256'
                        ? 'Verified · SHA-256'
                        : 'Verified'}
                  </span>
                </div>
              )}
              {receive?.verified === false && (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-red-300">
                  <ShieldAlert className="h-3 w-3" /> Checksum mismatch
                </p>
              )}
              {receive?.savedToFolder && done && (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Saved to folder
                </p>
              )}
              {item.error && (
                <div className="mt-1">
                  <p
                    className="line-clamp-3 break-words text-[11px] text-red-300"
                    title={item.error}
                  >
                    {item.error}
                  </p>
                  {showDebug && (
                    <button
                      type="button"
                      onClick={openDebugLog}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-white/70 underline underline-offset-2 transition hover:text-white"
                    >
                      <Bug className="h-3 w-3" aria-hidden />
                      Open debug log
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </article>
  );
}

function getFileExtension(name: string) {
  const filename = name.split('/').pop() ?? '';
  const dot = filename.lastIndexOf('.');
  if (dot <= 0 || dot === filename.length - 1) return 'FILE';
  return filename.slice(dot + 1, dot + 6).toUpperCase();
}

function getFileIcon(extension: string) {
  if (['PNG', 'JPG', 'JPEG', 'GIF', 'WEBP', 'BMP', 'TIFF', 'SVG'].includes(extension)) {
    return FileImage;
  }
  if (['MP4', 'MOV', 'WEBM', 'MKV', 'AVI'].includes(extension)) return FileVideo;
  if (['MP3', 'WAV', 'OGG', 'M4A', 'FLAC'].includes(extension)) return FileAudio;
  if (['ZIP', 'RAR', '7Z', 'TAR', 'GZ'].includes(extension)) return FileArchive;
  if (['TXT', 'MD', 'PDF', 'DOC', 'DOCX', 'RTF'].includes(extension)) return FileText;
  if (['JS', 'TS', 'JSX', 'TSX', 'CSS', 'HTML', 'JSON', 'PY', 'GO', 'RS'].includes(extension)) {
    return Code2;
  }
  return File;
}

function RowButton({
  title,
  label,
  onClick,
  children,
}: {
  title: string;
  label?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label ?? title}
      title={title}
      onClick={onClick}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-zinc-600 transition hover:bg-black/5 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
    >
      {children}
    </button>
  );
}
