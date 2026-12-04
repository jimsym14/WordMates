'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, Coins, Eye, Lock, Palette, Shirt, Store } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { ProfileFrame } from '@/components/profile-frame';
import { ItemPreview, requirement } from '@/components/market/item-preview';
import { InkStudio } from '@/components/market/ink-studio';
import { useToast } from '@/hooks/use-toast';
import { CATALOG, CATALOG_BY_ID, DEFAULT_EQUIPPED, levelProgress, type CatalogItem, type Slot } from '@/lib/rewards/catalog';
import { isCustomizableItem, type PatternColors } from '@/lib/rewards/palettes';
import { ACHIEVEMENTS, EMPTY_COUNTS } from '@/lib/rewards/achievements';
import { KeyboardMirror } from '@/components/cosmetics/keyboard-mirror';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { SocialClientError } from '@/lib/social-client';
import { PageBar } from '@/components/page-bar';
import { SectionSwitch } from '@/components/section-switch';
import { cn } from '@/lib/utils';

/**
 * Styles: two rooms under one roof.
 *  - Locker: what you own, ready to wear and recolour, plus the trophies you've earned
 *  - Market: what you don't have yet, for coins or for playing
 * Frames and banners are owned for their patterns and can be painted in any
 * two-ink combination in the Ink Studio, synced across all users.
 */

type Room = 'locker' | 'market';
type Shelf = Slot | 'achievements';
const SLOTS: { id: Slot; label: string }[] = [
  { id: 'theme', label: 'Themes' },
  { id: 'frame', label: 'Frames' },
  { id: 'banner', label: 'Banners' },
  { id: 'ink', label: 'Name colour' },
  { id: 'title', label: 'Titles' },
  { id: 'tiles', label: 'Tiles' },
  { id: 'keys', label: 'Keyboard' },
  { id: 'paper', label: 'Board' },
];
const ROOMS = [
  { href: 'locker', label: 'Locker', Icon: Shirt },
  { href: 'market', label: 'Market', Icon: Store },
];
/** Items with no price, level, rating or achievement bar are everyone's from the start. */
const isFree = (i: { price?: number; level?: number; elo?: number; achievement?: string }) => !i.price && !i.level && !i.elo && !i.achievement;

type Filter = 'all' | 'buy' | 'locked';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Everything' },
  { id: 'buy', label: 'For coins' },
  { id: 'locked', label: 'Unlock by playing' },
];

export default function StylesPage() {
  return (
    <Suspense fallback={null}>
      <Styles />
    </Suspense>
  );
}

function Styles() {
  const router = useRouter();
  const params = useSearchParams();
  const room: Room = params?.get('tab') === 'market' ? 'market' : 'locker';
  const { profile } = useFirebase();
  const { state, equipped, customColors, available, preview, customize } = useRewards();
  const { playSound } = useSound();
  const [slot, setSlot] = useState<Shelf>('theme');
  const [filter, setFilter] = useState<Filter>('all');
  const [trying, setTrying] = useState<CatalogItem | null>(null);
  // Tapped Market/Locker pattern pinned into the Mirror & Ink Studio so players can test colours freely.
  const [pinned, setPinned] = useState<CatalogItem | null>(null);
  // Live unsaved colour draft per item id (undefined = use saved colours; null = theme default).
  const [drafts, setDrafts] = useState<Record<string, PatternColors | null | undefined>>({});

  const mirrorRef = useRef<HTMLElement>(null);
  // Never leave a tried-on item applied after leaving the page.
  useEffect(() => () => preview(null), [preview]);

  const goRoom = useCallback(
    (r: string, shelf?: Shelf) => {
      setPinned(null);
      if (shelf) setSlot(shelf);
      else if (r === 'market') setSlot((s) => (s === 'achievements' ? 'theme' : s));
      router.replace(r === 'market' ? '/styles?tab=market' : '/styles', { scroll: false });
    },
    [router]
  );

  const isOwned = useCallback((i: CatalogItem) => isFree(i) || Boolean(state?.owned.includes(i.id)), [state]);
  const visible = useMemo(() => CATALOG.filter((i) => !i.secret || state?.owned.includes(i.id)), [state]);
  const inRoom = useCallback((i: CatalogItem) => (room === 'locker' ? isOwned(i) : !isOwned(i)), [room, isOwned]);
  const counts = useMemo(() => {
    const c: Partial<Record<Slot, number>> = {};
    for (const i of visible) if (inRoom(i)) c[i.slot] = (c[i.slot] ?? 0) + 1;
    return c;
  }, [visible, inRoom]);

  const items = useMemo(
    () =>
      visible
        .filter((i) => i.slot === slot && inRoom(i))
        .filter((i) => room === 'locker' || filter === 'all' || (filter === 'buy' ? Boolean(i.price) : !i.price)),
    [visible, slot, inRoom, room, filter]
  );

  const activePinned = pinned && pinned.slot === slot ? pinned : null;
  const activeOverride = trying ?? activePinned;
  const wearing = (s: Slot) => (activeOverride?.slot === s ? activeOverride.key : equipped?.[s] ?? DEFAULT_EQUIPPED[s]);
  const frameKey = wearing('frame');
  const bannerKey = wearing('banner');

  const colorsFor = (s: 'frame' | 'banner', key: string): PatternColors | null => {
    const id = `${s}:${key}`;
    if (drafts[id] !== undefined) return drafts[id] ?? null;
    return customColors[id] ?? null;
  };

  const lp = state ? levelProgress(state.xp) : null;
  const earned = state?.achievements.length ?? 0;
  const shelves: { id: Shelf; label: string; n?: number }[] = [
    ...SLOTS.map((s) => ({ ...s, n: counts[s.id] ?? 0 })),
    ...(room === 'locker' ? [{ id: 'achievements' as Shelf, label: 'Trophies', n: earned }] : []),
  ];
  const shelfLabel = shelves.find((s) => s.id === slot)?.label.toLowerCase() ?? 'items';

  // Ink Studio is active whenever you're browsing Frames or Banners.
  const studioSlot: 'frame' | 'banner' | null = slot === 'frame' || slot === 'banner' ? slot : null;
  const studioKey = studioSlot === 'frame' ? frameKey : studioSlot === 'banner' ? bannerKey : null;
  const studioItem = studioSlot && studioKey ? CATALOG_BY_ID.get(`${studioSlot}:${studioKey}`) ?? null : null;
  const studioOwned = studioItem ? isOwned(studioItem) : false;

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-5xl px-4 pb-safe sm:px-6">
      <PageBar title="Styles" />
      <div className="rule-thick" />
      <h1 className="masthead py-2 text-center text-[clamp(2.6rem,11vw,4.6rem)]">Styles</h1>
      <div className="rule-double" />
      <SectionSwitch className="mt-3" pages={ROOMS} value={room} onChange={(r) => goRoom(r)} />

      {/* Mirror: you, wearing what's equipped or being tried */}
      <section ref={mirrorRef} className="sticky top-[calc(max(env(safe-area-inset-top),0.6rem)+2.65rem)] z-20 -mx-4 mt-4 overflow-hidden border-b-2 border-ink bg-paper/95 backdrop-blur-sm sm:static sm:mx-0 sm:rounded-md sm:border-2 sm:shadow-print-sm">
        <Banner
          banner={bannerKey}
          colors={colorsFor('banner', bannerKey)}
          className="flex items-center gap-3 p-3 sm:gap-4 sm:p-4"
        >
          <span className="relative shrink-0 rounded-full bg-paper/90 p-0.5">
            <ProfileFrame
              name={profile?.username}
              src={profile?.photoURL}
              frame={frameKey}
              colors={colorsFor('frame', frameKey)}
              size={72}
            />
          </span>
          <div className="relative min-w-0 flex-1 rounded-md border-2 border-ink bg-paper/95 px-3 py-1.5 shadow-print-sm sm:max-w-md">
            <p className="truncate font-display text-xl font-extrabold leading-tight">
              <NameInk ink={wearing('ink')}>{profile?.username ?? 'You'}</NameInk>
            </p>
            <TitleLine title={wearing('title')} />
            {lp && (
              <div className="mt-1 flex items-center gap-2 text-sm">
                <span className="shrink-0 font-semibold">Level {lp.level}</span>
                <span className="relative h-2 flex-1 overflow-hidden rounded-full border border-ink bg-card" aria-hidden>
                  <span className="absolute inset-y-0 left-0 bg-pink" style={{ width: `${lp.pct * 100}%` }} />
                </span>
              </div>
            )}
          </div>
          <div className="relative ml-auto flex shrink-0 items-center gap-1.5 rounded-md border-2 border-ink bg-sun px-3 py-1.5 text-on-sun shadow-print-sm">
            <Coins className="h-4 w-4" />
            <span className="numeral text-lg font-black">{state?.coins ?? 0}</span>
            <span className="sr-only">coins</span>
          </div>
        </Banner>

        {studioSlot && studioKey ? (
          <InkStudio
            slot={studioSlot}
            itemKey={studioKey}
            savedColors={customColors[`${studioSlot}:${studioKey}`] ?? null}
            draftColors={drafts[`${studioSlot}:${studioKey}`]}
            onDraftChange={(next) => setDrafts((d) => ({ ...d, [`${studioSlot}:${studioKey}`]: next }))}
            onCommit={customize}
            canSave={available}
            owned={studioOwned}
          />
        ) : (
          <div className="board-paper flex flex-col items-center gap-3 border-t-2 border-ink px-3 py-3 sm:flex-row sm:justify-between sm:gap-6 sm:px-4" aria-hidden>
            <span className="flex gap-1.5">
              {['W', 'O', 'R', 'D', 'S'].map((ch, i) => (
                <span key={i} className="tile w-9 text-lg sm:w-12 sm:text-2xl" data-state={(['correct', 'present', 'absent', 'correct', 'present'] as const)[i]}>
                  {ch}
                </span>
              ))}
            </span>
            <KeyboardMirror className="w-full max-w-md" />
          </div>
        )}
      </section>

      {!available && <p className="mt-4 rounded-md border-2 border-dashed border-ink/40 p-3 text-sm text-ink-soft">Make an account to keep what you unlock. You can still try everything.</p>}

      {/* Shelves, each with how many sit on it in this room */}
      <div role="tablist" aria-label="Shelf" className="-mx-4 mt-6 flex touch-pan-x gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain border-b-2 border-ink px-4 scrollbar-none sm:mx-0 sm:px-0">
        {shelves.map((s) => (
          <button
            key={s.id}
            role="tab"
            type="button"
            aria-selected={slot === s.id}
            onClick={() => {
              playSound('click_pallo');
              setPinned(null);
              setSlot(s.id);
            }}
            className={cn('relative flex h-11 shrink-0 items-center gap-1.5 px-2.5 font-display text-base font-bold sm:px-3 sm:text-lg', slot === s.id ? 'text-ink' : 'text-ink-soft hover:text-ink')}
          >
            {s.label}
            <span className={cn('numeral rounded-full px-1.5 text-[11px] leading-5', slot === s.id ? (room === 'locker' ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink') : 'bg-ink/[0.07]')}>{s.n}</span>
            <span className={cn('absolute inset-x-2 bottom-0 h-[4px] origin-left rounded-full transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.5,.5,1)]', room === 'locker' ? 'bg-kelly' : 'bg-pink', slot === s.id ? 'scale-x-100' : 'scale-x-0')} />
          </button>
        ))}
      </div>

      {studioSlot && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-ink-soft">
          <Palette className="h-3.5 w-3.5 shrink-0 text-pink" />
          {room === 'market'
            ? `Buying a ${studioSlot} unlocks its pattern — tap any card to test custom ink colours in the studio above.`
            : `Every ${studioSlot} pattern can be painted in its own two inks above — saved automatically for all players to see.`}
        </p>
      )}

      {room === 'market' && (
        <div className="-mx-4 mt-3 flex touch-pan-x flex-nowrap gap-1.5 overflow-x-auto overflow-y-hidden px-4 scrollbar-none sm:mx-0 sm:px-0" role="radiogroup" aria-label="Show">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn('h-8 shrink-0 whitespace-nowrap rounded-full border-2 px-3 text-sm font-semibold', filter === f.id ? 'border-ink bg-ink text-paper' : 'border-ink/30 hover:border-ink')}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {slot === 'achievements' ? (
        <Achievements />
      ) : items.length === 0 ? (
        <div className="mx-auto mt-10 max-w-xs pb-12 text-center">
          {room === 'locker' ? (
            <>
              <p className="font-display text-xl font-bold">No {shelfLabel} yet</p>
              <button type="button" onClick={() => goRoom('market', slot)} className="btn-press mt-3 h-10 bg-pink px-4 text-sm text-on-pink [--press:3px]">
                <Store className="mr-1.5 inline h-4 w-4" /> Shop {shelfLabel}
              </button>
            </>
          ) : (
            <>
              <p className="font-display text-xl font-bold">{filter === 'all' ? `You own every one of the ${shelfLabel}` : 'None of these here'}</p>
              {filter === 'all' && (
                <button type="button" onClick={() => goRoom('locker', slot)} className="btn-press mt-3 h-10 bg-kelly px-4 text-sm text-on-kelly [--press:3px]">
                  <Shirt className="mr-1.5 inline h-4 w-4" /> Open the locker
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <ul key={`${room}-${slot}-${filter}`} className="mt-4 grid grid-cols-2 gap-3 pb-12 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item, i) => (
            <MarketCard
              key={item.id}
              item={item}
              index={i}
              cardColors={
                drafts[item.id] !== undefined
                  ? drafts[item.id] ?? null
                  : isOwned(item)
                    ? customColors[item.id] ?? null
                    : null
              }
              pinned={activePinned?.id === item.id}
              onPin={() => {
                playSound('pop_tap');
                setPinned((cur) => {
                  const next = cur?.id === item.id ? null : item;
                  if (next && mirrorRef.current) {
                    const rect = mirrorRef.current.getBoundingClientRect();
                    if (rect.top < 0) mirrorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  }
                  return next;
                });
              }}
              onClearPin={() => setPinned((cur) => (cur?.id === item.id ? null : cur))}
              onTry={setTrying}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Everything you can earn, earned first, with how close you are. Titles they unlock are named. */
function Achievements() {
  const { state } = useRewards();
  const counts = state?.counts ?? EMPTY_COUNTS;
  const list = [...ACHIEVEMENTS].sort((a, b) => Number(state?.achievements.includes(b.id) ?? false) - Number(state?.achievements.includes(a.id) ?? false));
  return (
    <ul className="mt-4 grid gap-2.5 pb-12 sm:grid-cols-2">
      {list.map((a, i) => {
        const done = state?.achievements.includes(a.id) ?? false;
        const pct = done ? 1 : a.progress(counts);
        const title = a.title ? CATALOG_BY_ID.get(`title:${a.title}`)?.name : null;
        return (
          <li
            key={a.id}
            className={cn('animate-press-in flex items-start gap-3 rounded-md border-2 border-ink p-3', done ? 'bg-card shadow-print-sm' : 'bg-paper')}
            style={{ '--d': `${Math.min(i, 12) * 35}ms` } as CSSProperties}
          >
            <span
              className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-ink text-lg', done ? 'bg-cobalt text-on-cobalt' : 'bg-paper-sunk text-ink-soft')}
              aria-hidden
            >
              ★
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-lg font-bold leading-tight">{a.name}</span>
              <span className="block text-sm text-ink-soft">{a.body}</span>
              {title && <span className="mt-0.5 block text-xs font-semibold">Unlocks the title “{title}”</span>}
              {!done && (
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full border border-ink/40 bg-card" aria-label={`${Math.round(pct * 100)} percent`}>
                  <span className="block h-full bg-cobalt" style={{ width: `${pct * 100}%` }} />
                </span>
              )}
            </span>
            {done && <Check className="mt-1 h-5 w-5 shrink-0 text-kelly-text" aria-label="Earned" />}
          </li>
        );
      })}
    </ul>
  );
}

function MarketCard({
  item,
  index,
  cardColors,
  pinned,
  onPin,
  onClearPin,
  onTry,
}: {
  item: CatalogItem;
  index: number;
  cardColors: PatternColors | null;
  pinned: boolean;
  onPin: () => void;
  onClearPin: () => void;
  onTry: (i: CatalogItem | null) => void;
}) {
  const { state, equipped, available, equip, buy, preview, customize } = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [held, setHeld] = useState(false);
  const owned = isFree(item) || Boolean(state?.owned.includes(item.id));
  // Before an account (or the server) says otherwise, the defaults are what's on.
  const worn = (equipped ?? DEFAULT_EQUIPPED)[item.slot] === item.key;
  const affordable = (state?.coins ?? 0) >= (item.price ?? Infinity);
  const customizable = isCustomizableItem(item.slot, item.key);
  const holdTimer = useRef<number | null>(null);

  const startTry = useCallback(() => {
    setHeld(true);
    triggerHaptic('light');
    preview(item.id);
    onTry(item);
  }, [item, preview, onTry, triggerHaptic]);
  const stopTry = useCallback(() => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    setHeld((h) => {
      if (h) {
        preview(null);
        onTry(null);
      }
      return false;
    });
  }, [preview, onTry]);

  const act = async () => {
    if (!available || busy) return;
    if (!owned && item.price && !confirm) {
      setConfirm(true);
      playSound('click_pallo');
      return;
    }
    setBusy(true);
    try {
      if (!owned) await buy(item.id);
      await equip(item.id);
      // If the user already tested custom colours on this pattern before buying it, keep them!
      if (!owned && cardColors) {
        await customize(item.id, cardColors).catch(() => {});
      }
      onClearPin();
      playSound('success_green');
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof SocialClientError ? e.message : 'Couldn’t update' });
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  const action = worn
    ? null
    : owned
      ? 'Wear'
      : item.price
        ? confirm
          ? `Spend ${item.price}¢`
          : `Buy, ${item.price}¢`
        : null;

  return (
    <li className="animate-press-in" style={{ '--d': `${Math.min(index, 12) * 40}ms` } as CSSProperties}>
      <div
        className={cn(
          'relative flex h-full min-h-[16rem] flex-col rounded-md border-2 border-ink bg-card p-3 transition-[transform,box-shadow] duration-150',
          worn ? 'shadow-[4px_4px_0_hsl(var(--kelly))]' : pinned ? 'shadow-[4px_4px_0_hsl(var(--cobalt))]' : 'shadow-print-sm',
          held && 'scale-[1.03] shadow-[6px_6px_0_hsl(var(--pink))]'
        )}
      >
        {worn && (
          <span className="absolute -right-2 -top-2 z-10 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-kelly px-2 py-0.5 text-xs font-bold text-on-kelly animate-stamp-in">
            <Check className="h-3 w-3" /> Wearing
          </span>
        )}
        {!worn && pinned && (
          <span className="absolute -right-2 -top-2 z-10 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-cobalt px-2 py-0.5 text-xs font-bold text-on-cobalt animate-stamp-in">
            <Palette className="h-3 w-3" /> Painting
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            if (customizable) onPin();
          }}
          disabled={!customizable}
          aria-label={customizable ? `Preview and paint ${item.name}` : undefined}
          className={cn(
            'grid h-24 w-full place-items-center rounded border border-ink/15 bg-paper-sunk/60 px-2 transition-colors',
            customizable && 'cursor-pointer hover:border-ink/50 hover:bg-paper-sunk'
          )}
        >
          <ItemPreview item={item} size={74} colors={cardColors} />
        </button>
        <div className="mt-2.5 flex items-start justify-between gap-1">
          <p className="font-display text-lg font-bold leading-tight">{item.name}</p>
          {customizable && cardColors && (
            <span
              className="ink-swatch mt-1 h-4 w-4 shrink-0 rounded-full border-[1.5px] border-ink"
              style={{ background: `linear-gradient(135deg, ${cardColors.primary} 50%, ${cardColors.secondary} 50%)` }}
              title="Custom inks saved"
              aria-label="Custom inks saved"
            />
          )}
        </div>
        <p className="text-xs text-ink-soft">
          {owned ? (
            customizable ? 'Yours · customisable' : 'Yours'
          ) : item.price ? (
            affordable ? `${item.price} coins · pattern` : `${item.price} coins, you have ${state?.coins ?? 0}`
          ) : (
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3 w-3" /> {requirement(item)}
            </span>
          )}
        </p>

        <div className="mt-auto grid gap-1.5 pt-3">
          {/* For customisable patterns (frames/banners), let players tap to try & paint inks right in the studio. */}
          {!worn && customizable ? (
            <button
              type="button"
              onClick={onPin}
              className={cn(
                'relative h-10 rounded-md border-2 border-ink text-sm font-bold transition-colors',
                pinned ? 'bg-cobalt text-on-cobalt' : 'bg-paper hover:bg-ink/[0.05]'
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <Palette className="h-4 w-4" /> {pinned ? 'Painting above' : 'Try & paint'}
              </span>
            </button>
          ) : !worn ? (
            <button
              type="button"
              onPointerDown={(e) => {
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
              aria-label={`Hold to try ${item.name}`}
              className={cn(
                'relative h-10 touch-none select-none overflow-hidden rounded-md border-2 border-ink text-sm font-bold transition-colors [-webkit-touch-callout:none]',
                held ? 'bg-ink text-paper' : 'bg-paper hover:bg-ink/[0.05]'
              )}
            >
              <span className={cn('absolute inset-y-0 left-0 bg-pink/30', held ? 'w-full transition-[width] duration-500' : 'w-0')} aria-hidden />
              <span className="relative inline-flex items-center gap-1.5">
                <Eye className="h-4 w-4" /> {held ? 'Trying' : 'Hold to try'}
              </span>
            </button>
          ) : null}
          {action ? (
            <button
              type="button"
              onClick={() => void act()}
              onBlur={() => setConfirm(false)}
              disabled={busy || !available || (!owned && !affordable)}
              className={cn('btn-press h-10 text-sm [--press:3px]', confirm ? 'bg-sun text-on-sun' : owned ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink')}
            >
              {busy ? 'One moment…' : action}
            </button>
          ) : (
            <span className="grid h-10 place-items-center text-center text-xs leading-tight text-ink-soft">
              {worn ? (customizable ? 'On now · paint above' : 'On now') : available ? 'Keep playing to unlock' : 'Make an account to unlock'}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}
