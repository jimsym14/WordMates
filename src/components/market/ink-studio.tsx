'use client';

import { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, Coins, Dices, Eye, EyeOff, Palette, Pipette, RotateCcw } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { ProfileFrame } from '@/components/profile-frame';
import {
  INK_PRESETS,
  INK_SWATCHES,
  isCustomizableItem,
  normalizeHex,
  type PatternColors,
} from '@/lib/rewards/palettes';
import { CATALOG_BY_ID, type CatalogItem } from '@/lib/rewards/catalog';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

function sameColors(a: PatternColors | null, b: PatternColors | null): boolean {
  if (a === null && b === null) return true;
  if (!a || !b) return false;
  return (
    a.primary.toUpperCase() === b.primary.toUpperCase() &&
    a.secondary.toUpperCase() === b.secondary.toUpperCase()
  );
}

/**
 * Full-window Ink Studio modal for customising frames and banners.
 * All edits happen in pure local state with zero network calls while painting
 * (completely lag-free live preview in a full player banner), and only commit
 * when the player clicks Save.
 */
export function InkStudioDialog({
  item,
  open,
  onClose,
  savedColors,
  onSave,
  onBuyAndSave,
  canSave,
  owned,
  affordable,
  previewProfile,
}: {
  item: CatalogItem | null;
  open: boolean;
  onClose: () => void;
  savedColors: PatternColors | null;
  onSave: (itemId: string, next: PatternColors | null) => Promise<void>;
  onBuyAndSave?: (item: CatalogItem, next: PatternColors | null) => Promise<void>;
  canSave: boolean;
  owned: boolean;
  affordable: boolean;
  previewProfile: {
    username?: string | null;
    photoURL?: string | null;
    frameKey: string;
    frameColors: PatternColors | null;
    bannerKey: string;
    bannerColors: PatternColors | null;
    inkKey: string;
    titleKey: string;
    level?: number | null;
    levelPct?: number;
    coins?: number;
  };
}) {
  const { playSound } = useSound();
  const [channel, setChannel] = useState<'primary' | 'secondary'>('primary');
  const [draft, setDraft] = useState<PatternColors | null>(savedColors);
  const [hideProfile, setHideProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync local draft whenever a new item is opened in the modal
  useEffect(() => {
    if (!open || !item) return;
    setDraft(savedColors);
    setChannel('primary');
    setHideProfile(false);
    setSaving(false);
    setError(null);
  }, [open, item, savedColors]);

  if (!item || (item.slot !== 'frame' && item.slot !== 'banner')) {
    return null;
  }

  const slot = item.slot;
  const itemKey = item.key;
  const itemId = item.id;
  const catalogItem = CATALOG_BY_ID.get(itemId) ?? item;
  const customizable = isCustomizableItem(slot, itemKey);

  const fallbackPrimary = normalizeHex(catalogItem?.swatch?.[0]) ?? '#FF3E8A';
  const fallbackSecondary = normalizeHex(catalogItem?.swatch?.[1]) ?? '#FFC21A';
  const displayPrimary = draft?.primary ?? fallbackPrimary;
  const displaySecondary = draft?.secondary ?? fallbackSecondary;
  const isDefault = draft === null;
  const dirty = !sameColors(draft, savedColors);

  const activeHex = channel === 'primary' ? displayPrimary : displaySecondary;

  const setHexLive = (hex: string, sound: boolean) => {
    const clean = normalizeHex(hex);
    if (!clean) return;
    const next: PatternColors =
      channel === 'primary'
        ? { primary: clean, secondary: displaySecondary }
        : { primary: displayPrimary, secondary: clean };
    if (sound) playSound('click_pallo');
    setDraft(next);
    setError(null);
  };

  const applyPair = (pair: PatternColors | null) => {
    playSound('click_pallo');
    setDraft(pair);
    setError(null);
  };

  const swap = () => {
    playSound('click_pallo');
    setDraft({ primary: displaySecondary, secondary: displayPrimary });
    setError(null);
  };

  const shuffle = () => {
    playSound('pop_tap');
    const a = INK_SWATCHES[Math.floor(Math.random() * INK_SWATCHES.length)];
    let b = INK_SWATCHES[Math.floor(Math.random() * INK_SWATCHES.length)];
    while (b.hex === a.hex) b = INK_SWATCHES[Math.floor(Math.random() * INK_SWATCHES.length)];
    setDraft({ primary: a.hex, secondary: b.hex });
    setError(null);
  };

  const handleSave = async () => {
    if (!canSave || !owned || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(itemId, draft);
      playSound('success_green');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save colours');
    } finally {
      setSaving(false);
    }
  };

  const handleBuyAndSave = async () => {
    if (!onBuyAndSave || !canSave || !affordable || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onBuyAndSave(item, draft);
      playSound('success_green');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t unlock item');
    } finally {
      setSaving(false);
    }
  };

  // Live banner preview uses the live draft for the edited slot and keeps the partner slot intact
  const previewBannerKey = slot === 'banner' ? itemKey : previewProfile.bannerKey;
  const previewBannerColors = slot === 'banner' ? draft : previewProfile.bannerColors;
  const previewFrameKey = slot === 'frame' ? itemKey : previewProfile.frameKey;
  const previewFrameColors = slot === 'frame' ? draft : previewProfile.frameColors;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,46rem)] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b-2 border-ink bg-paper px-5 py-3.5 text-left">
          <div className="flex items-center gap-2 pr-8">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border-2 border-ink bg-pink text-on-pink shadow-print-sm">
              <Palette className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="truncate font-display text-xl font-extrabold leading-tight">
                {catalogItem.name}
              </DialogTitle>
              <DialogDescription className="text-xs font-medium text-ink-soft">
                {owned
                  ? `Customise your ${slot} inks live — everyone sees your saved colours.`
                  : `Preview custom inks on this ${slot} before unlocking.`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Complete live banner preview */}
        <div className="border-b-2 border-ink bg-paper-sunk/60 p-4">
          <div className="overflow-hidden rounded-lg border-2 border-ink shadow-print-sm">
            <Banner
              banner={previewBannerKey}
              colors={previewBannerColors}
              className="flex min-h-[6.6rem] items-center gap-3 p-3.5 sm:min-h-[7rem] sm:gap-4 sm:p-4"
            >
              <div
                className={cn(
                  'flex w-full items-center gap-3 transition-opacity duration-150 sm:gap-4',
                  slot === 'banner' && hideProfile && 'pointer-events-none opacity-0'
                )}
                aria-hidden={slot === 'banner' && hideProfile}
              >
                <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
                  <ProfileFrame
                    name={previewProfile.username}
                    src={previewProfile.photoURL}
                    frame={previewFrameKey}
                    colors={previewFrameColors}
                    size={74}
                  />
                </span>
                <div className="relative min-w-0 flex-1 rounded-md border-2 border-ink bg-paper/95 px-3 py-2 shadow-print-sm">
                  <p className="truncate font-display text-lg font-extrabold leading-tight sm:text-xl">
                    <NameInk ink={previewProfile.inkKey}>{previewProfile.username ?? 'You'}</NameInk>
                  </p>
                  <TitleLine title={previewProfile.titleKey} />
                  {typeof previewProfile.level === 'number' && (
                    <div className="mt-1 flex items-center gap-2 text-xs">
                      <span className="shrink-0 font-bold">Level {previewProfile.level}</span>
                      <span className="relative h-2 flex-1 overflow-hidden rounded-full border border-ink bg-card" aria-hidden>
                        <span
                          className="absolute inset-y-0 left-0 bg-pink"
                          style={{ width: `${(previewProfile.levelPct ?? 0) * 100}%` }}
                        />
                      </span>
                    </div>
                  )}
                </div>
                {typeof previewProfile.coins === 'number' && (
                  <div className="relative hidden shrink-0 items-center gap-1 rounded-md border-2 border-ink bg-sun px-2.5 py-1.5 text-on-sun shadow-print-sm min-[420px]:flex">
                    <Coins className="h-3.5 w-3.5" />
                    <span className="numeral text-base font-black">{previewProfile.coins}</span>
                  </div>
                )}
              </div>
            </Banner>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-[0.72rem] font-semibold text-ink-soft">
            <div className="flex items-center gap-2">
              <span>Live preview</span>
              {slot === 'banner' && (
                <button
                  type="button"
                  aria-pressed={hideProfile}
                  onClick={() => {
                    playSound('quick_pop');
                    setHideProfile((v) => !v);
                  }}
                  className={cn(
                    'inline-flex h-6 items-center gap-1 rounded-full border-[1.5px] px-2 text-[0.68rem] font-bold transition-colors',
                    hideProfile
                      ? 'border-ink bg-ink text-paper'
                      : 'border-ink/30 bg-card text-ink hover:border-ink'
                  )}
                >
                  {hideProfile ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  <span>{hideProfile ? 'Show user box' : 'Hide user box'}</span>
                </button>
              )}
            </div>
            <span>
              {isDefault
                ? slot === 'banner'
                  ? 'Original banner inks'
                  : 'Matching your active theme'
                : `${displayPrimary.toUpperCase()} · ${displaySecondary.toUpperCase()}`}
            </span>
          </div>
        </div>

        {/* Ink studio controls */}
        {customizable ? (
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            {/* Channel selector + custom picker + quick actions */}
            <div className="flex flex-wrap items-center gap-2">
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
                        'inline-flex h-9 items-center gap-1.5 rounded-full border-2 px-3 text-xs font-bold transition-[transform,box-shadow]',
                        active
                          ? 'border-ink bg-ink text-paper shadow-[2px_2px_0_hsl(var(--pink))]'
                          : 'border-ink/40 bg-card text-ink hover:border-ink'
                      )}
                    >
                      <span
                        className="ink-swatch h-4 w-4 shrink-0 rounded-full border-[1.5px] border-paper/90 ring-1 ring-ink"
                        style={{ backgroundColor: hex }}
                        aria-hidden
                      />
                      {label}
                    </button>
                  );
                })}

                <label
                  className="relative inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border-2 border-ink bg-card px-3 text-xs font-bold text-ink hover:bg-ink/[0.05] focus-within:ring-2 focus-within:ring-cobalt"
                  title="Pick any custom colour"
                >
                  <Pipette className="h-3.5 w-3.5" />
                  <span>Custom</span>
                  <input
                    type="color"
                    value={activeHex}
                    onInput={(e) => setHexLive((e.target as HTMLInputElement).value, false)}
                    onChange={(e) => setHexLive(e.target.value, false)}
                    aria-label={`Custom colour for ${channel === 'primary' ? 'Ink 1' : 'Ink 2'}`}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="ml-auto flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={swap}
                  className="grid h-9 w-9 place-items-center rounded-md border-2 border-ink/40 bg-card text-ink hover:border-ink hover:bg-ink/[0.05]"
                  aria-label="Swap Ink 1 and Ink 2"
                  title="Swap inks"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={shuffle}
                  className="grid h-9 w-9 place-items-center rounded-md border-2 border-ink/40 bg-card text-ink hover:border-ink hover:bg-ink/[0.05]"
                  aria-label="Random ink pairing"
                  title="Random inks"
                >
                  <Dices className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => applyPair(null)}
                  disabled={isDefault}
                  className="grid h-9 w-9 place-items-center rounded-md border-2 border-ink/40 bg-card text-ink hover:border-ink hover:bg-ink/[0.05] disabled:opacity-35"
                  aria-label={slot === 'banner' ? 'Reset to original banner colours' : 'Reset to theme default colours'}
                  title={slot === 'banner' ? 'Original inks' : 'Match theme'}
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Curated Riso Ink Swatches */}
            <div>
              <p className="mb-2 text-xs font-bold text-ink-soft">
                Riso inks ({channel === 'primary' ? 'Ink 1' : 'Ink 2'})
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Riso ink colours">
                {INK_SWATCHES.map((sw) => {
                  const selected = !isDefault && activeHex.toUpperCase() === sw.hex.toUpperCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setHexLive(sw.hex, true)}
                      title={sw.name}
                      aria-label={`${sw.name}${selected ? ' (selected)' : ''}`}
                      aria-pressed={selected}
                      className={cn(
                        'ink-swatch relative grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink transition-transform hover:scale-110 active:scale-95',
                        selected && 'scale-110 ring-2 ring-cobalt ring-offset-2 ring-offset-paper'
                      )}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {selected && (
                        <Check
                          className={cn(
                            'h-4 w-4 stroke-[3]',
                            sw.hex === '#FBF9F3' || sw.hex === '#FFC21A' || sw.hex === '#84CC16'
                              ? 'text-[#1B2140]'
                              : 'text-white'
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editorial two-ink pairings */}
            <div>
              <p className="mb-2 text-xs font-bold text-ink-soft">Quick pairings</p>
              <div className="flex flex-wrap gap-1.5" aria-label="Quick ink pairings">
                <button
                  type="button"
                  onClick={() => applyPair(null)}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] px-3 text-xs font-bold transition-colors',
                    isDefault
                      ? 'border-ink bg-ink text-paper'
                      : 'border-ink/35 bg-card text-ink hover:border-ink'
                  )}
                >
                  {slot === 'banner' ? 'Original' : 'Theme auto'}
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
                        'inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] px-2.5 text-xs font-bold transition-colors',
                        active
                          ? 'border-ink bg-ink text-paper'
                          : 'border-ink/35 bg-card text-ink hover:border-ink'
                      )}
                    >
                      <span
                        className="ink-swatch h-3.5 w-3.5 shrink-0 rounded-full border border-ink"
                        style={{
                          background: `linear-gradient(135deg, ${p.primary} 50%, ${p.secondary} 50%)`,
                        }}
                        aria-hidden
                      />
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <p className="text-xs font-semibold text-tomato">{error}</p>}
          </div>
        ) : (
          <div className="px-5 py-6 text-sm text-ink-soft">
            This pattern uses your theme colours automatically.
          </div>
        )}

        {/* Footer actions */}
        <div className="flex shrink-0 items-center gap-2 border-t-2 border-ink bg-paper-raised px-5 py-3.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="btn-press h-11 flex-1 bg-card text-sm [--press:3px]"
          >
            {owned ? 'Cancel' : 'Close'}
          </button>

          {owned ? (
            <button
              type="button"
              disabled={!canSave || saving || !dirty}
              onClick={() => void handleSave()}
              className="btn-press h-11 flex-[1.4] bg-kelly text-sm text-on-kelly [--press:3px]"
            >
              {saving ? 'Saving…' : dirty ? 'Save colours' : 'Saved'}
            </button>
          ) : item.price && onBuyAndSave ? (
            <button
              type="button"
              disabled={!canSave || !affordable || saving}
              onClick={() => void handleBuyAndSave()}
              className="btn-press h-11 flex-[1.4] bg-pink text-sm text-on-pink [--press:3px]"
            >
              {saving ? 'Unlocking…' : `Buy & save (${item.price}¢)`}
            </button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
