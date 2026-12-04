'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Calendar, Check, Clock, Eye, Gift, Layers, Lock, Shuffle } from 'lucide-react';

import { Banner } from '@/components/cosmetics/looks';
import { useFx } from '@/components/fx/fx-provider';
import { ProfileFrame } from '@/components/profile-frame';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { DEFAULT_EQUIPPED, isLocalSlot, LOCAL_SLOTS, type CatalogItem, type Slot } from '@/lib/rewards/catalog';
import { evaluatePack, type StylePack } from '@/lib/rewards/packs';
import { getEventSeasonStatus, SEASONAL_EVENT_BY_ID } from '@/lib/rewards/events';
import { contrastInkForHex } from '@/lib/rewards/palettes';
import { SocialClientError } from '@/lib/social-client';
import { cn } from '@/lib/utils';

const SLOT_SHORT: Record<Slot, string> = {
  theme: 'Theme',
  banner: 'Banner',
  frame: 'Frame',
  paper: 'Board',
  keys: 'Keys',
  tiles: 'Tiles',
  ink: 'Ink',
  title: 'Title',
};

function lockedSummary(items: CatalogItem[]): string {
  const levels = items.map((i) => i.level).filter((n): n is number => typeof n === 'number');
  const elos = items.map((i) => i.elo).filter((n): n is number => typeof n === 'number');
  if (levels.length && !elos.length) {
    const lo = Math.min(...levels);
    const hi = Math.max(...levels);
    return lo === hi ? `Level ${lo}` : `Levels ${lo}–${hi}`;
  }
  if (elos.length && !levels.length) {
    const lo = Math.min(...elos);
    const hi = Math.max(...elos);
    return lo === hi ? `${lo} rating` : `${lo}–${hi} rating`;
  }
  if (levels.length && elos.length) {
    return `Up to Level ${Math.max(...levels)} & ${Math.max(...elos)} rating`;
  }
  return 'Unlock by playing';
}

/**
 * Composite Style Pack card: previews the pack's Banner, Frame, Theme swatch,
 * Board paper and Keyboard keys together, lets players Hold-to-try the whole
 * aesthetic at once, buy remaining coin pieces as a discounted bundle, or equip
 * every owned piece in a single tap.
 */
export function PackCard({
  pack,
  room,
  index,
  tryDisabled,
  onTryPack,
  onGiftPack,
}: {
  pack: StylePack;
  room: 'locker' | 'market';
  index: number;
  tryDisabled: boolean;
  onTryPack: (items: CatalogItem[] | null) => void;
  onGiftPack?: (pack: StylePack) => void;
}) {
  const { state, equipped, randomStyles, customColors, available, buyPack, equipPack, preview } = useRewards();
  const fx = useFx();
  const { playSound, triggerHaptic } = useSound();
  const { toast } = useToast();

  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [held, setHeld] = useState(false);
  const holdTimer = useRef<number | null>(null);

  const status = evaluatePack(pack, state?.owned);
  const seasonalEvent = pack.eventId ? SEASONAL_EVENT_BY_ID.get(pack.eventId) ?? null : null;
  const eventSeason = seasonalEvent ? getEventSeasonStatus(seasonalEvent) : null;
  const activeEq = equipped ?? DEFAULT_EQUIPPED;

  const ownedLocalItems = status.ownedItems.filter((i) => isLocalSlot(i.slot));
  const packShuffled =
    randomStyles.mode === 'packs' &&
    randomStyles.packsEnabled &&
    randomStyles.currentPackId === pack.id;
  const anyLocalRandomOn =
    randomStyles.mode === 'packs'
      ? randomStyles.packsEnabled
      : ownedLocalItems.some((i) => isLocalSlot(i.slot) && randomStyles.enabled[i.slot]);
  const allOwnedWorn =
    ownedLocalItems.length > 0 &&
    !anyLocalRandomOn &&
    LOCAL_SLOTS.every((slot) => {
      const piece = ownedLocalItems.find((i) => i.slot === slot);
      const expected = piece ? piece.key : DEFAULT_EQUIPPED[slot];
      return activeEq[slot] === expected;
    });
  const fullyWearing = status.complete && allOwnedWorn;
  const affordable = (state?.coins ?? 0) >= status.bundlePrice;

  const themeItem = status.items.find((i) => i.slot === 'theme');
  const bannerItem = status.items.find((i) => i.slot === 'banner');
  const frameItem = status.items.find((i) => i.slot === 'frame');
  const paperItem = status.items.find((i) => i.slot === 'paper');
  const keysItem = status.items.find((i) => i.slot === 'keys');
  const tilesItem = status.items.find((i) => i.slot === 'tiles');

  const startTry = useCallback(() => {
    if (tryDisabled) return;
    setHeld(true);
    triggerHaptic('light');
    preview(pack.items);
    onTryPack(status.items);
  }, [onTryPack, pack.items, preview, status.items, triggerHaptic, tryDisabled]);

  const stopTry = useCallback(() => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    setHeld((h) => {
      if (h) {
        preview(null);
        onTryPack(null);
      }
      return false;
    });
  }, [onTryPack, preview]);

  useEffect(() => {
    if (tryDisabled && held) stopTry();
  }, [held, stopTry, tryDisabled]);

  const handleWearPack = async () => {
    if (!available || busy || ownedLocalItems.length === 0) return;
    setBusy(true);
    try {
      await equipPack(pack.id);
      playSound('success_green');
      toast({
        title: `${pack.name} equipped`,
        description: 'Theme, board, keys & tiles updated — banner, frame & name tag kept.',
      });
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof SocialClientError ? e.message : 'Couldn’t equip pack' });
    } finally {
      setBusy(false);
    }
  };

  const handleBuyPack = async () => {
    if (!available || busy || status.buyableMissing.length === 0) return;
    if (!confirm) {
      setConfirm(true);
      playSound('click_pallo');
      return;
    }
    setBusy(true);
    try {
      const boughtCount = status.buyableMissing.length;
      await buyPack(pack.id);
      await equipPack(pack.id);
      void fx.fire({
        kind: 'packUnlock',
        packId: pack.id,
        packName: pack.name,
        tagline: pack.tagline,
        itemCount: boughtCount,
      });
      toast({
        title: `${pack.name} unlocked & equipped!`,
        description: `All ${boughtCount} pieces added to your locker.`,
      });
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof SocialClientError ? e.message : 'Couldn’t buy pack' });
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  const themePaper = themeItem?.swatch[0] ?? '#F2EFE6';
  const themeInk = themeItem?.swatch[1] ?? '#1B2140';
  const themeAccent = themeItem?.swatch[2] ?? '#FF3E8A';
  const themeDark = themeItem?.swatch[3];

  const packPaperClass = paperItem && paperItem.key !== 'plain' ? `paper-swatch-${paperItem.key}` : '';
  const useStyledCardBoard = Boolean(packPaperClass);
  const tileSwatches = tilesItem?.swatch.slice(0, 3) ?? null;
  const tileRadius =
    tilesItem?.key === 'typewriter'
      ? '999px'
      : tilesItem?.key === 'christmas' || tilesItem?.key === 'candy'
        ? '30%'
        : tilesItem?.key === 'halloween'
          ? '44% 44% 16% 16%'
          : tilesItem?.key === 'pascha'
            ? '50% 50% 14% 14%'
            : tilesItem?.key === 'spring'
              ? '38% 12% 38% 12%'
              : tilesItem?.key === 'cat' || tilesItem?.key === 'alitomacho' || tilesItem?.key === 'alitomago'
                ? '7px'
                : '3px';

  const showWearPrimary = room === 'locker' || status.complete;
  const showBuyPrimary = room === 'market' && status.buyableMissing.length > 0;
  const canGiftPack =
    available &&
    Boolean(onGiftPack) &&
    pack.id !== 'classic' &&
    (Boolean(state?.isDev) || (!pack.secret && !pack.eventId && status.items.some((i) => Boolean(i.price))));

  return (
    <li className="animate-press-in" style={{ '--d': `${Math.min(index, 12) * 35}ms` } as CSSProperties}>
      <div
        className={cn(
          'relative flex h-full flex-col rounded-md border-2 border-ink p-3 transition-[transform,box-shadow] duration-150',
          useStyledCardBoard ? packPaperClass : 'bg-card',
          fullyWearing || (room === 'locker' && allOwnedWorn)
            ? 'shadow-[4px_4px_0_hsl(var(--kelly))]'
            : room === 'locker' && packShuffled
              ? 'shadow-[4px_4px_0_hsl(var(--cobalt))]'
              : 'shadow-print-sm',
          held && 'scale-[1.02] shadow-[6px_6px_0_hsl(var(--pink))]'
        )}
        style={
          !held && !(fullyWearing || (room === 'locker' && allOwnedWorn)) && !(room === 'locker' && packShuffled) && seasonalEvent
            ? { boxShadow: `4px 4px 0 ${seasonalEvent.accent[0]}` }
            : undefined
        }
      >
        {(fullyWearing || (room === 'locker' && allOwnedWorn)) && (
          <span className="absolute -right-2 -top-2 z-10 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-kelly px-2 py-0.5 text-xs font-bold text-on-kelly animate-stamp-in">
            <Check className="h-3 w-3" /> {status.complete ? 'Wearing pack' : `Wearing ${status.ownedItems.length}/${status.items.length}`}
          </span>
        )}
        {room === 'locker' && packShuffled && (
          <span className="absolute -right-2 -top-2 z-10 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-cobalt px-2 py-0.5 text-xs font-bold text-on-cobalt animate-stamp-in">
            <Shuffle className="h-3 w-3" /> Shuffled
          </span>
        )}
        {room === 'market' && status.savedCoins > 0 && (
          <span className="absolute -right-2 -top-2 z-10 inline-flex items-center gap-0.5 rounded-full border-2 border-ink bg-sun px-2 py-0.5 text-xs font-black text-on-sun shadow-print-sm">
            −{pack.discountPct}%
          </span>
        )}

        {/* Composite aesthetic showcase: Banner + Frame + Theme swatch + Board + Keyboard */}
        <div className="overflow-hidden rounded-md border-2 border-ink bg-paper-sunk shadow-print-sm">
          <div className="relative h-20 w-full">
            {bannerItem ? (
              <Banner
                banner={bannerItem.key}
                colors={customColors[bannerItem.id] ?? null}
                className="flex h-full w-full items-center justify-between gap-2 px-3"
              >
                <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
                  <ProfileFrame
                    name="WM"
                    frame={frameItem?.key ?? 'none'}
                    colors={frameItem ? customColors[frameItem.id] ?? null : null}
                    size={54}
                  />
                </span>
                {themeItem && (
                  <span
                    className="relative flex h-11 w-16 shrink-0 overflow-hidden rounded border-2 border-ink shadow-print-sm"
                    aria-hidden
                  >
                    <span className="flex flex-1 flex-col justify-between p-1" style={{ background: themePaper, color: themeInk }}>
                      <span className="font-display text-xs font-black leading-none">Aa</span>
                      <span className="h-1.5 w-5 rounded-sm" style={{ background: themeAccent }} />
                    </span>
                    {themeDark && (
                      <span className="flex w-[38%] flex-col justify-between p-1" style={{ background: themeDark, color: themePaper }}>
                        <span className="font-display text-[10px] font-black leading-none">Aa</span>
                        <span className="h-1.5 w-3 rounded-sm" style={{ background: themeAccent }} />
                      </span>
                    )}
                  </span>
                )}
              </Banner>
            ) : (
              <div
                className="flex h-full w-full items-center justify-between gap-2 px-3"
                style={{ background: themePaper, color: themeInk }}
              >
                <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
                  <ProfileFrame
                    name="WM"
                    frame={frameItem?.key ?? 'none'}
                    colors={frameItem ? customColors[frameItem.id] ?? null : null}
                    size={54}
                  />
                </span>
                <span className="h-3 w-12 rounded-sm border border-ink" style={{ background: themeAccent }} />
              </div>
            )}
          </div>

          {/* Board paper & mini tiles + keyboard strip */}
          <div
            className={cn(
              'flex h-9 items-center justify-between gap-2 border-t-2 border-ink bg-paper-raised px-2.5',
              packPaperClass
            )}
            aria-hidden
          >
            <span className="flex items-center gap-1">
              {tileSwatches ? (
                tileSwatches.map((bg, idx) => (
                  <span
                    key={idx}
                    className="inline-flex h-5 w-5 items-center justify-center border border-ink font-display text-[10px] font-black"
                    style={{
                      backgroundColor: bg,
                      color: contrastInkForHex(bg),
                      borderRadius: tileRadius,
                    }}
                  >
                    {'WMS'[idx]}
                  </span>
                ))
              ) : (
                <>
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] border border-ink bg-kelly font-display text-[10px] font-black text-on-kelly">
                    W
                  </span>
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-[3px] border border-ink bg-sun font-display text-[10px] font-black text-on-sun">
                    M
                  </span>
                </>
              )}
            </span>
            {keysItem && (
              <span className={cn('flex items-center gap-1', `keys-preview-${keysItem.key}`)}>
                {['Q', 'W', 'E'].map((ch, idx) => (
                  <span
                    key={ch}
                    className={cn(
                      'key-sample grid h-6 w-5 place-items-center text-[10px] font-extrabold',
                      idx === 2 && 'key-sample-wide'
                    )}
                  >
                    {ch}
                  </span>
                ))}
              </span>
            )}
          </div>
        </div>

        {/* Title, dates (outside the banner!), rich description & piece pills on a crisp readable panel */}
        <div
          className={cn(
            'mt-2.5 flex flex-1 flex-col',
            useStyledCardBoard && 'rounded-md border-[1.5px] border-ink/40 bg-paper/95 p-2.5 shadow-sm backdrop-blur-[2px]'
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-extrabold leading-tight text-ink">{pack.name}</p>
              {seasonalEvent && eventSeason && (
                <div className="mt-1 flex flex-wrap items-center gap-1 text-[0.68rem] font-bold">
                  <span className="inline-flex items-center gap-1 rounded-full border border-ink/25 bg-paper-sunk px-2 py-0.5 text-ink">
                    <Calendar className="h-2.5 w-2.5 shrink-0" style={{ color: seasonalEvent.accent[0] }} aria-hidden />
                    {eventSeason.windowLabel}
                  </span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5',
                      eventSeason.active
                        ? 'border-ink bg-kelly font-extrabold text-on-kelly'
                        : 'border-ink/20 bg-card text-ink-soft'
                    )}
                  >
                    <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden />
                    {eventSeason.active ? `Live · ${eventSeason.daysLeft}d left` : `In ${eventSeason.daysUntil}d`}
                  </span>
                </div>
              )}
              <p className="mt-1 line-clamp-3 text-xs leading-snug text-ink-soft">
                {seasonalEvent ? seasonalEvent.description : pack.tagline}
              </p>
            </div>
            <span className="numeral shrink-0 rounded-full border border-ink/25 bg-paper px-2 py-0.5 text-[11px] font-bold text-ink-soft">
              {status.ownedItems.length}/{status.items.length}
            </span>
          </div>

          {/* Piece pills */}
          <div className="mt-2 flex flex-wrap gap-1">
            {status.items.map((piece) => {
              const isOwned = status.ownedItems.some((o) => o.id === piece.id);
              return (
                <span
                  key={piece.id}
                  className={cn(
                    'inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-bold leading-none',
                    isOwned
                      ? 'border-ink/40 bg-kelly/15 text-ink'
                      : 'border-ink/20 bg-card text-ink-soft'
                  )}
                >
                  {isOwned && <Check className="h-2.5 w-2.5 text-kelly" />}
                  {SLOT_SHORT[piece.slot]}
                </span>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-auto grid gap-1.5 pt-3">
          <button
            type="button"
            disabled={tryDisabled}
            onPointerDown={(e) => {
              if (tryDisabled) return;
              e.preventDefault();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              holdTimer.current = window.setTimeout(startTry, 120);
            }}
            onPointerUp={stopTry}
            onPointerCancel={stopTry}
            onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault();
                startTry();
              }
            }}
            onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && stopTry()}
            onBlur={stopTry}
            aria-label={`Hold to try ${pack.name} pack`}
            className={cn(
              'relative h-9 w-full touch-none select-none overflow-hidden rounded-md border-2 border-ink px-3 text-xs font-bold shadow-[2px_2px_0_var(--shadow-ink)] transition-colors [-webkit-touch-callout:none] sm:text-sm',
              held ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-card'
            )}
          >
            <span className={cn('absolute inset-y-0 left-0 bg-pink/30', held ? 'w-full transition-[width] duration-500' : 'w-0')} aria-hidden />
            <span className="relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
              <Eye className="h-3.5 w-3.5 shrink-0" />
              {held ? 'Trying full pack' : 'Hold to try pack'}
            </span>
          </button>

          <div className={cn('grid gap-1.5', canGiftPack && onGiftPack ? 'grid-cols-[1fr_auto]' : 'grid-cols-1')}>
            {showWearPrimary ? (
              allOwnedWorn ? (
                <span
                  className={cn(
                    'grid h-10 place-items-center text-center text-xs font-semibold',
                    useStyledCardBoard
                      ? 'rounded-md border border-ink/35 bg-paper/95 px-2 text-ink'
                      : 'text-ink-soft'
                  )}
                >
                  {status.complete ? 'All pieces on now' : `Wearing all ${status.ownedItems.length} owned pieces`}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busy || !available}
                  onClick={() => void handleWearPack()}
                  className="btn-press h-10 bg-kelly text-sm text-on-kelly [--press:3px]"
                >
                  <Layers className="h-4 w-4 shrink-0" />
                  {busy
                    ? 'Applying…'
                    : packShuffled
                      ? 'Pin pack'
                      : status.complete
                        ? 'Wear pack'
                        : `Wear ${status.ownedItems.length} owned`}
                </button>
              )
            ) : showBuyPrimary ? (
              <button
                type="button"
                onClick={() => void handleBuyPack()}
                onBlur={() => setConfirm(false)}
                disabled={busy || !available || !affordable}
                className={cn(
                  'btn-press h-10 text-sm [--press:3px]',
                  confirm ? 'bg-sun text-on-sun' : 'bg-pink text-on-pink'
                )}
              >
                {busy ? (
                  'Unlocking…'
                ) : confirm ? (
                  `Spend ${status.bundlePrice}¢ & wear`
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <span>
                      {status.ownedItems.length > 0 ? 'Complete pack' : 'Buy pack'}, {status.bundlePrice}¢
                    </span>
                    {status.savedCoins > 0 && (
                      <span className="text-xs line-through opacity-75">{status.rawPrice}¢</span>
                    )}
                  </span>
                )}
              </button>
            ) : (
              <span
                className={cn(
                  'inline-flex h-10 items-center justify-center gap-1 text-center text-xs font-semibold',
                  useStyledCardBoard
                    ? 'rounded-md border border-ink/35 bg-paper/95 px-2.5 text-ink'
                    : 'text-ink-soft'
                )}
              >
                {eventSeason ? (
                  <>
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-pink" />
                    {eventSeason.active
                      ? `Earn in Live Event · ${eventSeason.daysLeft}d left`
                      : `Earn in Event · ${eventSeason.windowLabel}`}
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    {available ? lockedSummary(status.lockedMissing) : 'Make an account to unlock'}
                  </>
                )}
              </span>
            )}

            {canGiftPack && onGiftPack && (
              <button
                type="button"
                onClick={() => {
                  playSound('pop_tap');
                  onGiftPack(pack);
                }}
                aria-label={state?.isDev ? `Gift ${pack.name} for free` : `Gift ${pack.name} to a friend`}
                title={state?.isDev ? 'Gift to friend · Free' : 'Gift to friend'}
                className={cn(
                  'btn-press h-10 shrink-0 px-2.5 text-xs [--press:3px]',
                  state?.isDev ? 'bg-sun text-on-sun' : 'bg-paper text-pink hover:bg-pink/10'
                )}
              >
                <Gift className="h-4 w-4 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}
