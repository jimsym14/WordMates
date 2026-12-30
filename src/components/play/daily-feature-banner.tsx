'use client';

import { ArrowRight, Calendar, Check, Sparkles } from 'lucide-react';

import { useStandaloneDailyDone, type DailyGameKey } from '@/lib/play/daily-status';
import { cn } from '@/lib/utils';
import { ACCENT, type Accent } from './mode-primitives';

/**
 * Editorial print-press Daily challenge ticket card.
 * Prominent ONLY while today's Daily is unfinished; once done, shrinks to a
 * subtle single-line recap link so Daily is only pushed once until completed.
 */
export function DailyFeatureBanner({
  game,
  label,
  subtitle,
  accent,
  onOpen,
  className,
}: {
  game: DailyGameKey;
  label: string;
  subtitle: string;
  accent: Accent;
  onOpen: () => void;
  className?: string;
}) {
  const done = useStandaloneDailyDone(game);
  const a = ACCENT[accent];

  if (done) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-ink/25 bg-paper px-3 py-1.5 text-xs font-bold text-ink-soft transition-colors hover:border-ink/50 hover:text-ink',
          className
        )}
      >
        <Check className="h-3.5 w-3.5 text-kelly" strokeWidth={3} />
        <span>Today’s Daily complete</span>
        <span className="underline decoration-ink/30 underline-offset-2">View recap</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border-2 border-ink bg-paper p-3 text-left shadow-print-sm transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[4px_4px_0_var(--shadow-ink)] active:translate-y-0.5 active:shadow-none',
        className
      )}
    >
      <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-1', a.bg)} />
      <span
        className={cn(
          'grid h-10 w-10 shrink-0 -rotate-3 place-items-center rounded-xl border-2 border-ink shadow-[2px_2px_0_var(--shadow-ink)] transition-transform group-hover:rotate-0 group-hover:scale-105',
          a.bg,
          a.on
        )}
      >
        <Calendar className="h-5 w-5" strokeWidth={2.4} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-0.5 rounded-full border border-ink bg-sun px-1.5 py-0.5 text-[0.58rem] font-black uppercase leading-none text-on-sun">
            <Sparkles className="h-2.5 w-2.5" /> Today
          </span>
          <span className="truncate font-display text-sm font-black leading-none text-ink">
            {label}
          </span>
        </span>
        <span className="mt-1 block truncate text-[0.72rem] font-bold text-ink-soft">
          {subtitle}
        </span>
      </span>
      <span
        className={cn(
          'inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border-2 border-ink px-2.5 font-display text-xs font-black shadow-[1.5px_1.5px_0_var(--shadow-ink)] transition-transform group-hover:translate-x-0.5',
          a.bg,
          a.on
        )}
      >
        Play
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}
