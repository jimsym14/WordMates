'use client';

import { Clock, Flame, Sparkles, Swords, Users, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

/** Each badge word gets its own colour, icon and motion so "New" never reads like the rest. */
const STYLES: Record<string, { cls: string; Icon: LucideIcon; motion: 'new' | 'pulse' | 'tick' | 'still' }> = {
  new: { cls: 'bg-pink text-on-pink', Icon: Sparkles, motion: 'new' },
  hot: { cls: 'bg-tomato text-on-tomato', Icon: Flame, motion: 'pulse' },
  duel: { cls: 'bg-tomato text-on-tomato', Icon: Swords, motion: 'pulse' },
  party: { cls: 'bg-kelly text-on-kelly', Icon: Users, motion: 'pulse' },
  timed: { cls: 'bg-sun text-on-sun', Icon: Clock, motion: 'tick' },
};
const FALLBACK = { cls: 'bg-cobalt text-on-cobalt', Icon: Sparkles, motion: 'still' as const };

/**
 * A lively sticker for game cards. "New" is the showpiece: a pink sticker with a
 * sweeping shine, a twinkling sparkle and a little wiggle every few seconds.
 * All motion stops under prefers-reduced-motion (see globals.css).
 */
export function GameBadge({ label, className, delay = 0 }: { label: string; className?: string; delay?: number }) {
  const s = STYLES[label.trim().toLowerCase()] ?? FALLBACK;
  const { Icon } = s;
  return (
    <span
      className={cn(
        'game-badge relative inline-flex shrink-0 items-center gap-1 overflow-hidden rounded-full border-2 border-ink px-2 py-0.5 text-[0.62rem] font-black uppercase leading-none tracking-wide shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
        s.cls,
        s.motion === 'new' && 'game-badge-new',
        s.motion === 'pulse' && 'game-badge-pulse',
        s.motion === 'tick' && 'game-badge-tick',
        className
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <Icon className={cn('game-badge-icon relative z-10 h-2.5 w-2.5', s.motion === 'new' && 'fill-current')} strokeWidth={3} aria-hidden />
      <span className="relative z-10">{label}</span>
    </span>
  );
}
