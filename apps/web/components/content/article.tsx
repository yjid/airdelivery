import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight } from 'lucide-react';
import DitherBackground from '@/components/drop/dither-background';
import { cn } from '@/lib/utils';

export function ArticleShell({
  children,
  accent = 'blue',
}: {
  children: ReactNode;
  accent?: 'blue' | 'green' | 'red';
}) {
  return (
    <main className="relative flex min-h-0 flex-1 justify-center overflow-y-auto">
      <DitherBackground accent={accent} />
      <div className="relative z-10 w-full max-w-[860px] px-4 pb-16 pt-5 sm:px-6 sm:pt-8">
        <article className="rounded-[1.5rem] border border-black/[0.06] bg-[var(--paper)]/88 px-5 py-8 shadow-[0_24px_70px_-40px_rgba(0,0,0,0.3)] backdrop-blur-xl sm:rounded-[2rem] sm:px-10 sm:py-12 dark:border-white/10 dark:bg-[var(--paper)]/92">
          {children}
        </article>
      </div>
    </main>
  );
}

export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
        {items.map((item, index) => (
          <li key={item.name} className="inline-flex items-center gap-1.5">
            {index > 0 && <ChevronRight aria-hidden className="h-3 w-3 text-zinc-400" />}
            {item.href ? (
              <Link
                href={item.href}
                className="transition hover:text-zinc-900 dark:hover:text-white"
              >
                {item.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-zinc-700 dark:text-zinc-200">
                {item.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function ArticleHeader({
  eyebrow,
  title,
  intro,
  updated,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
}) {
  return (
    <header>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cobalt">{eyebrow}</p>
      <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
        {title}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-300">
        {intro}
      </p>
      <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">{updated}</p>
    </header>
  );
}

export function Section({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mt-10 scroll-mt-6">
      <h2 className="text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl dark:text-white">
        {title}
      </h2>
      <div className="mt-3 space-y-4 text-[15px] leading-relaxed text-zinc-600 sm:text-base dark:text-zinc-300">
        {children}
      </div>
    </section>
  );
}

export function ContentLink({
  href,
  children,
  external = false,
}: {
  href: string;
  children: ReactNode;
  external?: boolean;
}) {
  const className =
    'font-medium text-cobalt underline decoration-cobalt/40 underline-offset-4 transition hover:decoration-cobalt';
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

export function Callout({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 rounded-xl border border-cobalt/20 bg-cobalt/[0.06] px-4 py-3 text-sm leading-relaxed text-zinc-700 dark:border-cobalt/25 dark:bg-cobalt/[0.12] dark:text-zinc-200">
      {children}
    </div>
  );
}

export function ComparisonTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: { label: string; cells: (string | ReactNode)[]; highlight?: boolean }[];
}) {
  return (
    <div className="mt-4 overflow-x-auto rounded-xl border border-black/[0.08] dark:border-white/10">
      <table className="w-full min-w-[620px] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-black/[0.04] dark:bg-white/[0.06]">
            <th scope="col" className="px-3 py-2.5 font-semibold text-zinc-900 dark:text-zinc-100">
              {columns[0]}
            </th>
            {columns.slice(1).map((column) => (
              <th
                key={column}
                scope="col"
                className="px-3 py-2.5 font-semibold text-zinc-900 dark:text-zinc-100"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[0.06] dark:divide-white/10">
          {rows.map((row) => (
            <tr
              key={row.label}
              className={cn(row.highlight && 'bg-cobalt/[0.05] dark:bg-cobalt/[0.1]')}
            >
              <th
                scope="row"
                className="px-3 py-2.5 align-top font-medium text-zinc-800 dark:text-zinc-200"
              >
                {row.label}
              </th>
              {row.cells.map((cell, index) => (
                <td
                  key={`${row.label}-${index}`}
                  className="px-3 py-2.5 align-top text-zinc-600 dark:text-zinc-300"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="mt-4 divide-y divide-black/[0.08] border-y border-black/[0.08] dark:divide-white/10 dark:border-white/10">
      {items.map((item) => (
        <details key={item.q} className="group py-4">
          <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-medium text-zinc-800 dark:text-zinc-200">
            {item.q}
            <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400 transition group-open:rotate-90" />
          </summary>
          <p className="mt-2 pr-6 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {item.a}
          </p>
        </details>
      ))}
    </div>
  );
}

export function Cta({
  title,
  body,
  label = 'Send a file now',
}: {
  title: string;
  body: string;
  label?: string;
}) {
  return (
    <aside className="mt-12 rounded-2xl border border-black/[0.08] bg-black/[0.03] p-5 sm:p-6 dark:border-white/10 dark:bg-white/[0.05]">
      <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
        {title}
      </h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
        {body}
      </p>
      <Link
        href="/"
        className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-cobalt px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
      >
        {label}
        <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    </aside>
  );
}

export function RelatedLinks({
  items,
}: {
  items: { href: string; title: string; note: string }[];
}) {
  return (
    <nav aria-label="Related reading" className="mt-10 grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="group rounded-xl border border-black/[0.08] bg-black/[0.02] px-4 py-3 transition hover:border-cobalt/30 hover:bg-cobalt/[0.04] dark:border-white/10 dark:bg-white/[0.03]"
        >
          <span className="flex items-center justify-between gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {item.title}
            <ArrowRight
              aria-hidden
              className="h-4 w-4 shrink-0 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-cobalt"
            />
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {item.note}
          </span>
        </Link>
      ))}
    </nav>
  );
}
