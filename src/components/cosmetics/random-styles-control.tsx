'use client';

import { useState } from 'react';
import { Dices, FileText, Grid2x2, Keyboard, Palette, Shuffle, type LucideIcon } from 'lucide-react';

import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { Switch } from '@/components/ui/switch';
import {
  CATALOG_BY_ID,
  DEFAULT_EQUIPPED,
  LOCAL_SLOTS,
  ownedKeysForSlot,
  type LocalSlot,
} from '@/lib/rewards/catalog';
import { cn } from '@/lib/utils';

const SLOT_META: Record<LocalSlot, { label: string; short: string; Icon: LucideIcon }> = {
  theme: { label: 'Theme', short: 'Theme', Icon: Palette },
  tiles: { label: 'Tiles', short: 'Tiles', Icon: Grid2x2 },
  keys: { label: 'Keyboard', short: 'Keys', Icon: Keyboard },
  paper: { label: 'Board', short: 'Board', Icon: FileText },
};

/**
 * Controls match-to-match randomisation for client-only cosmetics (Theme, Tiles,
 * Keyboard, Board) — never touching what other players see (Frame, Banner, Name, Title).
 * The last random roll stays active in lobbies until the next match begins.
 */
export function RandomStylesControl({
  variant = 'bar',
  focusedSlot,
  className,
}: {
  variant?: 'bar' | 'compact';
  focusedSlot?: LocalSlot;
  className?: string;
}) {
  const { state, equipped, randomStyles, setSlotRandom, setAllLocalRandom, rollRandomNow } = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const [rolling, setRolling] = useState(false);

  const enabledSlots = LOCAL_SLOTS.filter((s) => randomStyles.enabled[s]);
  const anyOn = enabledSlots.length > 0;
  const activeEq = equipped ?? DEFAULT_EQUIPPED;

  const toggleMaster = (checked: boolean) => {
    playSound(checked ? 'click_pallo' : 'cancel');
    triggerHaptic(checked ? 'medium' : 'light');
    setAllLocalRandom(checked);
  };

  const toggleSlot = (slot: LocalSlot) => {
    const next = !randomStyles.enabled[slot];
    playSound(next ? 'click_pallo' : 'quick_pop');
    triggerHaptic('light');
    setSlotRandom(slot, next);
  };

  const handleRollNow = () => {
    if (!anyOn) return;
    playSound('click_pallo');
    triggerHaptic('light');
    setRolling(true);
    rollRandomNow();
    window.setTimeout(() => setRolling(false), 320);
  };

  if (variant === 'compact') {
    return (
      <div
        className={cn(
          'rounded-xl border-2 border-ink bg-card p-2.5 shadow-print-sm',
          className
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                'grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 border-ink transition-colors',
                anyOn ? 'bg-cobalt text-on-cobalt' : 'bg-paper text-ink-soft'
              )}
              aria-hidden
            >
              <Shuffle className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold leading-tight text-ink">
                Random each match
              </p>
              <p className="truncate text-[0.65rem] font-medium leading-tight text-ink-soft">
                Private look · kept in lobby
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {anyOn && (
              <button
                type="button"
                onClick={handleRollNow}
                aria-label="Shuffle random styles now"
                title="Shuffle now"
                className="grid h-7 w-7 place-items-center rounded-md border-[1.5px] border-ink bg-paper text-ink shadow-print-sm transition-transform hover:-translate-y-px active:translate-y-px active:shadow-none"
              >
                <Dices className={cn('h-3.5 w-3.5 transition-transform duration-300', rolling && 'rotate-180')} />
              </button>
            )}
            <Switch
              checked={anyOn}
              onCheckedChange={toggleMaster}
              aria-label="Randomize private styles between matches"
            />
          </div>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-1" role="group" aria-label="Randomize by style type">
          {LOCAL_SLOTS.map((slot) => {
            const { short, Icon } = SLOT_META[slot];
            const on = randomStyles.enabled[slot];
            const count = ownedKeysForSlot(slot, state?.owned).length;
            return (
              <button
                key={slot}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggleSlot(slot)}
                title={count < 2 ? `${short}: unlock more to shuffle` : `Toggle random ${short.toLowerCase()}`}
                className={cn(
                  'flex h-8 min-w-0 items-center justify-center gap-1 rounded-md border-[1.5px] px-1 text-[0.68rem] font-extrabold transition-all',
                  on
                    ? 'border-ink bg-cobalt text-on-cobalt shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                    : 'border-ink/25 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                )}
              >
                <Icon className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">{short}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Random styles between matches"
      className={cn(
        'rounded-md border-2 border-ink bg-card p-3 shadow-print-sm sm:p-3.5',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'grid h-9 w-9 shrink-0 -rotate-2 place-items-center rounded-md border-2 border-ink shadow-print-sm transition-colors',
              anyOn ? 'bg-cobalt text-on-cobalt' : 'bg-paper-sunk text-ink-soft'
            )}
            aria-hidden
          >
            <Shuffle className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-base font-extrabold leading-tight text-ink">
              Random between matches
            </p>
            <p className="text-xs leading-snug text-ink-soft">
              Shuffles only what you see — kept in lobbies until your next match starts.
            </p>
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {anyOn && (
            <button
              type="button"
              onClick={handleRollNow}
              className="btn-press h-8 gap-1.5 bg-paper px-2.5 text-xs text-ink [--press:2px]"
            >
              <Dices className={cn('h-3.5 w-3.5 shrink-0 transition-transform duration-300', rolling && 'rotate-180')} />
              <span>Roll now</span>
            </button>
          )}
          <Switch
            checked={anyOn}
            onCheckedChange={toggleMaster}
            aria-label="Randomize all private styles between matches"
          />
        </div>
      </div>

      <div
        className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
        role="group"
        aria-label="Private style slots to randomize"
      >
        {LOCAL_SLOTS.map((slot) => {
          const { label, Icon } = SLOT_META[slot];
          const on = randomStyles.enabled[slot];
          const focused = focusedSlot === slot;
          const ownedCount = ownedKeysForSlot(slot, state?.owned).length;
          const currentItem = CATALOG_BY_ID.get(`${slot}:${activeEq[slot]}`);
          const sub = on
            ? ownedCount < 2
              ? '1 owned'
              : currentItem?.name ?? 'Shuffling'
            : ownedCount < 2
              ? '1 owned'
              : `${ownedCount} owned`;

          return (
            <button
              key={slot}
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => toggleSlot(slot)}
              className={cn(
                'flex min-w-0 items-center gap-2 rounded-md border-2 px-2.5 py-2 text-left transition-[transform,box-shadow,background-color,border-color] duration-150',
                on
                  ? 'border-ink bg-cobalt text-on-cobalt shadow-print-sm -translate-y-0.5'
                  : 'border-ink/30 bg-paper text-ink hover:-translate-y-px hover:border-ink',
                focused && !on && 'border-ink ring-2 ring-cobalt/35'
              )}
            >
              <span
                className={cn(
                  'grid h-7 w-7 shrink-0 place-items-center rounded border-[1.5px]',
                  on ? 'border-current/40 bg-paper/20' : 'border-ink/30 bg-paper-sunk text-ink-soft'
                )}
                aria-hidden
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-1 text-xs font-extrabold leading-tight">
                  <span className="truncate">{label}</span>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-1.5 py-px text-[0.6rem] font-black uppercase leading-tight',
                      on ? 'bg-paper/25 text-current' : 'bg-ink/10 text-ink-soft'
                    )}
                  >
                    {on ? 'On' : 'Off'}
                  </span>
                </span>
                <span className={cn('mt-0.5 block truncate text-[0.68rem] font-medium leading-tight', on ? 'opacity-90' : 'text-ink-soft')}>
                  {sub}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
