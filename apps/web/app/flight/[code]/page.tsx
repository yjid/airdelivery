'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  Folder,
  Link2,
  LogOut,
  RefreshCw,
  ScanQrCode,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { normalizeRoomCode } from '@airdelivery/protocol';
import { Badge } from '@/lib/badge';
import { useWebRTCActions, useWebRTCState } from '@/context/WebRTCContext';
import { MetricsSection } from '@/components/room/MetricSection';
import { QueueTray } from '@/components/room/QueueTray';
import { ConnectionDetails } from '@/components/room/ConnectionDetails';
import { useLocalNetworkPermission } from '@/hooks/useLocalNetworkPermission';
import AskToShareSection from '@/components/room/share';

export default function RoomPage() {
  const params = useParams();
  const code = typeof params.code === 'string' ? normalizeRoomCode(params.code) : '';
  const router = useRouter();

  const {
    connectToFlight,
    leaveFlight,
    handleFileSelect,
    cancelTransfer,
    cancelReceive,
    downloadFile,
    downloadAll,
    resumeTransfer,
    pauseTransfer,
    setAutoDownload,
  } = useWebRTCActions();

  const {
    roomCode,
    hostSessionId,
    sessionId,
    meta,
    recvQueue,
    queue,
    autoDownload,
    status,
    members,
    connection,
    error,
    memoryLimit,
  } = useWebRTCState();

  const [showQR, setShowQR] = useState(false);
  const [joining, setJoining] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const joiningRef = useRef(false);
  const localNetworkPermission = useLocalNetworkPermission();

  useEffect(() => {
    if (!code || roomCode === code || joiningRef.current) return;
    joiningRef.current = true;
    setJoining(true);
    void connectToFlight(code)
      .catch(() => undefined)
      .finally(() => {
        joiningRef.current = false;
        setJoining(false);
      });
  }, [code, roomCode, connectToFlight]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareUrl(`${window.location.origin}/flight/${code}`);
    }
  }, [code]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard permissions can be denied; the input remains selectable
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // The code is visible and selectable.
    }
  };

  const leave = () => {
    leaveFlight();
    router.push('/');
  };

  const connected = status === 'connected';
  const relayed = connection.path === 'relay';
  const remote = members.find((member) => member.sessionId !== sessionId);

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-8 text-zinc-900 sm:px-6 lg:px-8 dark:bg-zinc-950 dark:text-zinc-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-500">
                Drop
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <button
                  onClick={copyCode}
                  className="rounded-xl bg-zinc-100 px-3 py-1.5 text-lg font-bold tracking-[0.16em] text-zinc-900 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700"
                  title="Copy drop code"
                >
                  {copiedCode ? 'Copied!' : code || roomCode || '—'}
                </button>
                <Badge
                  color={
                    connected
                      ? 'green'
                      : status === 'failed' || status === 'closed'
                        ? 'red'
                        : 'yellow'
                  }
                >
                  {status}
                </Badge>
                {connected && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {relayed ? (
                      <WifiOff className="h-3.5 w-3.5" />
                    ) : (
                      <Wifi className="h-3.5 w-3.5" />
                    )}
                    {relayed ? 'Relayed via TURN' : 'Direct connection'}
                    {connection.rttMs != null ? ` · ${connection.rttMs} ms` : ''}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                {remote
                  ? `${remote.name} is in this drop.`
                  : 'Share the code or link. The other device joins instantly.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowQR(true)}
                className="inline-flex items-center gap-2 rounded-full bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
              >
                <ScanQrCode className="h-4 w-4" /> Share
              </button>
              <button
                onClick={copyLink}
                className="inline-flex items-center gap-2 rounded-full border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Link2 className="h-4 w-4" /> {copied ? 'Copied' : 'Copy link'}
              </button>
              <button
                onClick={leave}
                className="inline-flex items-center gap-2 rounded-full border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-600 transition hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-4 w-4" /> Leave
              </button>
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </p>
          )}
          {joining && (
            <p className="mt-4 inline-flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
              <RefreshCw className="h-4 w-4 animate-spin" /> Joining drop…
            </p>
          )}
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div
              className="flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-orange-400 bg-orange-50/30 p-6 text-center transition hover:bg-orange-50/60 dark:bg-orange-950/10 dark:hover:bg-orange-950/20"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const files = Array.from(event.dataTransfer.files);
                if (files.length > 0) {
                  handleFileSelect({
                    target: { files },
                  } as unknown as React.ChangeEvent<HTMLInputElement>);
                }
              }}
              onClick={() => document.getElementById('file-input')?.click()}
            >
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/25">
                <Folder className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Drop files or folders here
              </p>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                They stream directly to the other device — nothing is uploaded.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <span className="rounded-full bg-white px-4 py-2 text-sm font-medium text-zinc-700 shadow-sm dark:bg-zinc-800 dark:text-zinc-200">
                  Select files
                </span>
                <label
                  onClick={(event) => event.stopPropagation()}
                  className="cursor-pointer rounded-full border border-orange-400 px-4 py-2 text-sm font-medium text-orange-600 transition hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-950/30"
                >
                  Select folder
                  <input
                    type="file"
                    multiple
                    hidden
                    // @ts-expect-error webkitdirectory is not in React types
                    webkitdirectory="true"
                    onChange={handleFileSelect}
                  />
                </label>
              </div>
              <input id="file-input" type="file" multiple hidden onChange={handleFileSelect} />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> SHA-256 verified when
                possible
              </span>
              <span>
                In-memory limit: {Math.round(memoryLimit / (1024 * 1024))} MB · larger files use
                disk staging or a chosen folder
              </span>
            </div>
          </div>

          <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="mb-4 flex items-center gap-2">
              <Users className="h-4 w-4 text-orange-500" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Peers</h2>
            </div>
            <div className="space-y-2">
              <PeerRow name={`You${sessionId === hostSessionId ? ' · host' : ''}`} connected self />
              {remote ? (
                <PeerRow name={remote.name} connected={remote.connected !== false} />
              ) : (
                <div className="rounded-2xl border border-dashed border-zinc-200 p-4 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  Waiting for the other device. Share the code or link.
                </div>
              )}
            </div>

            <div className="mt-5 rounded-2xl bg-zinc-50 p-4 text-xs leading-relaxed text-zinc-500 dark:bg-zinc-800/50 dark:text-zinc-400">
              <p className="font-medium text-zinc-700 dark:text-zinc-300">
                How the connection works
              </p>
              <p className="mt-1">
                Devices get a few seconds to find a direct path. Only then is an encrypted TURN
                relay added, so a working local network stays at full speed. File contents never
                pass through signaling.
              </p>
            </div>

            <ConnectionDetails connection={connection} permission={localNetworkPermission} />
          </div>
        </section>

        <QueueTray
          title="Transfers"
          items={[...queue, ...recvQueue]}
          pauseTransfer={pauseTransfer}
          resumeTransfer={resumeTransfer}
          cancelTransfer={cancelTransfer}
          fileDownload={downloadFile}
          onDownloadAll={downloadAll}
          autoDownload={autoDownload}
          setAutoDownload={setAutoDownload}
          cancelReceive={cancelReceive}
        />

        <section className="grid gap-6 md:grid-cols-2">
          <MetricsSection meta={meta} />
          <AskToShareSection />
        </section>
      </div>

      {showQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-sm rounded-3xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <button
              onClick={() => setShowQR(false)}
              className="absolute right-4 top-3 text-2xl text-zinc-400 transition hover:text-orange-500"
              aria-label="Close"
            >
              ×
            </button>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-500">
              Join this drop
            </p>
            <h2 className="mt-1 text-xl font-bold text-zinc-950 dark:text-white">{code}</h2>
            <div className="mt-4 flex justify-center rounded-2xl bg-white p-3">
              <QRCodeSVG value={shareUrl} size={190} />
            </div>
            <div className="mt-4 flex gap-2">
              <input
                readOnly
                value={shareUrl}
                onFocus={(event) => event.target.select()}
                className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
              />
              <button
                onClick={copyLink}
                className="rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-zinc-900"
              >
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Scan on your phone, or send the link. One peer joins this drop.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

function PeerRow({ name, connected, self }: { name: string; connected: boolean; self?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-zinc-200 px-4 py-3 dark:border-zinc-800">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-500/10 text-orange-500">
          {self ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
        </div>
        <div>
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{name}</p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {connected ? 'Connected' : 'Offline — will reconnect'}
          </p>
        </div>
      </div>
      <span
        className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-zinc-400'}`}
        aria-hidden
      />
    </div>
  );
}
