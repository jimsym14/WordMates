'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Clock } from 'lucide-react';

import { useStandaloneDailyDone, type DailyGameKey } from '@/lib/play/daily-status';
import { cn } from '@/lib/utils';
import { ACCENT, type Accent } from './mode-primitives';

function formatMidnightLeft(now: Date): string {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const totalMins = Math.max(1, Math.floor((next.getTime() - now.getTime()) / 60_000));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hrs > 0 ? `${hrs}h ${String(mins).padStart(2, '0')}m left` : `${mins}m left`;
}

function shortTodayLabel(): string {
  return new Date()
    .toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    .toUpperCase();
}

/** Tiny bespoke folded-broadsheet emblem for the folio header. */
function PressMark({ className }: { className?: string }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden
      className={cn('shrink-0', className)}
    >
      <rect x="1.25" y="1.75" width="9.5" height="10.5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.75 4.25h1.25a.75.75 0 0 1 .75.75v6a1.25 1.25 0 0 1-1.25 1.25h-.75" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="3.4" y1="4.5" x2="8.6" y2="4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="3.4" y1="7.2" x2="8.6" y2="7.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
      <line x1="3.4" y1="9.6" x2="6.8" y2="9.6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

/**
 * Curated limited-edition Daily print stub inside game setup modals.
 * Styled as a numbered once-a-day newspaper ticket (zero truncation, live midnight
 * countdown). Once completed, collapses cleanly to a single-line archival recap link.
 */
export function DailyFeatureBanner({
  game,
  label,
  subtitle,
  accent,
  nationalTheme,
  onOpen,
  className,
}: {
  game: DailyGameKey;
  label: string;
  subtitle: string;
  accent: Accent;
  nationalTheme?: 'greek' | 'spanish';
  onOpen: () => void;
  className?: string;
}) {
  const done = useStandaloneDailyDone(game);
  const a = ACCENT[accent];
  const isGreekTheme = nationalTheme === 'greek';
  const isSpanishTheme = nationalTheme === 'spanish';
  const dateTag = useMemo(() => shortTodayLabel(), []);
  const [timeLeft, setTimeLeft] = useState<string>('');

  useEffect(() => {
    if (done) return;
    const update = () => setTimeLeft(formatMidnightLeft(new Date()));
    const raf = window.requestAnimationFrame(update);
    const id = window.setInterval(update, 60_000);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, [done]);

  if (done) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-ink/25 bg-paper px-3 py-2 text-xs font-bold text-ink-soft transition-colors hover:border-ink/50 hover:text-ink',
          className
        )}
      >
        <Check className="h-3.5 w-3.5 text-kelly" strokeWidth={3} />
        <span>Today’s edition complete</span>
        <span className="underline decoration-ink/30 underline-offset-2">View recap</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'daily-paper group relative block w-full overflow-hidden rounded-2xl border-2 border-ink bg-card px-4 py-3 text-left transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[5px_5px_0_var(--shadow-ink)] active:translate-y-0.5 active:shadow-none',
        isGreekTheme && 'bg-[#F8FBFF] dark:bg-[#102033]',
        isSpanishTheme && 'bg-[#FFFBF0] dark:bg-[#241612]',
        className
      )}
    >
      {/* National top stripe trim when themed for Greek / Spanish */}
      {isGreekTheme && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 grid h-1.5 grid-cols-9"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <span key={i} className={i % 2 === 0 ? 'bg-[#0D5EAF]' : 'bg-white'} />
          ))}
        </span>
      )}
      {isSpanishTheme && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 grid h-1.5 grid-cols-[1fr_2fr_1fr]"
        >
          <span className="bg-[#C60B1E]" />
          <span className="bg-[#F5C000]" />
          <span className="bg-[#C60B1E]" />
        </span>
      )}
      {/* Subtle accent corner print grain */}
      <span
        aria-hidden
        className="halftone pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-25"
      />

      {/* Broadsheet folio top row: press mark + date on left, live scarcity countdown on right */}
      <div className={cn('relative z-10 flex items-center justify-between gap-2 border-b border-dashed border-ink/25 pb-2', (isGreekTheme || isSpanishTheme) && 'pt-1')}>
        <span className="inline-flex items-center gap-1.5 text-[0.64rem] font-black uppercase tracking-[0.14em] text-ink">
          <span
            className={cn(
              'grid h-4 w-4 place-items-center rounded-[4px] border border-ink',
              isGreekTheme
                ? 'bg-[#0D5EAF] text-white'
                : isSpanishTheme
                  ? 'bg-[#C60B1E] text-[#F5C000]'
                  : cn(a.bg, a.on)
            )}
          >
            <PressMark className="h-2.5 w-2.5" />
          </span>
          <span>Limited Daily</span>
          <span className="text-ink-soft/70">·</span>
          <span className="numeral text-ink-soft">{dateTag}</span>
        </span>
        <span className="numeral inline-flex shrink-0 items-center gap-1 rounded-full border border-ink/25 bg-paper px-2 py-0.5 text-[0.62rem] font-extrabold text-ink-soft">
          <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden />
          {timeLeft || 'Today only'}
        </span>
      </div>

      {/* Main curated editorial body — generous width, zero ellipsis truncation */}
      <div className="relative z-10 mt-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className="block font-display text-[1.06rem] font-black leading-tight text-ink">
            {label}
          </span>
          <span className="mt-0.5 block text-[0.74rem] font-semibold leading-snug text-ink-soft">
            {subtitle}
          </span>
        </div>

        <span
          className={cn(
            'inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border-2 border-ink px-3 font-display text-xs font-black shadow-[2px_2px_0_var(--shadow-ink)] transition-transform group-hover:translate-x-0.5',
            isGreekTheme
              ? 'bg-[#0D5EAF] text-white'
              : isSpanishTheme
                ? 'bg-[#C60B1E] text-white'
                : cn(a.bg, a.on)
          )}
        >
          Play
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.6} />
        </span>
      </div>
    </button>
  );
}
