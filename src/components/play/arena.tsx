'use client';

import { CrossedSwords } from '@/components/play/crossed-swords';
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
  const card = 'arena flex h-44 flex-col rounded-[0.5rem]';
  const versus = mode === 'pvp';

  return (
    <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-3 px-1 pt-1 sm:grid-cols-2">
      {/* Versus holds two controls: pick the mode up top, raise the stakes along the bottom. */}
      <div className={cn(card, 'arena-versus', ranked && 'arena-ranked')} data-on={versus}>
        <button type="button" role="radio" aria-checked={versus} onClick={() => pick('pvp')} className="arena-pick flex min-h-0 flex-1 flex-col items-center justify-end gap-1 pb-2">
          <span className="arena-word flex flex-1 items-center text-[3rem] italic" aria-hidden>
            <span className="arena-clash-l inline-block -rotate-[9deg]">V</span>
            <span className="arena-clash-r inline-block rotate-[9deg]">S</span>
          </span>
          <span className="arena-word text-xl [text-shadow:1.5px_1.5px_0_hsl(230_45%_12%)]">Versus</span>
        </button>
        <button type="button" role="switch" aria-checked={ranked} onClick={toggleRanked} className="ranked-strip arena-pick flex h-12 shrink-0 items-center justify-center gap-0.5 px-1 min-[360px]:gap-1.5 sm:gap-2">
          <CrossedSwords armed={ranked} />
          <span className="fight-type pr-0.5 text-[clamp(0.9rem,4.8vw,1.35rem)] leading-none">Ranked</span>
          <span className="ranked-knob" aria-hidden />
        </button>
      </div>

      <button type="button" role="radio" aria-checked={!versus} data-on={!versus} onClick={() => pick('co-op')} className={cn(card, 'arena-coop items-center justify-end gap-1.5 pb-2.5')}>
        <span className="flex flex-1 items-center" aria-hidden>
          <span className="arena-clash-r h-14 w-14 rounded-full border-2 border-[hsl(230_45%_12%)] bg-sun" />
          <span className="arena-clash-l -ml-4 h-14 w-14 rounded-full border-2 border-[hsl(230_45%_12%)] bg-[hsl(45_45%_97%/0.85)]" />
        </span>
        <span className="arena-word text-xl [text-shadow:1.5px_1.5px_0_hsl(230_45%_12%)]">Co-op</span>
      </button>
    </div>
  );
}
