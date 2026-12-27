'use client';

import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { ACCENT, type Accent } from './mode-kit';

/**
 * Shared theme-aware surface primitives for WordMates arcade & party games.
 * All styling flows through semantic `--game-*` / `--paper*` / `--line` / `--ink`
 * tokens inside `@layer components`, so every theme in `src/lib/themes.ts`
 * (and equipped board papers) preserves its unique borders, bevels, and character.
 */

export function GameStage({
  children,
  accent,
  header,
  className,
}: {
  children: ReactNode;
  accent?: Accent;
  header?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'sheet board-paper game-stage relative overflow-hidden',
        className,
      )}
    >
      {accent && (
        <span
          aria-hidden
          className={cn('pointer-events-none absolute inset-x-0 top-0 h-1.5', ACCENT[accent].bg)}
        />
      )}
      {header && <div className={cn(accent && 'pt-1')}>{header}</div>}
      {children}
    </section>
  );
}

export function GamePanel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn('sheet-flat game-panel', className)}>{children}</div>;
}

export function GameHudBar({
  left,
  right,
  className,
}: {
  left?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-[var(--game-hud-gap)] text-xs font-extrabold',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-[var(--game-hud-gap)]">{left}</div>
      <div className="flex flex-wrap items-center gap-[var(--game-hud-gap)]">{right}</div>
    </div>
  );
}

export function GameClockBar({
  remainingMs,
  totalMs,
  urgentRatio = 0.3,
  paused = false,
  accentClass = 'bg-tomato',
  showSeconds = true,
  className,
}: {
  remainingMs: number;
  totalMs: number;
  urgentRatio?: number;
  paused?: boolean;
  accentClass?: string;
  showSeconds?: boolean;
  className?: string;
}) {
  const safeTotal = Math.max(100, totalMs);
  const clamped = Math.max(0, Math.min(safeTotal, remainingMs));
  const pct = (clamped / safeTotal) * 100;
  const urgent = !paused && clamped > 0 && clamped / safeTotal <= urgentRatio;
  const secs = Math.ceil(clamped / 1000);

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="game-clock-track flex-1">
        <div
          className={cn('game-clock-fill', !urgent && accentClass)}
          data-urgent={urgent ? 'true' : undefined}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showSeconds && (
        <span
          className={cn(
            'numeral w-9 text-right font-display text-sm font-black',
            urgent ? 'animate-pulse text-tomato' : 'text-ink',
          )}
        >
          {paused ? '—' : `${secs}s`}
        </span>
      )}
    </div>
  );
}

export function GameOfflineHostBanner({
  hostName,
  onClaim,
  busy = false,
  className,
}: {
  hostName: string;
  onClaim: () => void;
  busy?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'game-panel mb-3 flex items-center justify-between gap-2 bg-sun/35 px-3 py-2 text-xs font-bold text-ink',
        className,
      )}
    >
      <span className="min-w-0 truncate">Host {hostName || ''} went offline.</span>
      <button
        type="button"
        disabled={busy}
        onClick={onClaim}
        className="btn-press h-7 shrink-0 bg-ink px-2.5 text-[0.7rem] text-on-ink [--press:2px]"
      >
        Take over host
      </button>
    </div>
  );
}
