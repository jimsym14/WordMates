'use client';

import { Swords } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

export type ArenaMode = 'pvp' | 'co-op';

/** The headline choice in multiplayer: fight or team up, with Ranked as the switch that raises the stakes. */
export function Arena({
  mode,
  ranked,
  onChange,
}: {
  mode: ArenaMode;
  ranked: boolean;
  onChange: (mode: ArenaMode, ranked: boolean) => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const pick = (next: ArenaMode) => {
    if (next === mode) return;
    playSound('click_pallo');
    triggerHaptic('light');
    // Only Versus can be ranked.
    onChange(next, false);
  };
  const toggleRanked = () => {
    playSound(ranked ? 'quick_pop' : 'ready');
    triggerHaptic(ranked ? 'light' : 'medium');
    onChange('pvp', !ranked);
  };
  const card = 'arena flex h-32 flex-col items-center justify-end gap-1.5 pb-2.5';

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-3 pt-1" role="radiogroup" aria-label="Mode">
        <button type="button" role="radio" aria-checked={mode === 'pvp'} onClick={() => pick('pvp')} className={cn(card, 'arena-versus', ranked && 'arena-ranked')}>
          {ranked && (
            <span className="fight-stamp absolute right-1.5 top-1.5 inline-flex animate-stamp-in items-center gap-1 rounded border-2 px-1.5 py-0.5 text-[0.7rem] font-black italic">
              <Swords className="h-3 w-3" aria-hidden /> Ranked
            </span>
          )}
          <span className="arena-word flex flex-1 items-center text-[3rem] italic" aria-hidden>
            <span className="arena-clash-l inline-block -rotate-[9deg]">V</span>
            <span className="arena-clash-r inline-block rotate-[9deg]">S</span>
          </span>
          <span className="arena-word text-xl [text-shadow:1.5px_1.5px_0_hsl(230_45%_12%)]">Versus</span>
        </button>
        <button type="button" role="radio" aria-checked={mode === 'co-op'} onClick={() => pick('co-op')} className={cn(card, 'arena-coop')}>
          <span className="flex flex-1 items-center" aria-hidden>
            <span className="arena-clash-r h-12 w-12 rounded-full border-2 border-[hsl(230_45%_12%)] bg-sun" />
            <span className="arena-clash-l -ml-4 h-12 w-12 rounded-full border-2 border-[hsl(230_45%_12%)] bg-[hsl(45_45%_97%/0.85)]" />
          </span>
          <span className="arena-word text-xl [text-shadow:1.5px_1.5px_0_hsl(230_45%_12%)]">Co-op</span>
        </button>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={ranked}
        onClick={toggleRanked}
        className={cn(
          'fight-switch flex h-16 w-full items-center gap-3 rounded-lg border-2 border-ink px-4 text-left transition-[transform,box-shadow] duration-150 active:translate-y-px',
          ranked ? 'shadow-[4px_4px_0_hsl(var(--tomato))]' : 'shadow-print-sm'
        )}
      >
        <span className="fight-glove fight-glove-l" aria-hidden />
        <span className="fight-glove fight-glove-r" aria-hidden />
        <span className="fight-spark" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={cn('block text-[1.7rem] leading-none', ranked ? 'fight-type' : 'font-display font-black italic')}>Ranked</span>
          <span className="mt-1 block text-xs font-semibold">{ranked ? 'Your rating is on the line' : 'Off. Nobody’s rating moves'}</span>
        </span>
        <span
          className={cn(
            'grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 transition-[transform,background-color,border-color] duration-300 [transition-timing-function:cubic-bezier(.3,1.7,.5,1)]',
            ranked ? 'rotate-[-12deg] scale-110 border-[hsl(45_45%_97%)] bg-[hsl(230_38%_8%)]' : 'border-current'
          )}
          aria-hidden
        >
          <Swords className="h-5 w-5" strokeWidth={2.5} />
        </span>
      </button>
    </div>
  );
}
