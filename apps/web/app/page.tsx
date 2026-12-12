'use client';

import React, { useRef, useState, type DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  FolderOpen,
  Gauge,
  Github,
  Lock,
  ShieldCheck,
  UploadCloud,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { normalizeRoomCode } from '@airdelivery/protocol';
import { useWebRTCActions, useWebRTCState } from '@/context/WebRTCContext';

export default function MainPage() {
  const router = useRouter();
  const { createRoom, connectToFlight, handleFileSelect, leaveFlight } = useWebRTCActions();
  const { roomCode, status, error, queue, recvQueue } = useWebRTCState();

  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);

  const transferCount = queue.length + recvQueue.length;

  async function startWithFiles(files: FileList | File[]) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setLocalError(null);
    try {
      let target = roomCode;
      if (!target) target = await createRoom();
      router.push(`/flight/${target}`);
      handleFileSelect({ target: { files } } as unknown as React.ChangeEvent<HTMLInputElement>);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not start the drop.');
    } finally {
      setBusy(false);
    }
  }

  async function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);

    const items = Array.from(event.dataTransfer.items ?? []);
    const files: File[] = [];
    for (const item of items) {
      if (item.kind !== 'file') continue;
      const file = item.getAsFile();
      if (file) files.push(file);
    }
    if (files.length === 0) files.push(...Array.from(event.dataTransfer.files));
    await startWithFiles(files);
  }

  async function join() {
    const value = code.trim();
    if (!value) return;
    setBusy(true);
    setLocalError(null);
    try {
      await connectToFlight(value);
      router.push(`/flight/${normalizeRoomCode(value)}`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not join that drop.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative mx-auto max-w-6xl px-5 pb-20 pt-10 sm:px-8 lg:pt-16">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(70%_60%_at_50%_0%,rgba(249,115,22,0.12),transparent)] dark:bg-[radial-gradient(70%_60%_at_50%_0%,rgba(249,115,22,0.10),transparent)]" />

      <div className="grid items-start gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <section className="pt-4 lg:pt-10">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Direct browser-to-browser · no uploads
          </div>

          <h1 className="max-w-2xl text-4xl font-black leading-[1.05] tracking-tight text-zinc-950 sm:text-6xl dark:text-white">
            Send files at the
            <span className="block bg-gradient-to-r from-orange-500 to-amber-500 bg-clip-text text-transparent">
              speed of your network.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
            AirDelivery moves bytes straight between devices with WebRTC. No accounts, no uploads,
            no server-side size limit. Same Wi-Fi is ridiculously fast; the internet works too, with
            an automatic relay when NAT gets in the way.
          </p>

          <div className="mt-7 flex flex-wrap gap-2">
            {[
              { icon: Zap, label: 'No upload step' },
              { icon: Lock, label: 'DTLS encrypted' },
              { icon: Gauge, label: 'Live speed + ETA' },
              { icon: ShieldCheck, label: 'Checksum verified' },
            ].map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              >
                <Icon className="h-3.5 w-3.5 text-orange-500" />
                {label}
              </span>
            ))}
          </div>
        </section>

        <section className="relative">
          <div className="rounded-[2rem] border border-zinc-200 bg-white p-5 shadow-[0_24px_80px_-32px_rgba(0,0,0,0.35)] sm:p-7 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-500">
                  New drop
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  {roomCode ? 'You have an active drop' : 'Pick a file or folder'}
                </h2>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-500">
                <Wifi className="h-5 w-5" />
              </div>
            </div>

            {roomCode ? (
              <div className="space-y-4">
                <div className="rounded-2xl bg-zinc-50 p-4 dark:bg-zinc-900">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">Drop code</p>
                      <code className="text-xl font-bold tracking-widest text-zinc-950 dark:text-white">
                        {roomCode}
                      </code>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm dark:bg-zinc-800 dark:text-zinc-300">
                      {status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    {transferCount} transfer{transferCount === 1 ? '' : 's'} in this session
                  </p>
                </div>
                <button
                  onClick={() => router.push(`/flight/${roomCode}`)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  Open drop <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    leaveFlight();
                    setLocalError(null);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                >
                  <X className="h-4 w-4" /> Close drop
                </button>
              </div>
            ) : (
              <>
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInput.current?.click()}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') fileInput.current?.click();
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={`flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
                    dragging
                      ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/20'
                      : 'border-zinc-300 bg-zinc-50/70 hover:border-orange-400 hover:bg-orange-50/40 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:border-orange-500 dark:hover:bg-orange-950/10'
                  }`}
                >
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg shadow-orange-500/25">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {busy ? 'Starting your drop…' : dragging ? 'Drop it' : 'Drop files here'}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    or click to select. Folders keep their structure.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <span className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 shadow-sm dark:bg-zinc-800 dark:text-zinc-300">
                      Select files
                    </span>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        folderInput.current?.click();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 shadow-sm transition hover:text-orange-600 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:text-orange-400"
                    >
                      <FolderOpen className="h-3.5 w-3.5" /> Folder
                    </button>
                  </div>
                </div>

                <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-widest text-zinc-400">
                  <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                  or join
                  <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                </div>

                <div className="flex gap-2">
                  <input
                    value={code}
                    onChange={(event) => setCode(event.target.value.toUpperCase())}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void join();
                    }}
                    placeholder="7KQ2-M9XA"
                    aria-label="Drop code"
                    className="min-w-0 flex-1 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3 font-mono text-sm tracking-widest text-zinc-900 outline-none ring-orange-500/30 transition focus:ring-2 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                  <button
                    onClick={() => void join()}
                    disabled={busy || code.trim().length < 8}
                    className="inline-flex items-center justify-center rounded-2xl bg-orange-500 px-4 py-3 text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Join drop"
                  >
                    <ArrowRight className="h-5 w-5" />
                  </button>
                </div>
              </>
            )}

            {(localError || error) && (
              <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-950/30 dark:text-red-300">
                {localError || error}
              </p>
            )}

            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-zinc-400 dark:text-zinc-500">
              <Check className="h-3 w-3" /> No files are stored on our servers.
            </p>
          </div>

          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            onChange={(event) => void startWithFiles(event.target.files ?? [])}
          />
          <input
            ref={folderInput}
            type="file"
            multiple
            hidden
            // @ts-expect-error webkitdirectory is not in the React types
            webkitdirectory="true"
            onChange={(event) => void startWithFiles(event.target.files ?? [])}
          />
        </section>
      </div>

      <section className="mt-12 grid gap-3 sm:grid-cols-3">
        {[
          ['01', 'Drop a file', 'Create a one-time room instantly.'],
          ['02', 'Share the code', 'QR, link, or 8-character code.'],
          ['03', 'Receive directly', 'The file never touches a server.'],
        ].map(([step, title, copy]) => (
          <div
            key={step}
            className="rounded-2xl border border-zinc-200 bg-white/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <span className="font-mono text-xs text-orange-500">{step}</span>
            <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{title}</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{copy}</p>
          </div>
        ))}
      </section>

      <section className="mt-20 grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Zap,
            title: 'Built for speed',
            copy: '256 KB frames, real backpressure, worker-side hashing, and no per-chunk sleeps. Direct connections use the full link.',
          },
          {
            icon: ShieldCheck,
            title: 'Private by architecture',
            copy: 'File bytes never hit a server. Signaling only relays SDP and ICE. Optional TURN relay is encrypted end to end.',
          },
          {
            icon: Github,
            title: 'Open source',
            copy: 'GPL-3.0, readable engine packages, and a protocol you can inspect, test, and self-host.',
          },
        ].map(({ icon: Icon, title, copy }) => (
          <div
            key={title}
            className="rounded-3xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <Icon className="h-5 w-5 text-orange-500" />
            <h3 className="mt-3 text-sm font-semibold text-zinc-950 dark:text-white">{title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">{copy}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
