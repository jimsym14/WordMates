'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { ArrowLeftRight, Check, Coins, Dices, Eye, EyeOff, Palette, Pipette, RotateCcw } from 'lucide-react';

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { ProfileFrame } from '@/components/profile-frame';
import {
  contrastInkForHex,
  DEFAULT_BANNER_EXTRA_COLORS,
  INK_PRESETS,
  INK_SWATCHES,
  isCustomizableItem,
  isSixColorItem,
  normalizeHex,
  type InkSwatch,
  type PatternColors,
} from '@/lib/rewards/palettes';
import { CATALOG_BY_ID, type CatalogItem } from '@/lib/rewards/catalog';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

type InkChannel = 'primary' | 'secondary' | 'tertiary' | 'quaternary' | 'quinary' | 'senary';

interface SixInkPreset {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  quinary: string;
  tertiary: string;
  quaternary: string;
  senary: string;
}

/** Natural cat-coat tones + café accents arranged cleanly for the 6-channel Cat Studio. */
const CAT_SWATCHES: InkSwatch[] = [
  { name: 'Snow white', hex: '#FFFDF9' },
  { name: 'Warm cream', hex: '#F5DFC4' },
  { name: 'Biscuit sand', hex: '#E2B986' },
  { name: 'Ginger', hex: '#E58F54' },
  { name: 'Cinnamon', hex: '#B85A2A' },
  { name: 'Chocolate', hex: '#5C3A21' },
  { name: 'Silver tabby', hex: '#9CA3AF' },
  { name: 'Charcoal', hex: '#4A4554' },
  { name: 'Tuxedo black', hex: '#1E1B24' },
  { name: 'Soft peach', hex: '#FFB5A7' },
  { name: 'Blush pink', hex: '#F29BB5' },
  { name: 'Lavender', hex: '#9B87F5' },
  { name: 'Sky blue', hex: '#38BDF8' },
  { name: 'Mint', hex: '#14B8A6' },
  { name: 'Honey yellow', hex: '#FFC21A' },
  { name: 'Crimson', hex: '#D91E41' },
];

const CAT_PRESETS: SixInkPreset[] = [
  {
    id: 'calico-tux',
    name: 'Calico & Tuxedo',
    primary: '#FFFDF9',
    secondary: '#1E1B24',
    quinary: '#E58F54',
    tertiary: '#1E1B24',
    quaternary: '#FFFDF9',
    senary: '#4A4554',
  },
  {
    id: 'tortie-siamese',
    name: 'Tortie & Siamese',
    primary: '#1E1B24',
    secondary: '#E58F54',
    quinary: '#F5DFC4',
    tertiary: '#F5DFC4',
    quaternary: '#5C3A21',
    senary: '#E2B986',
  },
  {
    id: 'tabby-snow',
    name: 'Tabby & Snow',
    primary: '#9CA3AF',
    secondary: '#4A4554',
    quinary: '#FFFDF9',
    tertiary: '#FFFDF9',
    quaternary: '#F5DFC4',
    senary: '#E58F54',
  },
  {
    id: 'marmalade-void',
    name: 'Marmalade & Void',
    primary: '#E58F54',
    secondary: '#B85A2A',
    quinary: '#F5DFC4',
    tertiary: '#1E1B24',
    quaternary: '#FFFDF9',
    senary: '#4A4554',
  },
  {
    id: 'mocha-cream',
    name: 'Mocha & Cream',
    primary: '#5C3A21',
    secondary: '#1E1B24',
    quinary: '#F5DFC4',
    tertiary: '#F5DFC4',
    quaternary: '#FFFDF9',
    senary: '#B85A2A',
  },
  {
    id: 'pastel-cafe',
    name: 'Pastel Café',
    primary: '#F5DFC4',
    secondary: '#F29BB5',
    quinary: '#FFFDF9',
    tertiary: '#9B87F5',
    quaternary: '#FFFDF9',
    senary: '#38BDF8',
  },
];

function sameColors(a: PatternColors | null, b: PatternColors | null): boolean {
  if (a === null && b === null) return true;
  if (!a || !b) return false;
  return (
    a.primary.toUpperCase() === b.primary.toUpperCase() &&
    a.secondary.toUpperCase() === b.secondary.toUpperCase() &&
    (a.tertiary?.toUpperCase() ?? '') === (b.tertiary?.toUpperCase() ?? '') &&
    (a.quaternary?.toUpperCase() ?? '') === (b.quaternary?.toUpperCase() ?? '') &&
    (a.quinary?.toUpperCase() ?? '') === (b.quinary?.toUpperCase() ?? '') &&
    (a.senary?.toUpperCase() ?? '') === (b.senary?.toUpperCase() ?? '')
  );
}

/**
 * Full-window Ink Studio modal for customising frames, banners, and keyboards.
 * All edits happen in pure local state with zero network calls while painting
 * (completely lag-free live preview), and only commit when the player clicks Save.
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
  const [channel, setChannel] = useState<InkChannel>('primary');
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

  if (!item || (item.slot !== 'frame' && item.slot !== 'banner' && item.slot !== 'keys')) {
    return null;
  }

  const slot = item.slot;
  const itemKey = item.key;
  const itemId = item.id;
  const catalogItem = CATALOG_BY_ID.get(itemId) ?? item;
  const customizable = isCustomizableItem(slot, itemKey);
  const sixColor = isSixColorItem(slot, itemKey);

  const fallbackPrimary = normalizeHex(catalogItem?.swatch?.[0]) ?? '#FF3E8A';
  const fallbackSecondary = normalizeHex(catalogItem?.swatch?.[1]) ?? '#FFC21A';
  const extraDefaults = sixColor ? DEFAULT_BANNER_EXTRA_COLORS[itemKey] : undefined;
  const fallbackTertiary = normalizeHex(extraDefaults?.[0]) ?? '#4A4554';
  const fallbackQuaternary = normalizeHex(extraDefaults?.[1]) ?? '#FFFDF9';
  const fallbackQuinary = normalizeHex(extraDefaults?.[2]) ?? '#FFFDF9';
  const fallbackSenary = normalizeHex(extraDefaults?.[3]) ?? '#E58F54';

  const displayPrimary = draft?.primary ?? fallbackPrimary;
  const displaySecondary = draft?.secondary ?? fallbackSecondary;
  const displayTertiary = draft?.tertiary ?? fallbackTertiary;
  const displayQuaternary = draft?.quaternary ?? fallbackQuaternary;
  const displayQuinary = draft?.quinary ?? fallbackQuinary;
  const displaySenary = draft?.senary ?? fallbackSenary;

  const isDefault = draft === null;
  const dirty = !sameColors(draft, savedColors);

  const cat1Channels: { id: InkChannel; shortLabel: string; fullLabel: string; hex: string }[] = [
    { id: 'primary', shortLabel: 'Coat', fullLabel: 'Left Kitty · Coat', hex: displayPrimary },
    { id: 'secondary', shortLabel: 'Spots 1', fullLabel: 'Left Kitty · Spots 1', hex: displaySecondary },
    { id: 'quinary', shortLabel: 'Spots 2', fullLabel: 'Left Kitty · Spots 2', hex: displayQuinary },
  ];
  const cat2Channels: { id: InkChannel; shortLabel: string; fullLabel: string; hex: string }[] = [
    { id: 'tertiary', shortLabel: 'Coat', fullLabel: 'Right Kitty · Coat', hex: displayTertiary },
    { id: 'quaternary', shortLabel: 'Spots 1', fullLabel: 'Right Kitty · Spots 1', hex: displayQuaternary },
    { id: 'senary', shortLabel: 'Spots 2', fullLabel: 'Right Kitty · Spots 2', hex: displaySenary },
  ];

  const standardChannels: { id: InkChannel; shortLabel: string; fullLabel: string; hex: string }[] =
    slot === 'keys'
      ? [
          { id: 'primary', shortLabel: 'Keycaps', fullLabel: 'Keycaps', hex: displayPrimary },
          { id: 'secondary', shortLabel: 'Wide & border', fullLabel: 'Wide & border', hex: displaySecondary },
        ]
      : [
          { id: 'primary', shortLabel: 'Ink 1', fullLabel: 'Ink 1', hex: displayPrimary },
          { id: 'secondary', shortLabel: 'Ink 2', fullLabel: 'Ink 2', hex: displaySecondary },
        ];

  const allChannels = sixColor ? [...cat1Channels, ...cat2Channels] : standardChannels;
  const activeChannelObj = allChannels.find((c) => c.id === channel) ?? allChannels[0];
  const activeHex = activeChannelObj.hex;
  const activeSwatches = sixColor ? CAT_SWATCHES : INK_SWATCHES;

  const setHexLive = (hex: string, sound: boolean) => {
    const clean = normalizeHex(hex);
    if (!clean) return;
    const base: PatternColors = sixColor
      ? {
          primary: displayPrimary,
          secondary: displaySecondary,
          tertiary: displayTertiary,
          quaternary: displayQuaternary,
          quinary: displayQuinary,
          senary: displaySenary,
        }
      : { primary: displayPrimary, secondary: displaySecondary };
    const next: PatternColors = { ...base, [channel]: clean };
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
    if (sixColor) {
      setDraft({
        primary: displayTertiary,
        secondary: displayQuaternary,
        quinary: displaySenary,
        tertiary: displayPrimary,
        quaternary: displaySecondary,
        senary: displayQuinary,
      });
    } else {
      setDraft({ primary: displaySecondary, secondary: displayPrimary });
    }
    setError(null);
  };

  const shuffle = () => {
    playSound('pop_tap');
    const pool = activeSwatches;
    const pick = (exclude: string[]) => {
      let chosen = pool[Math.floor(Math.random() * pool.length)].hex;
      let tries = 0;
      while (exclude.includes(chosen) && tries < 24) {
        chosen = pool[Math.floor(Math.random() * pool.length)].hex;
        tries += 1;
      }
      return chosen;
    };
    const a = pick([]);
    const b = pick([a]);
    if (sixColor) {
      const c = pick([a, b]);
      const d = pick([]);
      const e = pick([d]);
      const f = pick([d, e]);
      setDraft({ primary: a, secondary: b, quinary: c, tertiary: d, quaternary: e, senary: f });
    } else {
      setDraft({ primary: a, secondary: b });
    }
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

  // Live preview state
  const previewBannerKey = slot === 'banner' ? itemKey : previewProfile.bannerKey;
  const previewBannerColors = slot === 'banner' ? draft : previewProfile.bannerColors;
  const previewFrameKey = slot === 'frame' ? itemKey : previewProfile.frameKey;
  const previewFrameColors = slot === 'frame' ? draft : previewProfile.frameColors;
  const previewKeyVars: CSSProperties | undefined =
    slot === 'keys' && draft
      ? ({
          '--wm-key-c1': displayPrimary,
          '--wm-key-c2': displaySecondary,
          '--wm-key-fg': contrastInkForHex(displayPrimary),
          '--wm-key-wide-fg': contrastInkForHex(displaySecondary),
        } as CSSProperties)
      : undefined;

  const slotNoun = slot === 'keys' ? 'keyboard' : slot;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="flex max-h-[min(92dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b-2 border-ink bg-paper px-5 py-3.5 text-left">
          <div className="flex items-center gap-2.5 pr-8">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border-2 border-ink bg-pink text-on-pink shadow-print-sm">
              <Palette className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="truncate font-display text-xl font-extrabold leading-tight">
                {catalogItem.name}
              </DialogTitle>
              <DialogDescription className="text-xs font-medium text-ink-soft">
                {owned
                  ? slot === 'keys'
                    ? 'Customise keycap and wide-key colours live — or reset to its original palette anytime.'
                    : sixColor
                      ? 'Paint each kitty with 3 independent colours (coat + two spot sets) — synced to your profile.'
                      : `Customise your ${slotNoun} inks live — everyone sees your saved colours.`
                  : `Preview custom colours on this ${slotNoun} before unlocking.`}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Live preview bay */}
        <div className="border-b-2 border-ink bg-paper-sunk/70 px-5 py-3.5">
          {slot === 'keys' ? (
            <div className="board-paper overflow-hidden rounded-lg border-2 border-ink p-3.5 shadow-print-sm">
              <div
                className={cn(
                  'mx-auto flex max-w-sm flex-col items-center gap-1.5',
                  `keys-preview-${itemKey}`,
                  !isDefault && 'keys-custom-scope'
                )}
                style={previewKeyVars}
                aria-hidden
              >
                <div className="flex w-full justify-center gap-1">
                  {['Q', 'W', 'E', 'R', 'T', 'Y', 'U'].map((letter) => (
                    <span
                      key={letter}
                      className="key-sample grid h-9 flex-1 place-items-center text-xs font-extrabold"
                    >
                      {letter}
                    </span>
                  ))}
                </div>
                <div className="flex w-full justify-center gap-1">
                  <span className="key-sample key-sample-wide grid h-9 flex-[1.5] place-items-center px-1.5 text-[0.65rem] font-black uppercase tracking-wide">
                    Enter
                  </span>
                  <span className="key-sample grid h-9 flex-1 place-items-center text-xs font-extrabold">
                    A
                  </span>
                  <span
                    className="key pointer-events-none !h-9 !min-w-0 flex-1 !px-0 !text-xs"
                    data-state="correct"
                  >
                    W
                  </span>
                  <span
                    className="key pointer-events-none !h-9 !min-w-0 flex-1 !px-0 !text-xs"
                    data-state="present"
                  >
                    O
                  </span>
                  <span
                    className="key pointer-events-none !h-9 !min-w-0 flex-1 !px-0 !text-xs"
                    data-state="absent"
                  >
                    R
                  </span>
                  <span className="key-sample key-sample-wide grid h-9 flex-[1.35] place-items-center px-1.5 text-[0.68rem] font-black uppercase">
                    Del
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border-2 border-ink shadow-print-sm">
              <Banner
                banner={previewBannerKey}
                colors={previewBannerColors}
                className="flex min-h-[6.8rem] items-center gap-3 p-3.5 sm:min-h-[7.2rem] sm:gap-4 sm:p-4"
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
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2 text-[0.72rem] font-semibold text-ink-soft">
            <div className="flex items-center gap-2">
              <span className="font-bold text-ink">Live preview</span>
              {slot === 'banner' && (
                <button
                  type="button"
                  aria-pressed={hideProfile}
                  onClick={() => {
                    playSound('quick_pop');
                    setHideProfile((v) => !v);
                  }}
                  className={cn(
                    'inline-flex h-6 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-[0.68rem] font-bold transition-colors',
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

            <div className="flex items-center gap-1.5">
              <span className="flex items-center -space-x-1" aria-hidden>
                {allChannels.map((c) => (
                  <span
                    key={c.id}
                    className="ink-swatch h-3.5 w-3.5 rounded-full border border-ink"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </span>
              <span className="text-[0.7rem] font-bold">
                {isDefault
                  ? slot === 'frame'
                    ? 'Theme default'
                    : 'Original'
                  : 'Custom'}
              </span>
            </div>
          </div>
        </div>

        {/* Ink studio controls */}
        {customizable ? (
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            {/* Step 1: Structured Channel Selector */}
            {sixColor ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Cat colour channels">
                {(
                  [
                    { title: 'Left Kitty', list: cat1Channels },
                    { title: 'Right Kitty', list: cat2Channels },
                  ] as const
                ).map((group) => {
                  const groupActive = group.list.some((c) => c.id === channel);
                  return (
                    <div
                      key={group.title}
                      className={cn(
                        'rounded-lg border-2 p-2.5 transition-colors',
                        groupActive ? 'border-ink bg-paper shadow-print-sm' : 'border-ink/25 bg-card/70'
                      )}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-extrabold uppercase tracking-wider text-ink">
                          {group.title}
                        </span>
                        <span className="flex items-center -space-x-1" aria-hidden>
                          {group.list.map((c) => (
                            <span
                              key={c.id}
                              className="ink-swatch h-3.5 w-3.5 rounded-full border border-ink"
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {group.list.map((c) => {
                          const active = channel === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => {
                                playSound('click_pallo');
                                setChannel(c.id);
                              }}
                              className={cn(
                                'flex flex-col items-center gap-1 rounded-md border-2 px-1.5 py-2 text-[0.7rem] font-bold transition-[transform,box-shadow,background-color]',
                                active
                                  ? 'border-ink bg-ink text-paper shadow-[2px_2px_0_hsl(var(--pink))]'
                                  : 'border-ink/25 bg-card text-ink hover:border-ink'
                              )}
                            >
                              <span
                                className="ink-swatch h-5 w-5 rounded-full border-[1.5px] border-paper/90 ring-1 ring-ink"
                                style={{ backgroundColor: c.hex }}
                                aria-hidden
                              />
                              <span className="leading-none">{c.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Colour channels">
                {standardChannels.map((c) => {
                  const active = channel === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        playSound('click_pallo');
                        setChannel(c.id);
                      }}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg border-2 px-3 py-2.5 text-left transition-[transform,box-shadow,background-color]',
                        active
                          ? 'border-ink bg-ink text-paper shadow-[3px_3px_0_hsl(var(--pink))]'
                          : 'border-ink/30 bg-card text-ink hover:border-ink'
                      )}
                    >
                      <span
                        className="ink-swatch h-7 w-7 shrink-0 rounded-full border-2 border-paper/90 ring-1 ring-ink"
                        style={{ backgroundColor: c.hex }}
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-extrabold leading-tight">{c.shortLabel}</span>
                        <span
                          className={cn(
                            'numeral mt-0.5 block text-[0.68rem] font-bold uppercase',
                            active ? 'text-paper/75' : 'text-ink-soft'
                          )}
                        >
                          {c.hex.toUpperCase()}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Step 2: Active-channel custom pipette + utility bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border-[1.5px] border-ink/25 bg-paper-sunk/55 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="ink-swatch h-4 w-4 shrink-0 rounded-full border border-ink"
                  style={{ backgroundColor: activeHex }}
                  aria-hidden
                />
                <span className="truncate text-xs font-extrabold text-ink">{activeChannelObj.fullLabel}</span>
                <span className="numeral hidden text-[0.7rem] font-semibold text-ink-soft sm:inline">
                  {activeHex.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  className="relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border-2 border-ink bg-card px-2.5 text-xs font-bold text-ink hover:bg-paper focus-within:ring-2 focus-within:ring-cobalt"
                  title="Pick any custom hex colour"
                >
                  <Pipette className="h-3.5 w-3.5 text-pink" />
                  <span>Custom</span>
                  <input
                    type="color"
                    value={activeHex}
                    onInput={(e) => setHexLive((e.target as HTMLInputElement).value, false)}
                    onChange={(e) => setHexLive(e.target.value, false)}
                    aria-label={`Custom colour for ${activeChannelObj.fullLabel}`}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={swap}
                  className="grid h-8 w-8 place-items-center rounded-md border-2 border-ink/35 bg-card text-ink hover:border-ink hover:bg-paper"
                  aria-label={sixColor ? 'Swap Left Kitty and Right Kitty' : 'Swap primary and secondary colours'}
                  title={sixColor ? 'Swap kitties' : 'Swap colours'}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={shuffle}
                  className="grid h-8 w-8 place-items-center rounded-md border-2 border-ink/35 bg-card text-ink hover:border-ink hover:bg-paper"
                  aria-label="Random colour pairing"
                  title="Random colours"
                >
                  <Dices className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyPair(null)}
                  disabled={isDefault}
                  className="grid h-8 w-8 place-items-center rounded-md border-2 border-ink/35 bg-card text-ink hover:border-ink hover:bg-paper disabled:opacity-35"
                  aria-label={
                    slot === 'banner'
                      ? 'Reset to original banner colours'
                      : slot === 'keys'
                        ? 'Reset to original keyboard colours'
                        : 'Reset to theme default colours'
                  }
                  title={slot === 'frame' ? 'Match theme' : 'Original colours'}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Step 3: Clean, aligned Swatch Grid */}
            <div>
              <p className="mb-2 text-xs font-bold text-ink-soft">
                {sixColor ? 'Coat & café colours' : 'Curated ink swatches'}
              </p>
              <div
                className="grid grid-cols-8 gap-2 sm:grid-cols-8"
                role="group"
                aria-label="Ink colour swatches"
              >
                {activeSwatches.map((sw) => {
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
                        'ink-swatch relative mx-auto grid h-8 w-8 place-items-center rounded-full border-2 border-ink transition-transform hover:scale-110 active:scale-95',
                        selected && 'scale-110 ring-2 ring-cobalt ring-offset-2 ring-offset-paper'
                      )}
                      style={{ backgroundColor: sw.hex }}
                    >
                      {selected && (
                        <Check
                          className={cn(
                            'h-4 w-4 stroke-[3]',
                            contrastInkForHex(sw.hex) === '#181C2B' ? 'text-[#1B2140]' : 'text-white'
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Quick pairings */}
            <div>
              <p className="mb-2 text-xs font-bold text-ink-soft">
                {sixColor ? 'Cat pairings' : 'Quick pairings'}
              </p>
              <div className="flex flex-wrap gap-1.5" aria-label="Quick colour pairings">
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
                  {slot === 'frame' ? 'Theme auto' : 'Original'}
                </button>
                {sixColor
                  ? CAT_PRESETS.map((p) => {
                      const active =
                        !isDefault &&
                        displayPrimary.toUpperCase() === p.primary.toUpperCase() &&
                        displaySecondary.toUpperCase() === p.secondary.toUpperCase() &&
                        displayQuinary.toUpperCase() === p.quinary.toUpperCase() &&
                        displayTertiary.toUpperCase() === p.tertiary.toUpperCase() &&
                        displayQuaternary.toUpperCase() === p.quaternary.toUpperCase() &&
                        displaySenary.toUpperCase() === p.senary.toUpperCase();
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            applyPair({
                              primary: p.primary,
                              secondary: p.secondary,
                              quinary: p.quinary,
                              tertiary: p.tertiary,
                              quaternary: p.quaternary,
                              senary: p.senary,
                            })
                          }
                          className={cn(
                            'inline-flex h-8 items-center gap-1.5 rounded-full border-[1.5px] px-2.5 text-xs font-bold transition-colors',
                            active
                              ? 'border-ink bg-ink text-paper'
                              : 'border-ink/35 bg-card text-ink hover:border-ink'
                          )}
                        >
                          <span className="flex items-center -space-x-1" aria-hidden>
                            <span
                              className="ink-swatch h-3.5 w-3.5 shrink-0 rounded-full border border-ink"
                              style={{
                                background: `conic-gradient(${p.primary} 0 120deg, ${p.secondary} 120deg 240deg, ${p.quinary} 240deg 360deg)`,
                              }}
                            />
                            <span
                              className="ink-swatch h-3.5 w-3.5 shrink-0 rounded-full border border-ink"
                              style={{
                                background: `conic-gradient(${p.tertiary} 0 120deg, ${p.quaternary} 120deg 240deg, ${p.senary} 240deg 360deg)`,
                              }}
                            />
                          </span>
                          {p.name}
                        </button>
                      );
                    })
                  : INK_PRESETS.map((p) => {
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
