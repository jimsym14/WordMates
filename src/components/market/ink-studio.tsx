'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Dices, Palette, Pipette, RotateCcw } from 'lucide-react';

import {
  INK_PRESETS,
  INK_SWATCHES,
  isCustomizableItem,
  normalizeHex,
  type PatternColors,
} from '@/lib/rewards/palettes';
import { CATALOG_BY_ID } from '@/lib/rewards/catalog';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

/**
 * Tactile two-ink colour customiser for banners and profile frames.
 * Updates live in the Mirror on every change and persists automatically to the
 * player's account (and public profile for all other users).
 */
export function InkStudio({
  slot,
  itemKey,
  savedColors,
  draftColors,
  onDraftChange,
  onCommit,
  canSave,
  owned,
}: {
  slot: 'frame' | 'banner';
  itemKey: string;
  savedColors: PatternColors | null;
  draftColors: PatternColors | null | undefined;
  onDraftChange: (next: PatternColors | null | undefined) => void;
  onCommit: (itemId: string, next: PatternColors | null) => Promise<void>;
  canSave: boolean;
  owned: boolean;
}) {
  const { playSound } = useSound();
  const [channel, setChannel] = useState<'primary' | 'secondary'>('primary');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const debounceRef = useRef<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const itemId = `${slot}:${itemKey}`;
  const catalogItem = CATALOG_BY_ID.get(itemId);
  const customizable = isCustomizableItem(slot, itemKey);

  // Clear pending timers on unmount or item switch
  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, [itemId]);

  if (!customizable) {
    return (
      <div className="flex items-center justify-between gap-3 border-t-2 border-ink bg-paper-sunk/70 px-3 py-2.5 text-sm sm:px-4">
        <span className="inline-flex items-center gap-2 font-semibold text-ink-soft">
          <Palette className="h-4 w-4 shrink-0 text-pink" />
          Wear any {slot} pattern below to paint it in your own two inks.
        </span>
      </div>
    );
  }

  // Resolve current effective pair (draft overrides saved; fallback to item swatch defaults for picker display)
  const fallbackPrimary = normalizeHex(catalogItem?.swatch?.[0]) ?? '#FF3E8A';
  const fallbackSecondary = normalizeHex(catalogItem?.swatch?.[1]) ?? '#FFC21A';
  const activeColors: PatternColors | null = draftColors !== undefined ? draftColors : savedColors;
  const displayPrimary = activeColors?.primary ?? fallbackPrimary;
  const displaySecondary = activeColors?.secondary ?? fallbackSecondary;
  const isDefault = activeColors === null;

  const persist = (next: PatternColors | null, immediate: boolean) => {
    onDraftChange(next);
    if (!canSave || !owned) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);

    const run = async () => {
      setSaveState('saving');
      try {
        await onCommit(itemId, next);
        onDraftChange(undefined);
        setSaveState('saved');
        savedTimerRef.current = window.setTimeout(() => setSaveState('idle'), 1800);
      } catch {
        setSaveState('error');
      }
    };

    if (immediate) void run();
    else debounceRef.current = window.setTimeout(() => void run(), 300);
  };

  const pickHex = (hex: string, immediate: boolean) => {
    const clean = normalizeHex(hex);
    if (!clean) return;
    const next: PatternColors =
      channel === 'primary'
        ? { primary: clean, secondary: displaySecondary }
        : { primary: displayPrimary, secondary: clean };
    if (immediate) playSound('click_pallo');
    persist(next, immediate);
  };

  const applyPair = (pair: PatternColors | null) => {
    playSound('click_pallo');
    persist(pair, true);
  };

  const swap = () => {
    playSound('click_pallo');
    persist({ primary: displaySecondary, secondary: displayPrimary }, true);
  };

  const shuffle = () => {
    playSound('pop_tap');
    const a = INK_SWATCHES[Math.floor(Math.random() * INK_SWATCHES.length)];
    let b = INK_SWATCHES[Math.floor(Math.random() * INK_SWATCHES.length)];
    while (b.hex === a.hex) b = INK_SWATCHES[Math.floor(Math.random() * INK_SWATCHES.length)];
    persist({ primary: a.hex, secondary: b.hex }, true);
  };

  const activeHex = channel === 'primary' ? displayPrimary : displaySecondary;

  return (
    <div className="border-t-2 border-ink bg-card px-3 py-2.5 sm:px-4 sm:py-3">
      {/* Row 1: Title, Ink 1 / Ink 2 toggles, utility actions, save indicator */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold sm:text-base">
          <Palette className="h-4 w-4 text-pink" />
          <span className="truncate">{catalogItem?.name ?? 'Pattern'}</span>
        </span>

        {/* Two ink-well channel buttons */}
        <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Ink channel">
          {(
            [
              ['primary', 'Ink 1', displayPrimary],
              ['secondary', 'Ink 2', displaySecondary],
            ] as const
          ).map(([id, label, hex]) => {
            const active = channel === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  playSound('click_pallo');
                  setChannel(id);
                }}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border-2 px-2.5 text-xs font-bold transition-[transform,box-shadow]',
                  active
                    ? 'border-ink bg-ink text-paper shadow-[2px_2px_0_hsl(var(--pink))]'
                    : 'border-ink/40 bg-paper text-ink hover:border-ink'
                )}
              >
                <span
                  className="ink-swatch h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-paper/90 ring-1 ring-ink"
                  style={{ backgroundColor: hex }}
                  aria-hidden
                />
                {label}
              </button>
            );
          })}

          {/* Native full-spectrum custom hex picker */}
          <label
            className="relative inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-xs font-bold text-ink hover:bg-ink/[0.05] focus-within:ring-2 focus-within:ring-cobalt"
            title="Pick any custom colour"
          >
            <Pipette className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Custom</span>
            <input
              type="color"
              value={activeHex}
              onChange={(e) => pickHex(e.target.value, false)}
              aria-label={`Custom hex colour for ${channel === 'primary' ? 'Ink 1' : 'Ink 2'}`}
              className="sr-only"
            />
          </label>
        </div>

        {/* Utility actions & status */}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={swap}
            className="grid h-8 w-8 place-items-center rounded-md border-[1.5px] border-ink/40 bg-paper text-ink hover:border-ink hover:bg-ink/[0.05]"
            aria-label="Swap Ink 1 and Ink 2"
            title="Swap inks"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={shuffle}
            className="grid h-8 w-8 place-items-center rounded-md border-[1.5px] border-ink/40 bg-paper text-ink hover:border-ink hover:bg-ink/[0.05]"
            aria-label="Random ink pairing"
            title="Random inks"
          >
            <Dices className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyPair(null)}
            disabled={isDefault}
            className="grid h-8 w-8 place-items-center rounded-md border-[1.5px] border-ink/40 bg-paper text-ink hover:border-ink hover:bg-ink/[0.05] disabled:opacity-35"
            aria-label="Reset to theme default colours"
            title="Match theme"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          {saveState === 'saving' && <span className="ml-1 text-xs font-semibold text-ink-soft">Saving…</span>}
          {saveState === 'saved' && (
            <span className="ml-1 inline-flex items-center gap-0.5 rounded-full border border-ink bg-kelly px-2 py-0.5 text-[11px] font-bold text-on-kelly">
              <Check className="h-3 w-3" /> Saved
            </span>
          )}
          {saveState === 'error' && <span className="ml-1 text-xs font-semibold text-tomato">Couldn’t save</span>}
          {!owned && <span className="ml-1 rounded-full border border-ink/40 bg-paper-sunk px-2 py-0.5 text-[11px] font-semibold text-ink-soft">Preview</span>}
        </div>
      </div>

      {/* Row 2: Curated Riso Ink Swatches */}
      <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Riso ink colours">
        {INK_SWATCHES.map((sw) => {
          const selected = !isDefault && activeHex.toUpperCase() === sw.hex.toUpperCase();
          return (
            <button
              key={sw.hex}
              type="button"
              onClick={() => pickHex(sw.hex, true)}
              title={sw.name}
              aria-label={`${sw.name}${selected ? ' (selected)' : ''}`}
              aria-pressed={selected}
              className={cn(
                'ink-swatch relative grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink transition-transform hover:scale-110 active:scale-95',
                selected && 'scale-110 ring-2 ring-cobalt ring-offset-1 ring-offset-card'
              )}
              style={{ backgroundColor: sw.hex }}
            >
              {selected && (
                <Check
                  className={cn('h-3.5 w-3.5 stroke-[3]', sw.hex === '#FBF9F3' || sw.hex === '#FFC21A' || sw.hex === '#84CC16' ? 'text-[#1B2140]' : 'text-white')}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Row 3: Quick one-tap 2-ink editorial pairings */}
      <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none" aria-label="Quick ink pairings">
        <button
          type="button"
          onClick={() => applyPair(null)}
          className={cn(
            'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-2.5 text-xs font-bold transition-colors',
            isDefault ? 'border-ink bg-ink text-paper' : 'border-ink/35 bg-paper text-ink hover:border-ink'
          )}
        >
          Theme auto
        </button>
        {INK_PRESETS.map((p) => {
          const active =
            !isDefault &&
            displayPrimary.toUpperCase() === p.primary.toUpperCase() &&
            displaySecondary.toUpperCase() === p.secondary.toUpperCase();
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPair({ primary: p.primary, secondary: p.secondary })}
              className={cn(
                'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-2 text-xs font-bold transition-colors',
                active ? 'border-ink bg-ink text-paper' : 'border-ink/35 bg-paper text-ink hover:border-ink'
              )}
            >
              <span
                className="ink-swatch h-3.5 w-3.5 shrink-0 rounded-full border border-ink"
                style={{ background: `linear-gradient(135deg, ${p.primary} 50%, ${p.secondary} 50%)` }}
                aria-hidden
              />
              {p.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
