'use client';

import { useId, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Dices,
  Layers,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';

import { eligibleRandomPacks, useRewards, type RandomStylesMode } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { Switch } from '@/components/ui/switch';
import { LOCAL_SLOTS, type LocalSlot } from '@/lib/rewards/catalog';
import { PACK_BY_ID } from '@/lib/rewards/packs';
import { cn } from '@/lib/utils';

const SLOT_LABEL: Record<LocalSlot, string> = {
  theme: 'Theme',
  tiles: 'Tiles',
  keys: 'Keyboard',
  paper: 'Board',
};

const INLINE_PACK_LIMIT = 6;

/**
 * Styles-only control for match-to-match randomisation of private (client-only)
 * cosmetics. Collapses to a single calm bar when off, and reveals a focused
 * Packs / Parts tray when on so the Styles locker stays uncluttered.
 */
export function RandomStylesControl({
  focusedSlot,
  className,
}: {
  focusedSlot?: LocalSlot;
  className?: string;
}) {
  const {
    state,
    randomStyles,
    setRandomMode,
    togglePackInRandom,
    setSlotRandom,
    setAllLocalRandom,
    rollRandomNow,
  } = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const [rolling, setRolling] = useState(false);
  const [packsExpanded, setPacksExpanded] = useState(false);

  const headingId = useId();
  const switchId = useId();
  const packListId = useId();

  const eligiblePacks = useMemo(() => eligibleRandomPacks(state?.owned), [state?.owned]);
  const includedPacks = useMemo(
    () => eligiblePacks.filter(({ pack }) => !randomStyles.excludedPackIds.includes(pack.id)),
    [eligiblePacks, randomStyles.excludedPackIds]
  );

  const enabledSlots = LOCAL_SLOTS.filter((s) => randomStyles.enabled[s]);
  const isPacksMode = randomStyles.mode === 'packs';
  const anyOn = isPacksMode ? randomStyles.packsEnabled : enabledSlots.length > 0;
  const currentPack = randomStyles.currentPackId ? PACK_BY_ID.get(randomStyles.currentPackId) ?? null : null;
  const showPackChips = eligiblePacks.length > 0 && (eligiblePacks.length <= INLINE_PACK_LIMIT || packsExpanded);

  const handleModeChange = (nextMode: RandomStylesMode) => {
    if (nextMode === randomStyles.mode) return;
    playSound('click_pallo');
    triggerHaptic('light');
    setRandomMode(nextMode);
  };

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

  const handleTogglePack = (packId: string) => {
    const wasExcluded = randomStyles.excludedPackIds.includes(packId);
    playSound(wasExcluded ? 'click_pallo' : 'quick_pop');
    triggerHaptic('light');
    togglePackInRandom(packId);
  };

  const handleRollNow = () => {
    if (!anyOn) return;
    playSound('click_pallo');
    triggerHaptic('light');
    setRolling(true);
    rollRandomNow();
    window.setTimeout(() => setRolling(false), 320);
  };

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'rounded-md border-2 border-ink bg-card transition-shadow duration-150',
        anyOn ? 'shadow-print-sm' : 'shadow-none',
        className
      )}
    >
      {/* Always-visible compact bar */}
      <div className="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-3.5">
        <label htmlFor={switchId} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
          <span
            className={cn(
              'grid h-8 w-8 shrink-0 place-items-center rounded-md border-2 border-ink transition-colors',
              anyOn ? 'bg-cobalt text-on-cobalt shadow-[2px_2px_0_var(--shadow-ink)]' : 'bg-paper-sunk text-ink-soft'
            )}
            aria-hidden
          >
            <Shuffle className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            <span id={headingId} className="block truncate font-display text-sm font-extrabold leading-tight text-ink sm:text-[0.95rem]">
              Random between matches
            </span>
            <span className="block truncate text-xs leading-snug text-ink-soft">
              {anyOn
                ? isPacksMode
                  ? currentPack
                    ? `Now wearing ${currentPack.name} · kept in lobbies`
                    : 'Shuffling private pack pieces · kept in lobbies'
                  : `Shuffling ${enabledSlots.length} of ${LOCAL_SLOTS.length} private parts · kept in lobbies`
                : 'Private look only — kept in lobbies until your next match'}
            </span>
          </span>
        </label>

        <div className="flex shrink-0 items-center gap-2">
          {anyOn && (
            <button
              type="button"
              onClick={handleRollNow}
              aria-label="Roll a new random style now"
              className="btn-press h-8 gap-1.5 bg-paper px-2.5 text-xs text-ink [--press:2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2"
            >
              <Dices className={cn('h-3.5 w-3.5 shrink-0 transition-transform duration-300', rolling && 'rotate-180')} aria-hidden />
              <span>Roll</span>
            </button>
          )}
          <Switch
            id={switchId}
            checked={anyOn}
            onCheckedChange={toggleMaster}
            disabled={isPacksMode && eligiblePacks.length === 0}
            aria-label="Randomize private styles between matches"
          />
        </div>
      </div>

      {/* Progressive disclosure tray: only shown while Random is ON */}
      {anyOn && (
        <div className="border-t border-ink/15 px-3 pb-3 pt-2.5 sm:px-3.5">
          {/* Row 1: Mode switcher + live status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex rounded-md border-[1.5px] border-ink/30 bg-paper-sunk p-0.5"
              role="radiogroup"
              aria-label="Random style mode"
            >
              <button
                type="button"
                role="radio"
                aria-checked={isPacksMode}
                onClick={() => handleModeChange('packs')}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt',
                  isPacksMode
                    ? 'bg-ink text-paper'
                    : 'text-ink-soft hover:text-ink'
                )}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>Packs</span>
                <span className="numeral text-[0.68rem] opacity-80">{includedPacks.length}</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!isPacksMode}
                onClick={() => handleModeChange('parts')}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt',
                  !isPacksMode
                    ? 'bg-ink text-paper'
                    : 'text-ink-soft hover:text-ink'
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>Parts</span>
                <span className="numeral text-[0.68rem] opacity-80">
                  {enabledSlots.length}/{LOCAL_SLOTS.length}
                </span>
              </button>
            </div>

            <div aria-live="polite" className="text-xs font-medium text-ink-soft">
              {isPacksMode ? (
                eligiblePacks.length < 2 ? (
                  <span>Own 2+ packs to shuffle</span>
                ) : eligiblePacks.length > INLINE_PACK_LIMIT ? (
                  <button
                    type="button"
                    aria-expanded={packsExpanded}
                    aria-controls={packListId}
                    onClick={() => {
                      playSound('quick_pop');
                      setPacksExpanded((v) => !v);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded px-2 font-bold text-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
                  >
                    <span>
                      {includedPacks.length === eligiblePacks.length
                        ? `All ${eligiblePacks.length} packs`
                        : `${includedPacks.length} of ${eligiblePacks.length} packs`}
                    </span>
                    <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', packsExpanded && 'rotate-180')} aria-hidden />
                  </button>
                ) : (
                  <span>Choose which packs shuffle</span>
                )
              ) : (
                <span>Check which parts change</span>
              )}
            </div>
          </div>

          {/* Row 2: Pack pills or Part checkboxes */}
          {isPacksMode ? (
            showPackChips && (
              <div
                id={packListId}
                className="mt-2.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-0.5"
                role="group"
                aria-label="Owned packs included in random shuffle"
              >
                {eligiblePacks.map(({ pack }) => {
                  const included = !randomStyles.excludedPackIds.includes(pack.id);
                  const isCurrent = randomStyles.currentPackId === pack.id;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      role="checkbox"
                      aria-checked={included}
                      onClick={() => handleTogglePack(pack.id)}
                      className={cn(
                        'inline-flex min-h-9 items-center gap-1.5 rounded-md border-[1.5px] px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-1',
                        isCurrent
                          ? 'border-ink bg-cobalt text-on-cobalt'
                          : included
                            ? 'border-ink bg-paper text-ink hover:bg-paper-sunk'
                            : 'border-ink/25 bg-paper-sunk/60 text-ink-soft hover:border-ink/50 hover:text-ink'
                      )}
                    >
                      <span
                        className={cn(
                          'grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[3px] border',
                          isCurrent
                            ? 'border-current bg-paper/20'
                            : included
                              ? 'border-ink bg-cobalt text-on-cobalt'
                              : 'border-ink/35 bg-paper'
                        )}
                        aria-hidden
                      >
                        {included && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </span>
                      <span className="truncate">{pack.name}</span>
                    </button>
                  );
                })}
              </div>
            )
          ) : (
            <div
              className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
              role="group"
              aria-label="Private parts that change between matches"
            >
              {LOCAL_SLOTS.map((slot) => {
                const on = randomStyles.enabled[slot];
                const focused = focusedSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggleSlot(slot)}
                    className={cn(
                      'flex min-h-10 items-center justify-between gap-2 rounded-md border-[1.5px] px-3 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-1',
                      on
                        ? 'border-ink bg-cobalt text-on-cobalt'
                        : 'border-ink/30 bg-paper text-ink-soft hover:border-ink hover:text-ink',
                      focused && !on && 'border-ink text-ink'
                    )}
                  >
                    <span className="truncate">{SLOT_LABEL[slot]}</span>
                    <span
                      className={cn(
                        'grid h-4 w-4 shrink-0 place-items-center rounded-[3px] border',
                        on ? 'border-current bg-paper/20 text-current' : 'border-ink/35 bg-paper text-transparent'
                      )}
                      aria-hidden
                    >
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
