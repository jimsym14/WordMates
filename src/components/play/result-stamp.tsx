'use client';

import type { CSSProperties } from 'react';
import { Crown, Handshake, X } from 'lucide-react';

import { cn } from '@/lib/utils';

const RAYS = [-130, -90, -50, 50, 90, 130];

/**
 * Animated vintage riso ink stamp seal for ALL game results (Win / Loss / Draw).
 */
export function ResultStamp({
  outcome,
  label,
  size = 'lg',
  className,
}: {
  outcome: 'win' | 'loss' | 'draw';
  label?: string;
  size?: 'md' | 'lg';
  className?: string;
}) {
  const text =
    label ??
    (outcome === 'win' ? 'You win!' : outcome === 'loss' ? 'You lose' : 'Dead heat');

  const isLg = size === 'lg';

  return (
    <div className={cn('relative isolate inline-flex max-w-[calc(100%-2.5rem)] items-center justify-center py-2 text-center', className)}>
      {/* Radial victory burst rays on impact */}
      {outcome === 'win' && (
        <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {RAYS.map((deg, i) => (
            <span
              key={deg}
              className="result-stamp-ray absolute h-4 w-1.5 rounded-full border border-ink bg-sun"
              style={
                {
                  '--ray-a': `${deg}deg`,
                  left: deg < 0 ? '3%' : '97%',
                  animationDelay: `${220 + (i % 3) * 24}ms`,
                } as CSSProperties
              }
            />
          ))}
        </span>
      )}

      <span
        className={cn(
          'relative inline-flex min-w-0 items-center gap-2 overflow-hidden rounded-xl border-[3px] border-ink font-display font-black uppercase tracking-wider shadow-print',
          isLg ? 'px-4 py-2 text-[clamp(1.25rem,6.5vw,1.875rem)] sm:px-5' : 'px-3.5 py-1.5 text-lg',
          outcome === 'win' && 'result-stamp-win result-stamp-sheen bg-kelly text-on-kelly',
          outcome === 'loss' && 'result-stamp-loss bg-tomato text-on-tomato',
          outcome === 'draw' && 'result-stamp-draw bg-cobalt text-on-cobalt'
        )}
      >
        {/* Subtle inner double-ink print ring */}
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-[3px] rounded-lg border-[1.5px]',
            outcome === 'loss' ? 'border-dashed border-current/55' : 'border-current/45'
          )}
        />

        {/* Diagonal press hatch on loss */}
        {outcome === 'loss' && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, transparent 0 6px, hsl(var(--ink)) 6px 8px)',
            }}
          />
        )}

        <span className="relative z-10 inline-flex min-w-0 items-center gap-2 leading-tight [overflow-wrap:anywhere]">
          {outcome === 'win' && (
            <span className="grid h-7 w-7 shrink-0 -rotate-6 place-items-center rounded-full border-2 border-ink bg-sun text-on-sun shadow-[1px_1px_0_var(--shadow-ink)]">
              <Crown className={isLg ? 'h-4 w-4 fill-current' : 'h-3.5 w-3.5 fill-current'} />
            </span>
          )}
          {outcome === 'loss' && (
            <span className="grid h-7 w-7 shrink-0 rotate-6 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-[1px_1px_0_var(--shadow-ink)]">
              <X className={isLg ? 'h-4 w-4' : 'h-3.5 w-3.5'} strokeWidth={3.5} />
            </span>
          )}
          {outcome === 'draw' && (
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-sun text-on-sun shadow-[1px_1px_0_var(--shadow-ink)]">
              <Handshake className={isLg ? 'h-4 w-4' : 'h-3.5 w-3.5'} strokeWidth={2.75} />
            </span>
          )}
          <span>{text}</span>
        </span>
      </span>
    </div>
  );
}
