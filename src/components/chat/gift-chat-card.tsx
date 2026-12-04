'use client';

import { useState } from 'react';
import { Check, Gift, Heart, Layers, Loader2, Sparkles } from 'lucide-react';

import { Banner } from '@/components/cosmetics/looks';
import { useFx } from '@/components/fx/fx-provider';
import { ProfileFrame } from '@/components/profile-frame';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { CATALOG_BY_ID, DEFAULT_EQUIPPED, isLocalSlot, LOCAL_SLOTS, type Slot } from '@/lib/rewards/catalog';
import { PACK_BY_ID } from '@/lib/rewards/packs';
import { socialPost, SocialClientError } from '@/lib/social-client';
import type { ChatGiftPayload } from '@/types/chat';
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

const CONFETTI_DOTS = [
  { left: '12%', top: '18%', bg: 'bg-pink', delay: '0ms' },
  { left: '26%', top: '8%', bg: 'bg-sun', delay: '60ms' },
  { left: '44%', top: '14%', bg: 'bg-kelly', delay: '120ms' },
  { left: '62%', top: '10%', bg: 'bg-cobalt', delay: '40ms' },
  { left: '78%', top: '16%', bg: 'bg-pink', delay: '90ms' },
  { left: '88%', top: '28%', bg: 'bg-sun', delay: '150ms' },
];

/**
 * Interactive Style Pack gift parcel inside a friend chat.
 *  - Arrives wrapped with a satin ribbon, wax-seal bow, and cute gift note.
 *  - Only the recipient can unwrap & claim it — strictly once.
 *  - Once opened, flips permanently into the unwrapped pack showcase with a
 *    one-tap "Wear pack" action for the recipient.
 */
export function GiftChatCard({
  gift,
  mine,
  onOpen,
}: {
  gift: ChatGiftPayload;
  mine: boolean;
  onOpen: (href: string) => void;
}) {
  const { state, equipped, refresh, equipPack } = useRewards();
  const fx = useFx();
  const { playSound, playCue, triggerHaptic } = useSound();
  const { toast } = useToast();

  const [opening, setOpening] = useState(false);
  const [locallyClaimed, setLocallyClaimed] = useState(false);
  const [justOpened, setJustOpened] = useState(false);
  const [equipping, setEquipping] = useState(false);

  const isClaimed = Boolean(gift.claimedAt) || locallyClaimed;
  const pack = PACK_BY_ID.get(gift.packId) ?? null;
  const packItems = (pack?.items ?? [])
    .map((id) => CATALOG_BY_ID.get(id))
    .filter((i): i is NonNullable<typeof i> => Boolean(i));

  const themeItem = packItems.find((i) => i.slot === 'theme');
  const bannerItem = packItems.find((i) => i.slot === 'banner');
  const frameItem = packItems.find((i) => i.slot === 'frame');

  const swatchPaper = themeItem?.swatch[0] ?? '#F8EFE0';
  const swatchInk = themeItem?.swatch[1] ?? '#1B2140';
  const swatchAccent = themeItem?.swatch[2] ?? '#FF3E8A';
  const swatchDark = themeItem?.swatch[3];

  const localPackItems = packItems.filter((item) => isLocalSlot(item.slot));
  const isWearingPack =
    !mine &&
    isClaimed &&
    localPackItems.length > 0 &&
    Boolean(equipped) &&
    LOCAL_SLOTS.every((slot) => {
      const piece = localPackItems.find((i) => i.slot === slot);
      return equipped?.[slot] === (piece ? piece.key : DEFAULT_EQUIPPED[slot]);
    });

  const handleUnwrap = async () => {
    if (mine || isClaimed || opening) return;
    setOpening(true);
    triggerHaptic('medium');
    playSound('pop_tap');
    try {
      const res = await socialPost<{
        alreadyClaimed: boolean;
        packName: string;
        addedItems: string[];
      }>('/api/rewards/gift-pack/claim', { giftId: gift.giftId });

      setLocallyClaimed(true);
      setJustOpened(true);
      triggerHaptic('heavy');
      await refresh();

      if (!res.alreadyClaimed) {
        void fx.fire({
          kind: 'packUnlock',
          packId: gift.packId,
          packName: res.packName,
          tagline: pack?.tagline,
          fromName: gift.senderName,
          note: gift.note,
          itemCount: res.addedItems.length || gift.itemCount,
        });
      } else {
        playCue({ kind: 'unlock' });
        playSound('success_green');
      }

      toast({
        title: res.alreadyClaimed ? 'Already opened' : `${res.packName} unwrapped!`,
        description: res.alreadyClaimed
          ? 'This gift was already added to your Locker.'
          : `${res.addedItems.length || gift.itemCount} style pieces added to your Locker.`,
      });
    } catch (e) {
      playSound('cancel');
      toast({
        variant: 'destructive',
        title: e instanceof SocialClientError ? e.message : 'Couldn’t open gift',
      });
    } finally {
      setOpening(false);
    }
  };

  const handleWear = async () => {
    if (mine || !pack || equipping) return;
    setEquipping(true);
    try {
      await equipPack(pack.id);
      playSound('success_green');
      toast({
        title: `${pack.name} equipped!`,
        description: 'Your new gifted look is live.',
      });
    } catch (e) {
      toast({
        variant: 'destructive',
        title: e instanceof SocialClientError ? e.message : 'Couldn’t equip pack',
      });
    } finally {
      setEquipping(false);
    }
  };

  if (!isClaimed) {
    return (
      <div className="my-1.5 w-[17.5rem] max-w-full overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm">
        {/* Wrapped gift lid with diagonal paper pattern, satin cross-ribbon & bow medallion */}
        <div
          className="relative h-24 w-full overflow-hidden border-b-2 border-ink"
          style={{
            backgroundColor: swatchPaper,
            backgroundImage: `repeating-linear-gradient(135deg, ${swatchAccent}24 0px, ${swatchAccent}24 10px, transparent 10px, transparent 22px)`,
          }}
        >
          {/* Horizontal satin ribbon */}
          <span
            aria-hidden
            className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 border-y-2 border-ink bg-pink shadow-sm"
          />
          {/* Vertical satin ribbon */}
          <span
            aria-hidden
            className="absolute inset-y-0 left-1/2 w-5 -translate-x-1/2 border-x-2 border-ink bg-pink"
          />

          {/* Center wax-seal bow medallion */}
          <div className="absolute inset-0 grid place-items-center">
            <span
              className={cn(
                'grid h-12 w-12 place-items-center rounded-full border-2 border-ink bg-sun text-on-sun shadow-print-sm transition-transform duration-300',
                opening ? 'scale-125 rotate-12' : 'group-hover:scale-105'
              )}
            >
              {opening ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Gift className="h-5 w-5" />
              )}
            </span>
          </div>

          {/* Corner stamp */}
          <span className="absolute left-2.5 top-2 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-paper/95 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-ink shadow-print-sm">
            <Sparkles className="h-2.5 w-2.5 text-pink" />
            {mine ? 'Sent Gift' : 'For You'}
          </span>

          {gift.isDevGift && (
            <span className="absolute right-2.5 top-2 inline-flex items-center rounded-full border-2 border-ink bg-kelly px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-on-kelly shadow-print-sm">
              Dev
            </span>
          )}
        </div>

        {/* Gift card body */}
        <div className="p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wider text-pink">
                Style Pack Parcel
              </p>
              <p className="truncate font-display text-lg font-black leading-tight text-ink">
                {gift.packName}
              </p>
            </div>
            <span className="numeral shrink-0 rounded-full border border-ink/30 bg-paper px-2 py-0.5 text-[11px] font-bold text-ink-soft">
              {gift.itemCount} {gift.itemCount === 1 ? 'piece' : 'pieces'}
            </span>
          </div>

          {/* Cute letterpress gift tag note */}
          {gift.note && (
            <div className="mt-2.5 rounded-lg border-2 border-dashed border-ink/30 bg-paper-sunk/80 px-2.5 py-2">
              <p className="flex items-start gap-1.5 text-xs italic leading-snug text-ink">
                <Heart className="mt-0.5 h-3 w-3 shrink-0 fill-pink text-pink" />
                <span className="min-w-0 break-words">“{gift.note}”</span>
              </p>
            </div>
          )}

          {/* Recipient unwrap CTA or Sender waiting badge */}
          {mine ? (
            <div className="mt-3 flex items-center justify-center gap-1.5 rounded-md border-2 border-dashed border-ink/25 bg-paper px-2.5 py-2 text-xs font-semibold text-ink-soft">
              <span className="h-2 w-2 animate-pulse rounded-full bg-pink" />
              Wrapped · Waiting to be opened
            </div>
          ) : (
            <button
              type="button"
              disabled={opening}
              onClick={() => void handleUnwrap()}
              className="btn-press mt-3 h-10 w-full bg-pink text-sm text-on-pink [--press:3px] disabled:opacity-60"
            >
              {opening ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Unwrapping…
                </>
              ) : (
                <>
                  <Gift className="h-4 w-4" /> Unwrap &amp; Claim
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  }

  // Opened / Claimed state (permanent, can never be unwrapped again)
  return (
    <div
      className={cn(
        'relative my-1.5 w-[17.5rem] max-w-full overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm',
        justOpened && 'animate-stamp-in'
      )}
    >
      {/* Celebratory mini confetti dots on fresh unwrap */}
      {justOpened && (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-20 h-16 overflow-hidden">
          {CONFETTI_DOTS.map((dot, idx) => (
            <span
              key={idx}
              className={cn('absolute h-2 w-2 animate-ping rounded-full', dot.bg)}
              style={{ left: dot.left, top: dot.top, animationDelay: dot.delay, animationIterationCount: 2 }}
            />
          ))}
        </span>
      )}

      {/* Unwrapped pack showcase */}
      <div className="relative h-20 w-full overflow-hidden border-b-2 border-ink bg-paper-sunk">
        {bannerItem ? (
          <Banner
            banner={bannerItem.key}
            colors={null}
            className="flex h-full w-full items-center justify-between gap-2 px-3"
          >
            <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
              <ProfileFrame
                name="WM"
                frame={frameItem?.key ?? 'none'}
                size={46}
              />
            </span>
            {themeItem && (
              <span
                className="relative flex h-10 w-14 shrink-0 overflow-hidden rounded border-2 border-ink shadow-print-sm"
                aria-hidden
              >
                <span
                  className="flex flex-1 flex-col justify-between p-1"
                  style={{ background: swatchPaper, color: swatchInk }}
                >
                  <span className="font-display text-[11px] font-black leading-none">Aa</span>
                  <span className="h-1.5 w-4 rounded-sm" style={{ background: swatchAccent }} />
                </span>
                {swatchDark && (
                  <span
                    className="flex w-[38%] flex-col justify-between p-1"
                    style={{ background: swatchDark, color: swatchPaper }}
                  >
                    <span className="font-display text-[9px] font-black leading-none">Aa</span>
                    <span className="h-1.5 w-2.5 rounded-sm" style={{ background: swatchAccent }} />
                  </span>
                )}
              </span>
            )}
          </Banner>
        ) : (
          <div
            className="flex h-full w-full items-center justify-between gap-2 px-3"
            style={{ background: swatchPaper, color: swatchInk }}
          >
            <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
              <ProfileFrame name="WM" frame={frameItem?.key ?? 'none'} size={46} />
            </span>
            <span className="h-3 w-12 rounded-sm border border-ink" style={{ background: swatchAccent }} />
          </div>
        )}

        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-kelly px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-on-kelly shadow-print-sm">
          <Check className="h-2.5 w-2.5" /> Opened
        </span>
      </div>

      <div className="p-3">
        <p className="font-display text-lg font-black leading-tight text-ink">{gift.packName}</p>
        {pack && (
          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-soft">{pack.tagline}</p>
        )}

        {packItems.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {packItems.map((piece) => (
              <span
                key={piece.id}
                className="inline-flex items-center gap-0.5 rounded-full border border-ink/35 bg-kelly/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-ink"
              >
                <Check className="h-2.5 w-2.5 text-kelly" />
                {SLOT_SHORT[piece.slot]}
              </span>
            ))}
          </div>
        )}

        {gift.note && (
          <p className="mt-2 flex items-start gap-1.5 border-t border-dashed border-ink/20 pt-2 text-xs italic text-ink-soft">
            <Heart className="mt-0.5 h-3 w-3 shrink-0 fill-pink/70 text-pink" />
            <span className="min-w-0 break-words">“{gift.note}”</span>
          </p>
        )}

        {mine ? (
          <p className="mt-2.5 flex items-center justify-center gap-1 rounded-md bg-kelly/15 py-1.5 text-xs font-bold text-ink">
            <Check className="h-3.5 w-3.5 text-kelly" /> Unwrapped &amp; claimed
          </p>
        ) : (
          <div className="mt-2.5 grid grid-cols-[1fr_auto] gap-1.5">
            {isWearingPack ? (
              <span className="inline-flex h-9 items-center justify-center gap-1 rounded-md border-2 border-ink/25 bg-kelly/15 px-2.5 text-xs font-bold text-ink">
                <Check className="h-3.5 w-3.5 text-kelly" /> Wearing pack
              </span>
            ) : (
              <button
                type="button"
                disabled={equipping || !state}
                onClick={() => void handleWear()}
                className="btn-press h-9 bg-kelly px-3 text-xs text-on-kelly [--press:2px] disabled:opacity-50"
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                {equipping ? 'Applying…' : 'Wear pack'}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpen('/styles')}
              className="btn-press h-9 bg-paper px-3 text-xs text-ink [--press:2px]"
            >
              Locker
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
