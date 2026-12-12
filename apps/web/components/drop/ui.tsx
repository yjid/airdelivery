'use client';

import type { ReactNode } from 'react';

export function Action({
  children,
  icon,
  onClick,
  variant = 'default',
  disabled,
  title,
  testId,
}: {
  children: ReactNode;
  icon?: ReactNode;
  onClick: () => void;
  variant?: 'default' | 'primary' | 'quiet';
  disabled?: boolean;
  title?: string;
  testId?: string;
}) {
  const styles =
    variant === 'primary'
      ? 'bg-cobalt text-white hover:opacity-90'
      : variant === 'quiet'
        ? 'text-zinc-600 hover:bg-black/5 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white'
        : 'bg-black/[0.04] text-zinc-700 hover:bg-black/[0.08] dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:bg-white/[0.1]';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      data-testid={testId}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 sm:px-5 sm:text-sm ${styles}`}
    >
      {icon}
      {children}
    </button>
  );
}

export function Avatar({ label, size = 'md' }: { label: string; size?: 'sm' | 'md' | 'lg' }) {
  const initial = label.trim().charAt(0).toUpperCase() || '?';
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
  };

  return (
    <span
      className={`flex items-center justify-center rounded-full bg-cobalt/10 font-semibold text-cobalt ${sizes[size]}`}
    >
      {initial}
    </span>
  );
}
