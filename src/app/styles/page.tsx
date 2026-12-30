'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Check, Coins, Eye, Layers, Lock, Moon, Palette, Shirt, Shuffle, Store, Sun } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { ProfileFrame } from '@/components/profile-frame';
import { ItemPreview, requirement } from '@/components/market/item-preview';
import { InkStudioDialog } from '@/components/market/ink-studio';
import { GiftPackDialog } from '@/components/market/gift-pack-dialog';
import { PackCard } from '@/components/market/pack-card';
import { SeasonalEventsPanel } from '@/components/market/seasonal-events-panel';
import { RandomStylesControl } from '@/components/cosmetics/random-styles-control';
import { useToast } from '@/hooks/use-toast';
import { CATALOG, CATALOG_BY_ID, DEFAULT_EQUIPPED, isLocalSlot, levelProgress, type CatalogItem, type Slot } from '@/lib/rewards/catalog';
import { getActiveSeasonalEvents, SEASONAL_EVENTS } from '@/lib/rewards/events';
import { evaluatePack, PACKS, type StylePack } from '@/lib/rewards/packs';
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
 * two-ink combination in the dedicated Ink Studio modal, synced across all users.
 */

type Room = 'locker' | 'market';
type Shelf = 'packs' | 'events' | Slot | 'achievements';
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
/** Items with no price, level, rating, achievement or seasonal event are everyone's from the start. */
const isFree = (i: { price?: number; level?: number; elo?: number; achievement?: string; event?: string }) =>
  !i.price && !i.level && !i.elo && !i.achievement && !i.event;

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
  const { state, equipped, customColors, available, preview, buy, equip, customize } = useRewards();
  const { resolvedTheme, setTheme } = useTheme();
  const { playSound, triggerHaptic } = useSound();
  const { toast } = useToast();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const initialShelf = params?.get('shelf') === 'events' ? 'events' : 'packs';
  const [slot, setSlot] = useState<Shelf>(initialShelf);
  const [filter, setFilter] = useState<Filter>('all');
  // Hold-to-try preview (supports either one item or a whole Pack; isolated from Customize modal)
  const [tryingItems, setTryingItems] = useState<CatalogItem[] | null>(null);
  // Dedicated Ink Studio window target
  const [customizing, setCustomizing] = useState<CatalogItem | null>(null);
  // Gift pack modal target
  const [giftingPack, setGiftingPack] = useState<StylePack | null>(null);
  // True once the page scrolls past the Locker/Market switch, showing a toggle in the top banner
  const [showTopRoomToggle, setShowTopRoomToggle] = useState(false);

  const roomSwitchRef = useRef<HTMLDivElement>(null);

  // Never leave a tried-on item applied after leaving the page.
  useEffect(() => () => preview(null), [preview]);

  // Show the Locker/Market toggle button in the top bar once the main toggle scrolls off screen.
  useEffect(() => {
    const el = roomSwitchRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowTopRoomToggle(!entry.isIntersecting && entry.boundingClientRect.bottom < 80);
      },
      { rootMargin: '-56px 0px 0px 0px', threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const clearTry = useCallback(() => {
    setTryingItems(null);
    preview(null);
  }, [preview]);

  const openCustomize = useCallback(
    (item: CatalogItem) => {
      // Ensure any active try-on state never interferes with the Customize window
      clearTry();
      playSound('pop_tap');
      setCustomizing(item);
    },
    [clearTry, playSound]
  );

  const handleTryChange = useCallback(
    (item: CatalogItem | null) => {
      // Ignore try-on while the Customize modal is open
      if (customizing) return;
      setTryingItems(item ? [item] : null);
    },
    [customizing]
  );

  const handleTryPackChange = useCallback(
    (items: CatalogItem[] | null) => {
      if (customizing) return;
      setTryingItems(items && items.length ? items : null);
    },
    [customizing]
  );

  const goRoom = useCallback(
    (r: string, shelf?: Shelf) => {
      clearTry();
      if (shelf) setSlot(shelf);
      else if (r === 'market') setSlot((s) => (s === 'achievements' ? 'packs' : s));
      router.replace(r === 'market' ? '/styles?tab=market' : '/styles', { scroll: false });
    },
    [clearTry, router]
  );

  const isOwned = useCallback((i: CatalogItem) => isFree(i) || Boolean(state?.owned.includes(i.id)), [state]);
  const visible = useMemo(() => CATALOG.filter((i) => !i.secret || state?.owned.includes(i.id)), [state]);
  const inRoom = useCallback((i: CatalogItem) => (room === 'locker' ? isOwned(i) : !isOwned(i)), [room, isOwned]);
  const counts = useMemo(() => {
    const c: Partial<Record<Slot, number>> = {};
    for (const i of visible) if (inRoom(i)) c[i.slot] = (c[i.slot] ?? 0) + 1;
    return c;
  }, [visible, inRoom]);

  const roomPacks = useMemo(() => {
    const ownedIds = state?.owned;
    const entries = PACKS.map((pack) => ({ pack, status: evaluatePack(pack, ownedIds) })).filter(
      ({ pack, status }) => !pack.secret || status.ownedItems.length > 0
    );
    if (room === 'locker') {
      return entries
        .filter(({ status }) => status.complete || status.ownedItems.length >= 2)
        .sort((a, b) => Number(b.status.complete) - Number(a.status.complete) || b.status.ownedItems.length - a.status.ownedItems.length);
    }
    return entries
      .filter(({ status }) => !status.complete)
      .filter(({ status }) => {
        if (filter === 'all') return true;
        if (filter === 'buy') return status.buyableMissing.length > 0;
        return status.buyableMissing.length === 0 && status.lockedMissing.length > 0;
      });
  }, [filter, room, state?.owned]);

  const items = useMemo(
    () =>
      visible
        .filter((i) => i.slot === slot && inRoom(i))
        .filter((i) => room === 'locker' || filter === 'all' || (filter === 'buy' ? Boolean(i.price) : !i.price)),
    [visible, slot, inRoom, room, filter]
  );

  const wearing = (s: Slot) => {
    const tried = tryingItems?.find((i) => i.slot === s);
    return tried ? tried.key : equipped?.[s] ?? DEFAULT_EQUIPPED[s];
  };
  const equippedFrameKey = equipped?.frame ?? DEFAULT_EQUIPPED.frame;
  const equippedBannerKey = equipped?.banner ?? DEFAULT_EQUIPPED.banner;
  const equippedKeysKey = equipped?.keys ?? DEFAULT_EQUIPPED.keys;
  const frameKey = wearing('frame');
  const bannerKey = wearing('banner');

  const colorsFor = (s: 'frame' | 'banner', key: string): PatternColors | null => {
    return customColors[`${s}:${key}`] ?? null;
  };

  // Determine the best currently worn customizable item to offer a quick Customize button on the Mirror
  const quickCustomizeItem = useMemo(() => {
    if (slot === 'frame' && isCustomizableItem('frame', equippedFrameKey)) {
      return CATALOG_BY_ID.get(`frame:${equippedFrameKey}`) ?? null;
    }
    if (slot === 'banner' && isCustomizableItem('banner', equippedBannerKey)) {
      return CATALOG_BY_ID.get(`banner:${equippedBannerKey}`) ?? null;
    }
    if (slot === 'keys' && isCustomizableItem('keys', equippedKeysKey)) {
      return CATALOG_BY_ID.get(`keys:${equippedKeysKey}`) ?? null;
    }
    if (isCustomizableItem('banner', equippedBannerKey)) {
      return CATALOG_BY_ID.get(`banner:${equippedBannerKey}`) ?? null;
    }
    if (isCustomizableItem('frame', equippedFrameKey)) {
      return CATALOG_BY_ID.get(`frame:${equippedFrameKey}`) ?? null;
    }
    return null;
  }, [equippedBannerKey, equippedFrameKey, equippedKeysKey, slot]);

  const lp = state ? levelProgress(state.xp) : null;
  const earned = state?.achievements.length ?? 0;
  const activeEvents = useMemo(() => getActiveSeasonalEvents(), []);
  const hasLiveEvent = activeEvents.length > 0;
  const rooms = useMemo(
    () => [
      { href: 'locker', label: 'Locker', Icon: Shirt, accent: 'kelly' as const },
      { href: 'market', label: 'Market', Icon: Store, accent: 'pink' as const, badge: hasLiveEvent ? 'Event' : undefined },
    ],
    [hasLiveEvent]
  );
  const shelves: { id: Shelf; label: string; n?: number; live?: boolean }[] = [
    { id: 'packs', label: 'Packs', n: roomPacks.length },
    { id: 'events', label: 'Events', n: SEASONAL_EVENTS.length, live: hasLiveEvent },
    ...SLOTS.map((s) => ({ ...s, n: counts[s.id] ?? 0 })),
    ...(room === 'locker' ? [{ id: 'achievements' as Shelf, label: 'Trophies', n: earned }] : []),
  ];
  const shelfLabel = shelves.find((s) => s.id === slot)?.label.toLowerCase() ?? 'items';

  const handleSaveCustomColors = useCallback(
    async (itemId: string, next: PatternColors | null) => {
      await customize(itemId, next);
      toast({ title: 'Colours saved' });
    },
    [customize, toast]
  );

  const handleBuyAndSaveCustomColors = useCallback(
    async (item: CatalogItem, next: PatternColors | null) => {
      await buy(item.id);
      await equip(item.id);
      if (next !== null) {
        await customize(item.id, next);
      }
      toast({ title: `${item.name} unlocked & saved!` });
    },
    [buy, customize, equip, toast]
  );

  const isDark = mounted && resolvedTheme === 'dark';
  const roomTitle = room === 'locker' ? 'Locker' : 'Market';
  const roomTagline = room === 'locker' ? 'Your owned styles & packs' : 'Shop styles & seasonal holiday events';

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-5xl px-4 pb-safe sm:px-6">
      <PageBar
        title=""
        dockSettingsOnly
        centerSlot={
          showTopRoomToggle ? (
            <div
              role="navigation"
              aria-label="Switch between Locker and Market"
              className="animate-press-in inline-flex h-10 items-center rounded-full border-2 border-ink bg-card p-0.5 shadow-print-sm"
            >
              <button
                type="button"
                aria-current={room === 'locker' ? 'page' : undefined}
                onClick={() => {
                  if (room === 'locker') return;
                  playSound('click_pallo');
                  goRoom('locker');
                }}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 transition-colors',
                  room === 'locker' ? 'bg-kelly text-on-kelly' : 'text-ink-soft hover:text-ink'
                )}
              >
                <Shirt className="h-3.5 w-3.5 shrink-0" />
                <span className="masthead text-[1.22rem] leading-none tracking-normal">Locker</span>
              </button>
              <button
                type="button"
                aria-current={room === 'market' ? 'page' : undefined}
                onClick={() => {
                  if (room === 'market') return;
                  playSound('click_pallo');
                  goRoom('market');
                }}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 transition-colors',
                  room === 'market' ? 'bg-pink text-on-pink' : 'text-ink-soft hover:text-ink'
                )}
              >
                <Store className="h-3.5 w-3.5 shrink-0" />
                <span className="masthead text-[1.22rem] leading-none tracking-normal">Market</span>
              </button>
            </div>
          ) : (
            <span className="sr-only">{roomTitle}</span>
          )
        }
        rightSlot={
          <button
            type="button"
            onClick={() => {
              playSound('click_pallo');
              triggerHaptic('light');
              setTheme(isDark ? 'light' : 'dark');
            }}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="btn-press h-10 w-10 shrink-0 bg-card px-0 text-xs text-ink [--press:3px] sm:w-auto sm:gap-1.5 sm:px-3"
          >
            {isDark ? (
              <Sun className="h-4 w-4 shrink-0 text-[hsl(var(--sun-text))]" />
            ) : (
              <Moon className="h-4 w-4 shrink-0 text-cobalt" />
            )}
            <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>
        }
      />
      <div className="rule-thick" />
      <header className="py-2 text-center">
        <h1 className="masthead text-[clamp(2.8rem,11vw,4.6rem)] leading-[0.95]">{roomTitle}</h1>
        <p className="mt-1.5 inline-flex items-center gap-1.5 font-display text-sm italic text-ink-soft">
          <span className={cn('h-2 w-2 rounded-full', room === 'locker' ? 'bg-kelly' : 'bg-pink')} aria-hidden />
          <span>{roomTagline}</span>
        </p>
      </header>
      <div className="rule-double" />
      <div ref={roomSwitchRef}>
        <SectionSwitch className="mt-3" pages={rooms} value={room} onChange={(r) => goRoom(r)} />
      </div>

      {/* Mirror: stays pinned while scrolling on both phones and desktop so Hold-to-try is always visible */}
      <section
        className={cn(
          'sticky top-[calc(max(env(safe-area-inset-top),0.6rem)+2.8rem)] z-20 -mx-4 mt-4 overflow-hidden border-b-2 border-ink bg-paper/95 backdrop-blur-sm transition-[box-shadow] duration-150 sm:top-[calc(max(env(safe-area-inset-top),0.6rem)+3.05rem)] sm:mx-0 sm:rounded-md sm:border-2',
          showTopRoomToggle ? 'sm:shadow-print' : 'sm:shadow-print-sm'
        )}
      >
        <Banner
          banner={bannerKey}
          colors={colorsFor('banner', bannerKey)}
          className={cn(
            'flex items-center gap-3 transition-[padding] duration-150 sm:gap-4',
            showTopRoomToggle ? 'px-3 py-2 sm:px-4 sm:py-2.5' : 'p-3 sm:p-4'
          )}
        >
          <span className="relative shrink-0 rounded-full bg-paper/90 p-0.5">
            <ProfileFrame
              name={profile?.username}
              src={profile?.photoURL}
              frame={frameKey}
              colors={colorsFor('frame', frameKey)}
              size={showTopRoomToggle ? 56 : 72}
            />
          </span>
          <div className="relative min-w-0 flex-1 rounded-md border-2 border-ink bg-paper/95 px-3 py-1.5 shadow-print-sm sm:max-w-md">
            <p className={cn('truncate font-display font-extrabold leading-tight', showTopRoomToggle ? 'text-lg' : 'text-xl')}>
              <NameInk ink={wearing('ink')}>{profile?.username ?? 'You'}</NameInk>
            </p>
            <TitleLine title={wearing('title')} />
            {lp && !showTopRoomToggle && (
              <div className="mt-1 flex items-center gap-2 text-sm">
                <span className="shrink-0 font-semibold">Level {lp.level}</span>
                <span className="relative h-2 flex-1 overflow-hidden rounded-full border border-ink bg-card" aria-hidden>
                  <span className="absolute inset-y-0 left-0 bg-pink" style={{ width: `${lp.pct * 100}%` }} />
                </span>
              </div>
            )}
          </div>
          <div className="relative ml-auto flex shrink-0 items-center gap-1.5">
            {quickCustomizeItem && (
              <button
                type="button"
                onClick={() => openCustomize(quickCustomizeItem)}
                className="btn-press h-9 shrink-0 gap-1.5 whitespace-nowrap rounded-md bg-paper px-3 text-xs text-ink [--press:2px]"
                title={`Customise ${quickCustomizeItem.name}`}
              >
                <Palette className="h-3.5 w-3.5 shrink-0 text-pink" />
                <span className="hidden sm:inline">Customise</span>
              </button>
            )}
            <div className="flex items-center gap-1.5 rounded-md border-2 border-ink bg-sun px-3 py-1.5 text-on-sun shadow-print-sm">
              <Coins className="h-4 w-4" />
              <span className="numeral text-lg font-black">{state?.coins ?? 0}</span>
              <span className="sr-only">coins</span>
            </div>
          </div>
        </Banner>

        {/* Compact single-row tile & keyboard preview */}
        <div
          className={cn(
            'board-paper flex flex-wrap items-center justify-center gap-3 border-t-2 border-ink px-3 sm:justify-between sm:gap-4 sm:px-4',
            showTopRoomToggle ? 'py-1.5 sm:py-2' : 'py-2.5'
          )}
          aria-hidden
        >
          <span className="flex gap-1.5">
            {['W', 'O', 'R', 'D', 'S'].map((ch, i) => (
              <span
                key={i}
                className={cn('tile', showTopRoomToggle ? 'w-7 text-sm sm:w-9 sm:text-lg' : 'w-8 text-base sm:w-10 sm:text-xl')}
                data-state={(['correct', 'present', 'absent', 'correct', 'present'] as const)[i]}
              >
                {ch}
              </span>
            ))}
          </span>
          <KeyboardMirror />
        </div>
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
              clearTry();
              setSlot(s.id);
            }}
            className={cn('relative flex h-11 shrink-0 items-center gap-1.5 px-2.5 font-display text-base font-bold sm:px-3 sm:text-lg', slot === s.id ? 'text-ink' : 'text-ink-soft hover:text-ink')}
          >
            {s.live && <span className="live-dot h-2 w-2 shrink-0" aria-hidden />}
            {s.label}
            <span className={cn('numeral rounded-full px-1.5 text-[11px] leading-5', slot === s.id ? (room === 'locker' ? 'bg-kelly text-on-kelly' : 'bg-pink text-on-pink') : 'bg-ink/[0.07]')}>{s.n}</span>
            <span className={cn('absolute inset-x-2 bottom-0 h-[4px] origin-left rounded-full transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.5,.5,1)]', room === 'locker' ? 'bg-kelly' : 'bg-pink', slot === s.id ? 'scale-x-100' : 'scale-x-0')} />
          </button>
        ))}
      </div>

      {slot === 'packs' && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-ink-soft">
          <Layers className="h-3.5 w-3.5 shrink-0 text-pink" />
          {room === 'market'
            ? 'Every pack matches one aesthetic across Theme, Banner, Frame, Board and Keyboard — Hold to try the whole look, or save 15% buying the bundle.'
            : 'Equip an entire matching aesthetic in one tap. Packs appear here as soon as you own two or more pieces.'}
        </p>
      )}

      {room === 'locker' && (slot === 'packs' || isLocalSlot(slot)) && (
        <RandomStylesControl focusedSlot={isLocalSlot(slot) ? slot : undefined} className="mt-3.5" />
      )}

      {(slot === 'frame' || slot === 'banner' || slot === 'keys') && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-ink-soft">
          <Palette className="h-3.5 w-3.5 shrink-0 text-pink" />
          {slot === 'keys'
            ? room === 'market'
              ? 'Tap Customise on any keyboard to preview custom keycap and accent colours before buying — or keep its original look.'
              : 'Tap Customise on any keyboard to recolour its keycaps and wide keys, or reset to its original colours anytime.'
            : room === 'market'
              ? `Tap Customise on any ${slot} to preview custom ink colours in a full banner window before buying.`
              : `Tap Customise on any ${slot} to paint it in your own inks with a live full-banner preview.`}
        </p>
      )}

      {room === 'market' && slot !== 'events' && (
        <div className="-mx-4 mt-2.5 flex touch-pan-x flex-nowrap gap-1.5 overflow-x-auto overflow-y-hidden px-4 py-1.5 scrollbar-none sm:mx-0 sm:px-0" role="radiogroup" aria-label="Show">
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
      ) : slot === 'events' ? (
        <SeasonalEventsPanel tryDisabled={Boolean(customizing)} onTryPack={handleTryPackChange} />
      ) : slot === 'packs' ? (
        roomPacks.length === 0 ? (
          <div className="mx-auto mt-10 max-w-xs pb-12 text-center">
            {room === 'locker' ? (
              <>
                <p className="font-display text-xl font-bold">No packs collected yet</p>
                <button type="button" onClick={() => goRoom('market', 'packs')} className="btn-press mt-3 h-10 bg-pink px-4 text-sm text-on-pink [--press:3px]">
                  <Store className="mr-1.5 inline h-4 w-4" /> Browse packs
                </button>
              </>
            ) : (
              <>
                <p className="font-display text-xl font-bold">
                  {filter === 'all' ? 'You own every pack!' : 'No packs match that filter'}
                </p>
                {filter === 'all' && (
                  <button type="button" onClick={() => goRoom('locker', 'packs')} className="btn-press mt-3 h-10 bg-kelly px-4 text-sm text-on-kelly [--press:3px]">
                    <Shirt className="mr-1.5 inline h-4 w-4" /> Open your packs
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <ul key={`${room}-packs-${filter}`} className="mt-4 grid grid-cols-1 gap-3.5 pb-12 sm:grid-cols-2 lg:grid-cols-3">
            {roomPacks.map(({ pack }, i) => (
              <PackCard
                key={pack.id}
                pack={pack}
                room={room}
                index={i}
                tryDisabled={Boolean(customizing)}
                onTryPack={handleTryPackChange}
                onGiftPack={setGiftingPack}
              />
            ))}
          </ul>
        )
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
              cardColors={isOwned(item) ? customColors[item.id] ?? null : null}
              tryDisabled={Boolean(customizing)}
              onCustomize={() => openCustomize(item)}
              onTry={handleTryChange}
            />
          ))}
        </ul>
      )}

      {/* Full-window Ink Studio modal: lag-free live customising with complete banner preview */}
      <InkStudioDialog
        item={customizing}
        open={Boolean(customizing)}
        onClose={() => setCustomizing(null)}
        savedColors={customizing ? customColors[customizing.id] ?? null : null}
        onSave={handleSaveCustomColors}
        onBuyAndSave={handleBuyAndSaveCustomColors}
        canSave={available}
        owned={customizing ? isOwned(customizing) : false}
        affordable={customizing ? (state?.coins ?? 0) >= (customizing.price ?? Infinity) : false}
        previewProfile={{
          username: profile?.username,
          photoURL: profile?.photoURL,
          frameKey: equippedFrameKey,
          frameColors: customColors[`frame:${equippedFrameKey}`] ?? null,
          bannerKey: equippedBannerKey,
          bannerColors: customColors[`banner:${equippedBannerKey}`] ?? null,
          inkKey: equipped?.ink ?? DEFAULT_EQUIPPED.ink,
          titleKey: equipped?.title ?? DEFAULT_EQUIPPED.title,
          level: lp?.level ?? null,
          levelPct: lp?.pct ?? 0,
          coins: state?.coins,
        }}
      />

      <GiftPackDialog
        target={giftingPack ? { mode: 'pack', pack: giftingPack } : null}
        open={Boolean(giftingPack)}
        onOpenChange={(o) => {
          if (!o) setGiftingPack(null);
        }}
      />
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
              {(a.coins || title) && (
                <span className="mt-0.5 block text-xs font-semibold">
                  {[a.coins ? `+${a.coins}¢` : null, title ? `Unlocks the title “${title}”` : null].filter(Boolean).join(' · ')}
                </span>
              )}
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
  tryDisabled,
  onCustomize,
  onTry,
}: {
  item: CatalogItem;
  index: number;
  cardColors: PatternColors | null;
  tryDisabled: boolean;
  onCustomize: () => void;
  onTry: (i: CatalogItem | null) => void;
}) {
  const { state, equipped, randomStyles, available, equip, buy, preview } = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [held, setHeld] = useState(false);
  const owned = isFree(item) || Boolean(state?.owned.includes(item.id));
  // Before an account (or the server) says otherwise, the defaults are what's on.
  const worn = (equipped ?? DEFAULT_EQUIPPED)[item.slot] === item.key;
  const slotRandomOn =
    isLocalSlot(item.slot) &&
    (randomStyles.mode === 'packs'
      ? randomStyles.packsEnabled && Boolean(randomStyles.current[item.slot])
      : randomStyles.enabled[item.slot]);
  const pinnedWorn = worn && !slotRandomOn;
  const randomWorn = worn && slotRandomOn;
  const affordable = (state?.coins ?? 0) >= (item.price ?? Infinity);
  const customizable = isCustomizableItem(item.slot, item.key);
  const holdTimer = useRef<number | null>(null);

  const startTry = useCallback(() => {
    if (tryDisabled) return;
    setHeld(true);
    triggerHaptic('light');
    preview(item.id);
    onTry(item);
  }, [item, preview, onTry, triggerHaptic, tryDisabled]);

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

  // If the Customize modal opens while a card was held, cleanly release try-on
  useEffect(() => {
    if (tryDisabled && held) stopTry();
  }, [tryDisabled, held, stopTry]);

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
      playSound('success_green');
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof SocialClientError ? e.message : 'Couldn’t update' });
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  const action = pinnedWorn
    ? null
    : randomWorn
      ? 'Pin this'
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
          pinnedWorn
            ? 'shadow-[4px_4px_0_hsl(var(--kelly))]'
            : randomWorn
              ? 'shadow-[4px_4px_0_hsl(var(--cobalt))]'
              : 'shadow-print-sm',
          held && 'scale-[1.03] shadow-[6px_6px_0_hsl(var(--pink))]'
        )}
      >
        {pinnedWorn && (
          <span className="absolute -right-2 -top-2 z-10 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-kelly px-2 py-0.5 text-xs font-bold text-on-kelly animate-stamp-in">
            <Check className="h-3 w-3" /> Wearing
          </span>
        )}
        {randomWorn && (
          <span className="absolute -right-2 -top-2 z-10 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-cobalt px-2 py-0.5 text-xs font-bold text-on-cobalt animate-stamp-in">
            <Shuffle className="h-3 w-3" /> Shuffled
          </span>
        )}
        <div className="grid h-24 w-full place-items-center rounded border border-ink/15 bg-paper-sunk/60 px-2">
          <ItemPreview item={item} size={74} colors={cardColors} />
        </div>
        <div className="mt-2.5 flex items-start justify-between gap-1">
          <p className="font-display text-lg font-bold leading-tight">{item.name}</p>
          {customizable && cardColors && (
            <span
              className="ink-swatch mt-1 h-4 w-4 shrink-0 rounded-full border-[1.5px] border-ink"
              style={{
                background:
                  cardColors.tertiary && cardColors.quaternary && cardColors.quinary && cardColors.senary
                    ? `conic-gradient(${cardColors.primary} 0 60deg, ${cardColors.secondary} 60deg 120deg, ${cardColors.quinary} 120deg 180deg, ${cardColors.tertiary} 180deg 240deg, ${cardColors.quaternary} 240deg 300deg, ${cardColors.senary} 300deg 360deg)`
                    : cardColors.tertiary && cardColors.quaternary
                      ? `conic-gradient(${cardColors.primary} 0 90deg, ${cardColors.secondary} 90deg 180deg, ${cardColors.tertiary} 180deg 270deg, ${cardColors.quaternary} 270deg 360deg)`
                      : `linear-gradient(135deg, ${cardColors.primary} 50%, ${cardColors.secondary} 50%)`,
              }}
              title="Custom inks saved"
              aria-label="Custom inks saved"
            />
          )}
        </div>
        <p className="text-xs text-ink-soft">
          {owned ? (
            customizable ? 'Yours · customisable' : 'Yours'
          ) : item.price ? (
            affordable ? `${item.price} coins` : `${item.price} coins, you have ${state?.coins ?? 0}`
          ) : (
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3 w-3" /> {requirement(item)}
            </span>
          )}
        </p>

        <div className="mt-auto grid gap-1.5 pt-3">
          {/* Full-width secondary controls so labels never truncate on phones or narrow desktop columns */}
          {!worn && (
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
              aria-label={`Hold to try ${item.name}`}
              className={cn(
                'relative h-9 w-full touch-none select-none overflow-hidden rounded-md border-2 border-ink px-3 text-xs font-bold transition-colors [-webkit-touch-callout:none] sm:text-sm',
                held ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-ink/[0.05]'
              )}
            >
              <span className={cn('absolute inset-y-0 left-0 bg-pink/30', held ? 'w-full transition-[width] duration-500' : 'w-0')} aria-hidden />
              <span className="relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                <Eye className="h-3.5 w-3.5 shrink-0" />
                {held ? 'Trying' : 'Hold to try'}
              </span>
            </button>
          )}

          {customizable && (
            <button
              type="button"
              onClick={() => {
                stopTry();
                onCustomize();
              }}
              className="group inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md border-2 border-ink bg-paper px-3 text-xs font-bold text-ink shadow-print-sm transition-[transform,background-color,color,box-shadow] duration-100 hover:-translate-y-px hover:bg-cobalt hover:text-on-cobalt active:translate-y-0.5 active:shadow-none sm:text-sm"
            >
              {cardColors ? (
                <span
                  className="ink-swatch h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-ink"
                  style={{ background: `linear-gradient(135deg, ${cardColors.primary} 50%, ${cardColors.secondary} 50%)` }}
                  aria-hidden
                />
              ) : (
                <Palette className="h-3.5 w-3.5 shrink-0 text-pink transition-colors group-hover:text-current" />
              )}
              <span>Customise inks</span>
            </button>
          )}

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
              {worn ? 'On now' : available ? 'Keep playing to unlock' : 'Make an account to unlock'}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}
