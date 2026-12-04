'use client';

import type { CSSProperties } from 'react';
import { Drama, Grid2x2, Grid3x3, HelpCircle, MessageCircleQuestion, Puzzle, Route, Shuffle, Zap, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * Every game's face, in one place: its colour, its icon and a tiny piece of
 * its board. Chat cards, head-to-head boards and the front page all draw from here,
 * so a game looks the same wherever it turns up.
 *
 * Keys: 'classic', 'speed', the word games ('rack', 'trail', 'splice', 'asks'),
 * and 'anything' (Twenty-One played as a chat).
 */
export type ModeKey = 'classic' | 'speed' | 'rack' | 'trail' | 'splice' | 'asks' | 'anything' | 'crossword' | 'imposter';

export const MODE_META: Record<ModeKey, { name: string; Icon: LucideIcon; band: string; tint: string; dot: string }> = {
  classic: { name: 'Classic', Icon: Grid3x3, band: 'bg-tomato text-on-tomato', tint: 'bg-tomato/10', dot: 'hsl(var(--tomato))' },
  speed: { name: 'Speed', Icon: Zap, band: 'bg-tomato text-on-tomato', tint: 'bg-tomato/10', dot: 'hsl(var(--tomato))' },
  rack: { name: 'Rack', Icon: Shuffle, band: 'bg-sun text-on-sun', tint: 'bg-sun/15', dot: 'hsl(var(--sun))' },
  trail: { name: 'Trail', Icon: Route, band: 'bg-kelly text-on-kelly', tint: 'bg-kelly/10', dot: 'hsl(var(--kelly))' },
  splice: { name: 'Splice', Icon: Puzzle, band: 'bg-cobalt text-on-cobalt', tint: 'bg-cobalt/10', dot: 'hsl(var(--cobalt))' },
  asks: { name: 'Twenty-One', Icon: HelpCircle, band: 'bg-pink text-on-pink', tint: 'bg-pink/10', dot: 'hsl(var(--pink))' },
  anything: { name: 'Anything', Icon: MessageCircleQuestion, band: 'bg-ink text-paper', tint: 'bg-ink/[0.05]', dot: 'hsl(var(--ink))' },
  crossword: { name: 'Crossword', Icon: Grid2x2, band: 'bg-cobalt text-on-cobalt', tint: 'bg-cobalt/10', dot: 'hsl(var(--cobalt))' },
  imposter: { name: 'Imposter', Icon: Drama, band: 'bg-tomato text-on-tomato', tint: 'bg-tomato/10', dot: 'hsl(var(--tomato))' },
};
export const MODE_ORDER: ModeKey[] = ['classic', 'speed', 'rack', 'trail', 'splice', 'asks', 'anything', 'crossword', 'imposter'];
export const modeMeta = (k: string) => MODE_META[(k in MODE_META ? k : 'classic') as ModeKey];

/** A thumbnail of each game's board, drawn small. Decorative. */
export function ModeArt({ mode, className }: { mode: ModeKey; className?: string }) {
  const wrap = cn('pointer-events-none select-none', className);
  if (mode === 'classic')
    return (
      <span className={cn(wrap, 'flex gap-[3px]')} aria-hidden>
        {(['correct', 'absent', 'present', 'correct', 'absent'] as const).map((s, i) => (
          <span key={i} className="tile h-6 w-6 rounded-[4px] border-[1.5px] text-[0.7rem]" data-state={s}>
            {'WORDS'[i]}
          </span>
        ))}
      </span>
    );
  if (mode === 'speed')
    return (
      <span className={cn(wrap, 'flex items-center gap-1.5')} aria-hidden>
        <span className="flex gap-[3px]">
          {(['correct', 'correct', 'correct', 'correct'] as const).map((s, i) => (
            <span key={i} className="tile h-5 w-5 rounded-[3px] border-[1.5px] text-[0.6rem]" data-state={s}>
              {'FAST'[i]}
            </span>
          ))}
        </span>
        <span className="-rotate-6 rounded-[4px] border-[1.5px] border-ink bg-sun px-1 font-display text-[0.65rem] font-black leading-[1.15rem] text-on-sun shadow-[1px_1px_0_hsl(var(--ink))]">+16s</span>
      </span>
    );
  if (mode === 'rack')
    return (
      <span className={cn(wrap, 'flex items-end')} aria-hidden>
        {'PLANET'.split('').map((c, i) => (
          <span
            key={i}
            className="-ml-1 grid h-7 w-6 place-items-center rounded-[4px] border-[1.5px] border-ink bg-paper font-display text-sm font-black text-ink shadow-[1px_1px_0_hsl(var(--ink))] first:ml-0"
            style={{ transform: `rotate(${(i - 2.5) * 5}deg) translateY(${Math.abs(i - 2.5) * 2}px)` } as CSSProperties}
          >
            {c}
          </span>
        ))}
      </span>
    );
  if (mode === 'trail')
    return (
      <svg viewBox="0 0 60 44" className={cn(wrap, 'h-11 w-14')} aria-hidden>
        <polyline points="8,8 30,8 30,22 52,36 52,22" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        {[8, 30, 52].flatMap((x) => [8, 22, 36].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="1.5" />))}
      </svg>
    );
  if (mode === 'splice')
    return (
      <span className={cn(wrap, 'grid grid-cols-3 gap-[3px]')} aria-hidden>
        {['S', 'P', '', '', 'L', 'I', '', 'C', 'E'].map((c, i) => (
          <span key={i} className={cn('grid h-5 w-5 place-items-center rounded-[3px] font-display text-[0.65rem] font-black', c ? 'border-[1.5px] border-ink bg-paper text-ink' : '')}>
            {c}
          </span>
        ))}
      </span>
    );
  if (mode === 'asks')
    return (
      <span className={cn(wrap, 'flex gap-[3px]')} aria-hidden>
        {'?????'.split('').map((c, i) => (
          <span key={i} className="grid h-6 w-5 place-items-center rounded-[4px] border-[1.5px] border-ink bg-paper font-display text-sm font-black text-ink" style={{ transform: `rotate(${i % 2 ? 4 : -4}deg)` }}>
            {c}
          </span>
        ))}
      </span>
    );
  if (mode === 'crossword')
    return (
      <span className={cn(wrap, 'grid grid-cols-4 gap-[2px] rounded-[4px] bg-ink p-[2px]')} aria-hidden>
        {['W', 'O', 'R', 'D', '#', 'W', '#', 'A', 'P', 'L', 'A', 'Y', '#', 'S', '#', '#'].map((c, i) => (
          <span
            key={i}
            className={cn(
              'grid h-3.5 w-3.5 place-items-center rounded-[2px] font-display text-[0.52rem] font-black leading-none',
              c === '#' ? 'bg-ink' : i < 4 ? 'bg-kelly text-on-kelly' : 'bg-paper text-ink'
            )}
          >
            {c === '#' ? '' : c}
          </span>
        ))}
      </span>
    );
  if (mode === 'imposter')
    return (
      <span className={cn(wrap, 'flex items-center gap-1')} aria-hidden>
        <span className="grid h-7 w-7 place-items-center rounded-md border-[1.5px] border-ink bg-paper font-display text-xs font-black text-ink">C</span>
        <span className="-rotate-6 grid h-7 w-7 place-items-center rounded-md border-[1.5px] border-ink bg-tomato font-display text-xs font-black text-on-tomato shadow-[1.5px_1.5px_0_hsl(var(--ink))]">?</span>
        <span className="grid h-7 w-7 place-items-center rounded-md border-[1.5px] border-ink bg-paper font-display text-xs font-black text-ink">C</span>
      </span>
    );
  return (
    <span className={cn(wrap, 'flex flex-col items-end gap-1')} aria-hidden>
      <span className="rounded-xl rounded-br-sm border-[1.5px] border-paper bg-cobalt px-2 py-0.5 text-[0.62rem] font-bold text-on-cobalt">Is it alive?</span>
      <span className="-rotate-3 self-start rounded-md border-[1.5px] border-ink bg-sun px-1.5 py-0.5 font-display text-[0.62rem] font-black text-on-sun">Sometimes</span>
    </span>
  );
}
