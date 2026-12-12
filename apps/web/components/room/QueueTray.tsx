'use client';

import { memo, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  File,
  FolderOpen,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Switch } from '../ui/switch';
import {
  clearSaveDirectory,
  hasSaveDirectory,
  requestSaveDirectory,
  saveDirectoryName,
  supportsFSAccess,
} from '@/lib/fsAccess';

type QueueItem = {
  type: 'send' | 'receive';
  transferId: string;
  directoryPath?: string;
  name?: string;
  file?: File;
  progress?: number;
  status?: string;
  thumbnail?: string;
  blobUrl?: string;
  downloaded?: boolean;
  verified?: boolean;
  savedToFolder?: boolean;
  error?: string;
};

type QueueTrayProps = {
  title: string;
  items: QueueItem[];
  pauseTransfer?: (id: string) => void;
  resumeTransfer?: (id: string) => void;
  cancelTransfer?: (id: string) => void;
  cancelReceive?: (id: string) => void;
  fileDownload?: (item: QueueItem & { blobUrl: string }) => void;
  onDownloadAll?: () => void;
  autoDownload?: boolean;
  setAutoDownload?: (value: boolean) => void;
};

const statusLabels: Record<string, string> = {
  queued: 'Queued',
  sending: 'Sending',
  paused: 'Paused',
  done: 'Done',
  error: 'Error',
  canceled: 'Canceled',
  receiving: 'Receiving',
};

const TransferCard = memo(
  ({
    item,
    autoDownload,
    pauseTransfer,
    resumeTransfer,
    cancelTransfer,
    cancelReceive,
    fileDownload,
  }: {
    item: QueueItem;
    autoDownload?: boolean;
    pauseTransfer?: (id: string) => void;
    resumeTransfer?: (id: string) => void;
    cancelTransfer?: (id: string) => void;
    cancelReceive?: (id: string) => void;
    fileDownload?: (item: QueueItem & { blobUrl: string }) => void;
  }) => {
    const isReceive = item.type === 'receive';
    const label = item.file?.name || item.name || item.directoryPath || 'File';
    const done = item.status === 'done';
    const failed = item.status === 'error';

    return (
      <div className="relative flex w-52 flex-shrink-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900">
        <div className="absolute left-2 top-2 z-10 rounded-full bg-white/90 p-1 shadow dark:bg-zinc-800/90">
          {isReceive ? (
            <ArrowDown className="h-3.5 w-3.5 text-emerald-500" />
          ) : (
            <ArrowUp className="h-3.5 w-3.5 text-blue-500" />
          )}
        </div>

        {item.thumbnail ? (
          <div className="h-28 w-full bg-zinc-100 dark:bg-zinc-800">
            <img src={item.thumbnail} alt="" className="h-full w-full object-cover" />
          </div>
        ) : (
          <div className="flex h-28 w-full items-center justify-center bg-zinc-100 dark:bg-zinc-800">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-200 shadow-inner dark:bg-zinc-700">
              <File className="h-5 w-5 text-zinc-500 dark:text-zinc-400" />
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1 px-3 py-2 text-center">
          <span
            className="w-full truncate text-sm font-medium text-zinc-800 dark:text-zinc-100"
            title={label}
          >
            {label}
          </span>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className={`h-full transition-all duration-300 ${failed ? 'bg-red-500' : done ? 'bg-emerald-500' : 'bg-orange-500'}`}
              style={{ width: `${item.progress || 0}%` }}
            />
          </div>
          <div className="flex w-full items-center justify-between text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <span>{item.progress ?? 0}%</span>
            <span>{statusLabels[item.status || ''] || item.status}</span>
          </div>
          {item.verified === true && (
            <span className="inline-flex items-center justify-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3 w-3" /> Checksum verified
            </span>
          )}
          {item.verified === false && (
            <span className="inline-flex items-center justify-center gap-1 text-[10px] font-medium text-red-600 dark:text-red-400">
              <ShieldAlert className="h-3 w-3" /> Checksum mismatch
            </span>
          )}
          {item.error && (
            <span
              className="line-clamp-2 text-[10px] leading-tight text-red-500"
              title={item.error}
            >
              {item.error}
            </span>
          )}
          {isReceive && item.savedToFolder && done && (
            <span className="inline-flex items-center justify-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
              <CheckCircle2 className="h-3 w-3" /> Saved to folder
            </span>
          )}
        </div>

        <div className="mb-1 flex w-full items-center justify-center gap-2 py-2">
          {isReceive ? (
            <>
              {!done && item.status !== 'canceled' && (
                <button
                  className="rounded-full border border-red-200 bg-red-50 p-1.5 text-red-500 transition hover:bg-red-100 dark:border-red-800 dark:bg-red-900/30 dark:hover:bg-red-900/50"
                  onClick={() => cancelReceive?.(item.transferId)}
                  title="Cancel"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              {done && item.downloaded ? (
                <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Downloaded
                </p>
              ) : (
                done &&
                !autoDownload &&
                item.blobUrl && (
                  <button
                    className="rounded-full border border-blue-200 bg-blue-50 p-1.5 text-blue-500 transition hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-900/30 dark:hover:bg-blue-900/50"
                    onClick={() => fileDownload?.({ ...item, blobUrl: item.blobUrl! })}
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )
              )}
            </>
          ) : (
            <>
              {item.status === 'paused' && (
                <button
                  className="rounded-full border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-600 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/50"
                  onClick={() => resumeTransfer?.(item.transferId)}
                  title="Resume"
                >
                  <Play className="h-4 w-4" />
                </button>
              )}
              {item.status === 'sending' && (
                <button
                  className="rounded-full border border-amber-200 bg-amber-50 p-1.5 text-amber-600 transition hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-900/30 dark:hover:bg-amber-900/50"
                  onClick={() => pauseTransfer?.(item.transferId)}
                  title="Pause"
                >
                  <Pause className="h-4 w-4" />
                </button>
              )}
              {!done && item.status !== 'canceled' && (
                <button
                  className="rounded-full border border-red-200 bg-red-50 p-1.5 text-red-500 transition hover:bg-red-100 dark:border-red-800 dark:bg-red-900/30 dark:hover:bg-red-900/50"
                  onClick={() => cancelTransfer?.(item.transferId)}
                  title="Cancel"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  },
  (prev, next) =>
    prev.item.progress === next.item.progress &&
    prev.item.status === next.item.status &&
    prev.item.downloaded === next.item.downloaded &&
    prev.item.verified === next.item.verified &&
    prev.item.thumbnail === next.item.thumbnail &&
    prev.item.error === next.item.error &&
    prev.item.savedToFolder === next.item.savedToFolder &&
    prev.autoDownload === next.autoDownload,
);

TransferCard.displayName = 'TransferCard';

export function QueueTray({
  title,
  items,
  pauseTransfer,
  fileDownload,
  onDownloadAll,
  autoDownload,
  setAutoDownload,
  resumeTransfer,
  cancelTransfer,
  cancelReceive,
}: QueueTrayProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [fsSupported] = useState(() => supportsFSAccess());
  const [savedTo, setSavedTo] = useState<string | null>(
    hasSaveDirectory() ? saveDirectoryName() : null,
  );

  useEffect(() => {
    setSavedTo(hasSaveDirectory() ? saveDirectoryName() : null);
  }, [showSettings]);

  return (
    <div className="relative rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</h3>
        <div className="flex items-center gap-2">
          {onDownloadAll &&
            items.some((item) => item.status === 'done' && item.blobUrl && !item.downloaded) && (
              <button
                className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-medium text-white transition hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                onClick={onDownloadAll}
              >
                Download all
              </button>
            )}
          {typeof autoDownload !== 'undefined' && (
            <button
              className="rounded-full border border-zinc-200 px-3 py-1 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              onClick={() => setShowSettings((value) => !value)}
            >
              Download settings
            </button>
          )}
        </div>
      </div>

      {showSettings && typeof autoDownload !== 'undefined' && (
        <div className="absolute right-3 top-12 z-50 w-80 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Receiving</p>
            <button onClick={() => setShowSettings(false)} aria-label="Close settings">
              <X className="h-4 w-4 text-zinc-400" />
            </button>
          </div>

          <div className="mb-3 flex items-center gap-2">
            <Switch
              checked={autoDownload}
              onCheckedChange={setAutoDownload}
              id="auto-download-toggle"
            />
            <label htmlFor="auto-download-toggle" className="text-sm dark:text-zinc-200">
              Auto-download verified files
            </label>
          </div>

          {fsSupported && (
            <button
              className="mb-3 flex w-full items-center gap-2 rounded-xl border border-orange-300 px-3 py-2 text-left text-xs font-medium text-orange-600 transition hover:bg-orange-50 dark:border-orange-800 dark:text-orange-400 dark:hover:bg-orange-950/20"
              onClick={async () => {
                if (savedTo) {
                  clearSaveDirectory();
                  setSavedTo(null);
                } else {
                  setSavedTo(await requestSaveDirectory());
                }
              }}
            >
              <FolderOpen className="h-4 w-4" />
              {savedTo
                ? `Saving to ${savedTo} — tap to unset`
                : 'Choose a save folder (Chrome/Edge)'}
            </button>
          )}

          <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            A chosen folder streams any size straight to disk. Without one, small files stay in
            memory and large files use OPFS. Firefox/Safari can receive files up to the memory
            limit.
          </p>
        </div>
      )}

      <div className="flex gap-3 overflow-x-auto p-1">
        {items.length === 0 ? (
          <div className="flex h-44 w-full flex-col items-center justify-center text-zinc-400 dark:text-zinc-600">
            <File className="mb-2 h-7 w-7" />
            <span className="text-sm">No transfers yet</span>
          </div>
        ) : (
          items.map((item) => (
            <TransferCard
              key={item.transferId}
              item={item}
              autoDownload={autoDownload}
              pauseTransfer={pauseTransfer}
              resumeTransfer={resumeTransfer}
              cancelTransfer={cancelTransfer}
              cancelReceive={cancelReceive}
              fileDownload={fileDownload}
            />
          ))
        )}
      </div>
    </div>
  );
}
