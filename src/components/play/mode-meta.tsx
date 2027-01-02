'use client';

import type { CSSProperties } from 'react';
import { Ban, BookOpen, BookOpenText, Drama, Flag, Flame, Globe2, Grid2x2, Grid3x3, HelpCircle, KeyRound, Languages, LayoutGrid, MessageCircleQuestion, Puzzle, Radio, Route, Search, Shuffle, Sparkles, Zap, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * Every game's face, in one place: its colour, its icon and a tiny piece of
 * its board. Chat cards, head-to-head boards and the front page all draw from here,
 * so a game looks the same wherever it turns up.
 *
 * Keys: 'classic', 'speed', the word games ('rack', 'trail', 'splice', 'asks'),
 * and 'anything' (Twenty-One played as a chat).
 */
export type ModeKey = 'classic' | 'speed' | 'rack' | 'trail' | 'splice' | 'asks' | 'anything' | 'crossword' | 'imposter' | 'taboo' | 'flags' | 'outline' | 'quiz' | 'bomb' | 'connections' | 'wavelength' | 'spymaster' | 'atlas' | 'etymology' | 'language' | 'phrasebook' | 'greek' | 'spanish' | 'wordsearch';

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
  taboo: { name: 'Redacted', Icon: Ban, band: 'bg-sun text-on-sun', tint: 'bg-sun/15', dot: 'hsl(var(--sun))' },
  flags: { name: 'Flag Dash', Icon: Flag, band: 'bg-cobalt text-on-cobalt', tint: 'bg-cobalt/10', dot: 'hsl(var(--cobalt))' },
  outline: { name: 'Borderline', Icon: Globe2, band: 'bg-kelly text-on-kelly', tint: 'bg-kelly/10', dot: 'hsl(var(--kelly))' },
  quiz: { name: 'Pop Press', Icon: Sparkles, band: 'bg-pink text-on-pink', tint: 'bg-pink/10', dot: 'hsl(var(--pink))' },
  bomb: { name: 'Hot Type', Icon: Flame, band: 'bg-tomato text-on-tomato', tint: 'bg-tomato/10', dot: 'hsl(var(--tomato))' },
  connections: { name: 'Headlines', Icon: LayoutGrid, band: 'bg-cobalt text-on-cobalt', tint: 'bg-cobalt/10', dot: 'hsl(var(--cobalt))' },
  wavelength: { name: 'Dial In', Icon: Radio, band: 'bg-sun text-on-sun', tint: 'bg-sun/15', dot: 'hsl(var(--sun))' },
  spymaster: { name: 'Press Desk', Icon: KeyRound, band: 'bg-kelly text-on-kelly', tint: 'bg-kelly/10', dot: 'hsl(var(--kelly))' },
  atlas: { name: 'Atlas Spin', Icon: Globe2, band: 'bg-cobalt text-on-cobalt', tint: 'bg-cobalt/10', dot: 'hsl(var(--cobalt))' },
  etymology: { name: 'Rootline', Icon: BookOpen, band: 'bg-sun text-on-sun', tint: 'bg-sun/15', dot: 'hsl(var(--sun))' },
  language: { name: 'Foreign Press', Icon: Languages, band: 'bg-pink text-on-pink', tint: 'bg-pink/10', dot: 'hsl(var(--pink))' },
  phrasebook: { name: 'Phrasebook', Icon: BookOpenText, band: 'bg-kelly text-on-kelly', tint: 'bg-kelly/10', dot: 'hsl(var(--kelly))' },
  greek: { name: 'Greek', Icon: BookOpenText, band: 'bg-cobalt text-on-cobalt', tint: 'bg-cobalt/10', dot: 'hsl(var(--cobalt))' },
  spanish: { name: 'Spanish', Icon: BookOpenText, band: 'bg-tomato text-on-tomato', tint: 'bg-tomato/10', dot: 'hsl(var(--tomato))' },
  wordsearch: { name: 'Word Search', Icon: Search, band: 'bg-pink text-on-pink', tint: 'bg-pink/10', dot: 'hsl(var(--pink))' },
};
export const MODE_ORDER: ModeKey[] = ['classic', 'speed', 'rack', 'trail', 'splice', 'asks', 'anything', 'crossword', 'imposter', 'taboo', 'flags', 'outline', 'quiz', 'bomb', 'connections', 'wavelength', 'spymaster', 'atlas', 'etymology', 'language', 'phrasebook', 'greek', 'spanish', 'wordsearch'];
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
  if (mode === 'taboo')
    return (
      <span className={cn(wrap, 'flex w-16 flex-col gap-[3px] rounded-[5px] border-[1.5px] border-ink bg-paper p-[4px] shadow-[1.5px_1.5px_0_hsl(var(--ink))]')} aria-hidden>
        <span className="rounded-[2px] bg-sun px-1 text-center font-display text-[0.52rem] font-black leading-[0.8rem] text-on-sun">WORD</span>
        <span className="h-[4px] w-full rounded-[1px] bg-ink" />
        <span className="h-[4px] w-4/5 rounded-[1px] bg-ink/85" />
        <span className="h-[4px] w-11/12 rounded-[1px] bg-ink/75" />
      </span>
    );
  if (mode === 'flags')
    return (
      <span className={cn(wrap, 'relative flex items-center gap-1.5')} aria-hidden>
        <span className="grid h-8 w-12 grid-cols-3 overflow-hidden rounded-[4px] border-[1.5px] border-ink shadow-[1.5px_1.5px_0_hsl(var(--ink))]">
          <span className="bg-cobalt" />
          <span className="bg-paper" />
          <span className="bg-tomato" />
        </span>
        <span className="-rotate-6 rounded-[4px] border-[1.5px] border-ink bg-kelly px-1 font-display text-[0.6rem] font-black leading-[1.1rem] text-on-kelly shadow-[1px_1px_0_hsl(var(--ink))]">
          +200
        </span>
      </span>
    );
  if (mode === 'outline')
    return (
      <span className={cn(wrap, 'relative flex items-center gap-1')} aria-hidden>
        <span className="grid h-9 w-12 place-items-center rounded-[5px] border-[1.5px] border-ink bg-paper shadow-[1.5px_1.5px_0_hsl(var(--ink))]">
          <svg viewBox="0 0 36 30" className="h-6 w-8 fill-kelly stroke-ink" strokeWidth="1.5">
            <path d="M10 4 L22 5 L28 11 L24 17 L27 24 L19 26 L12 20 L6 16 L8 9 Z" />
          </svg>
        </span>
        <span className="rotate-6 rounded-[4px] border-[1.5px] border-ink bg-sun px-1 font-display text-[0.58rem] font-black leading-[1rem] text-on-sun shadow-[1px_1px_0_hsl(var(--ink))]">
          ↗NE
        </span>
      </span>
    );
  if (mode === 'quiz')
    return (
      <span className={cn(wrap, 'relative flex items-center gap-1')} aria-hidden>
        <span className="grid h-9 w-12 grid-cols-2 gap-[3px] rounded-[5px] border-[1.5px] border-ink bg-paper p-[4px] shadow-[1.5px_1.5px_0_hsl(var(--ink))]">
          <span className="rounded-[2px] border border-ink/50 bg-card" />
          <span className="rounded-[2px] border border-ink bg-kelly" />
          <span className="rounded-[2px] border border-ink/50 bg-card" />
          <span className="rounded-[2px] border border-ink/50 bg-ink/80" />
        </span>
        <span className="-rotate-6 rounded-[4px] border-[1.5px] border-ink bg-sun px-1 font-display text-[0.58rem] font-black leading-[1rem] text-on-sun shadow-[1px_1px_0_hsl(var(--ink))]">
          2×
        </span>
      </span>
    );
  if (mode === 'bomb')
    return (
      <span className={cn(wrap, 'relative flex flex-col items-center gap-[3px]')} aria-hidden>
        <span className="flex items-center gap-1">
          <span className="-rotate-3 rounded-[4px] border-[1.5px] border-ink bg-ink px-1.5 py-0.5 font-display text-[0.62rem] font-black tracking-widest text-paper shadow-[1.5px_1.5px_0_hsl(var(--tomato))]">
            STR
          </span>
          <span className="rotate-6 rounded-[4px] border-[1.5px] border-ink bg-tomato px-1 font-display text-[0.55rem] font-black leading-[1rem] text-on-tomato">
            6s
          </span>
        </span>
        <span className="flex gap-[3px]">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-[6px] w-[6px] rounded-full border border-ink bg-tomato" />
          ))}
        </span>
      </span>
    );
  if (mode === 'connections')
    return (
      <span className={cn(wrap, 'flex w-14 flex-col gap-[3px]')} aria-hidden>
        {[0, 1, 2, 3].map((tier) => (
          <span key={tier} className={cn(`game-band-${tier}`, 'h-[7px] w-full rounded-[2px] border-[1.5px]')} />
        ))}
      </span>
    );
  if (mode === 'wavelength')
    return (
      <span className={cn(wrap, 'flex items-center')} aria-hidden>
        <svg viewBox="0 0 64 38" className="h-9 w-16">
          <path d="M6 32 A26 26 0 0 1 58 32 Z" fill="hsl(var(--paper-sunk))" stroke="hsl(var(--ink))" strokeWidth="2.5" />
          <path d="M32 32 L40 7 A26 26 0 0 1 52 16 Z" fill="hsl(var(--kelly))" />
          <line x1="32" y1="32" x2="45" y2="12" stroke="hsl(var(--tomato))" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="32" r="4.5" fill="hsl(var(--ink))" />
        </svg>
      </span>
    );
  if (mode === 'spymaster')
    return (
      <span className={cn(wrap, 'grid grid-cols-3 gap-[2px] rounded-[4px] border-[1.5px] border-ink bg-paper p-[3px] shadow-[1.5px_1.5px_0_hsl(var(--ink))]')} aria-hidden>
        {(['bg-cobalt', 'bg-paper-sunk', 'bg-pink', 'bg-paper-sunk', 'bg-tomato', 'bg-cobalt', 'bg-pink', 'bg-cobalt', 'bg-paper-sunk'] as const).map((cls, i) => (
          <span key={i} className={cn('h-2.5 w-3 rounded-[2px] border border-ink/40', cls)} />
        ))}
      </span>
    );
  if (mode === 'atlas')
    return (
      <span className={cn(wrap, 'relative grid h-9 w-9 place-items-center rounded-full border-2 border-ink bg-cobalt/30 shadow-[1.5px_1.5px_0_hsl(var(--ink))]')} aria-hidden>
        <span className="h-5 w-6 rounded-full border border-ink bg-kelly" />
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border border-ink bg-sun" />
      </span>
    );
  if (mode === 'etymology')
    return (
      <span className={cn(wrap, 'flex items-center gap-1')} aria-hidden>
        <span className="rounded border-[1.5px] border-ink bg-sun px-1 py-0.5 font-display text-[0.55rem] font-black text-on-sun">GOAT</span>
        <span className="text-[0.65rem] font-black">+</span>
        <span className="rounded border-[1.5px] border-ink bg-cobalt px-1 py-0.5 font-display text-[0.55rem] font-black text-on-cobalt">SONG</span>
      </span>
    );
  if (mode === 'language')
    return (
      <span className={cn(wrap, 'flex items-center gap-1')} aria-hidden>
        <span className="rounded border-[1.5px] border-ink bg-paper px-1.5 py-0.5 font-display text-xs font-black text-ink">Δ</span>
        <span className="rounded border-[1.5px] border-ink bg-pink px-1.5 py-0.5 font-display text-xs font-black text-on-pink">ñ</span>
        <span className="rounded border-[1.5px] border-ink bg-sun px-1.5 py-0.5 font-display text-xs font-black text-on-sun">字</span>
      </span>
    );
  if (mode === 'greek')
    return (
      <span className={cn(wrap, 'flex items-center gap-1')} aria-hidden>
        <span className="grid h-6 w-9 grid-rows-3 overflow-hidden rounded-[4px] border-[1.5px] border-ink shadow-[1.5px_1.5px_0_hsl(var(--ink))]">
          <span className="bg-cobalt" />
          <span className="bg-paper" />
          <span className="bg-cobalt" />
        </span>
        <span className="rounded border-[1.5px] border-ink bg-cobalt px-1.5 py-0.5 font-display text-[0.68rem] font-black text-on-cobalt">Ω</span>
      </span>
    );
  if (mode === 'spanish')
    return (
      <span className={cn(wrap, 'flex items-center gap-1')} aria-hidden>
        <span className="grid h-6 w-9 grid-rows-[1fr_2fr_1fr] overflow-hidden rounded-[4px] border-[1.5px] border-ink shadow-[1.5px_1.5px_0_hsl(var(--ink))]">
          <span className="bg-tomato" />
          <span className="bg-sun" />
          <span className="bg-tomato" />
        </span>
        <span className="rounded border-[1.5px] border-ink bg-sun px-1.5 py-0.5 font-display text-[0.68rem] font-black text-on-sun">ñ</span>
      </span>
    );
  if (mode === 'phrasebook')
    return (
      <span className={cn(wrap, 'flex items-center gap-1')} aria-hidden>
        <span className="rounded border-[1.5px] border-ink bg-cobalt px-1.5 py-0.5 font-display text-[0.68rem] font-black text-on-cobalt">Ω</span>
        <span className="rounded border-[1.5px] border-ink bg-sun px-1.5 py-0.5 font-display text-[0.68rem] font-black text-on-sun">ñ</span>
        <span className="-rotate-3 rounded border-[1.5px] border-ink bg-kelly px-1.5 py-0.5 font-display text-[0.62rem] font-black text-on-kelly">✓</span>
      </span>
    );
  if (mode === 'wordsearch')
    return (
      <span className={cn(wrap, 'relative grid grid-cols-4 gap-[2px] rounded-[5px] border-[1.5px] border-ink bg-paper p-[3px] shadow-[1.5px_1.5px_0_hsl(var(--ink))]')} aria-hidden>
        {'WORDXABCLQMN'.split('').map((c, i) => (
          <span
            key={i}
            className={cn(
              'grid h-3 w-3 place-items-center rounded-[2px] font-display text-[0.52rem] font-black leading-none',
              i < 4 ? 'bg-pink/60 text-ink' : 'text-ink/70'
            )}
          >
            {c}
          </span>
        ))}
      </span>
    );
  return (
    <span className={cn(wrap, 'flex flex-col items-end gap-1')} aria-hidden>
      <span className="rounded-xl rounded-br-sm border-[1.5px] border-paper bg-cobalt px-2 py-0.5 text-[0.62rem] font-bold text-on-cobalt">Is it alive?</span>
      <span className="-rotate-3 self-start rounded-md border-[1.5px] border-ink bg-sun px-1.5 py-0.5 font-display text-[0.62rem] font-black text-on-sun">Sometimes</span>
    </span>
  );
}
