'use client';

import { FolderOpen, HardDrive, LogOut, Upload } from 'lucide-react';
import type { ConnectionInfo } from '@/lib/peer';
import type { LocalNetworkPermission } from '@/hooks/useLocalNetworkPermission';
import { useSaveDirectory } from '@/hooks/useSaveDirectory';
import RoomPanel from './room-panel';
import { Action } from './ui';

export default function ConnectedView({
  remoteName,
  connection,
  permission,
  dragging,
  onPickFiles,
  onPickFolder,
  onLeave,
}: {
  remoteName: string;
  connection: ConnectionInfo;
  permission: LocalNetworkPermission;
  dragging: boolean;
  onPickFiles: () => void;
  onPickFolder: () => void;
  onLeave: () => void;
}) {
  const { name: savedTo, supported: fsSupported, choose } = useSaveDirectory();

  return (
    <div className="flex h-full w-full items-center justify-center overflow-y-auto p-4 sm:p-6">
      <RoomPanel
        remoteName={remoteName}
        connection={connection}
        permission={permission}
        dragging={dragging}
        dropAccent="green"
      >
        <div className="px-4 py-8 text-center sm:px-8 sm:py-10">
          <p className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            {dragging ? 'Drop files to send' : 'Ready to send'}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
            {dragging
              ? `Add files to your drop with ${remoteName}.`
              : `Drop files anywhere or choose what to send to ${remoteName}. Your files are encrypted in transit.`}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Action onClick={onPickFiles} variant="primary" icon={<Upload className="h-4 w-4" />}>
              Send files
            </Action>
            <Action onClick={onPickFolder} icon={<FolderOpen className="h-4 w-4" />}>
              Send folder
            </Action>
            {fsSupported && (
              <Action
                onClick={() => void choose()}
                icon={<HardDrive className="h-4 w-4" />}
                variant="quiet"
                title={savedTo ? `Saving incoming files to ${savedTo}` : 'Choose a save folder'}
              >
                {savedTo ? 'Change save folder' : 'Save folder'}
              </Action>
            )}
            <Action onClick={onLeave} icon={<LogOut className="h-4 w-4" />} variant="quiet">
              Leave
            </Action>
          </div>
          {fsSupported && (
            <p className="mx-auto mt-3 max-w-sm text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Receiving large files? Choose a save folder to write them straight to disk.
            </p>
          )}
        </div>
      </RoomPanel>
    </div>
  );
}
