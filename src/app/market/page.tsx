'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Coins, Eye, Lock } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { ProfileFrame } from '@/components/profile-frame';
import { ItemPreview, requirement } from '@/components/market/item-preview';
import { useToast } from '@/hooks/use-toast';
import { CATALOG, CATALOG_BY_ID, levelProgress, type CatalogItem, type Slot } from '@/lib/rewards/catalog';
import { ACHIEVEMENTS, EMPTY_COUNTS } from '@/lib/rewards/achievements';
import { Banner, NameInk, TitleLine } from '@/components/cosmetics/looks';
import { SocialClientError } from '@/lib/social-client';
import { cn } from '@/lib/utils';

/**
 * The Market: every cosmetic in one place. Owned items are worn from here, some are
 * bought with coins, others unlock with level or rating. Hold "Try" to see an item
 * on the whole app; let go and it goes back.
 */

type Shelf = Slot | 'achievements';
const SLOTS: { id: Shelf; label: string }[] = [
  { id: 'theme', label: 'Themes' },
  { id: 'frame', label: 'Frames' },
  { id: 'banner', label: 'Banners' },
  { id: 'ink', label: 'Name colour' },
  { id: 'title', label: 'Titles' },
  { id: 'tiles', label: 'Tiles' },
  { id: 'keys', label: 'Keyboard' },
  { id: 'paper', label: 'Board' },
  { id: 'achievements', label: 'Achievements' },
];
/** Items with no price, level, rating or achievement bar are everyone's from the start. */
const isFree = (i: { price?: number; level?: number; elo?: number; achievement?: string }) => !i.price && !i.level && !i.elo && !i.achievement;

type Filter = 'all' | 'owned' | 'buy' | 'locked';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'owned', label: 'Yours' },
  { id: 'buy', label: 'For coins' },
  { id: 'locked', label: 'Unlock by playing' },
];

export default function MarketPage() {
  const router = useRouter();
  const { profile } = useFirebase();
  const { state, available, preview } = useRewards();
  const { playSound } = useSound();
  const [slot, setSlot] = useState<Shelf>('theme');
  const [filter, setFilter] = useState<Filter>('all');
  const [trying, setTrying] = useState<CatalogItem | null>(null);

  // Never leave a tried-on item applied after leaving the page.
  useEffect(() => () => preview(null), [preview]);

  const items = useMemo(
    () =>
      CATALOG.filter((i) => i.slot === slot && (!i.secret || state?.owned.includes(i.id))).filter((i) => {
        const owned = isFree(i) || state?.owned.includes(i.id);
        if (filter === 'owned') return owned;
        if (filter === 'buy') return !owned && i.price;
        if (filter === 'locked') return !owned && !i.price;
        return true;
      }),
    [slot, filter, state]
  );

  const wearing = (s: Slot) => (trying?.slot === s ? trying.key : state?.equipped[s]);
  const frame = wearing('frame');
  const lp = state ? levelProgress(state.xp) : null;

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-5xl px-4 pb-safe sm:px-6">
      <div className="flex items-center gap-2 pb-2 pt-[max(env(safe-area-inset-top),0.6rem)]">
        <button type="button" onClick={() => router.push('/')} className="grid h-10 w-10 place-items-center rounded-md hover:bg-ink/[0.06]" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <span className="flex-1" />
        <span className="dock-space" aria-hidden />
      </div>
      <div className="rule-thick" />
      <h1 className="masthead py-2 text-center text-[clamp(2.6rem,11vw,4.6rem)]">Market</h1>
      <div className="rule-double" />

      {/* Mirror: you, wearing what's equipped or being tried */}
      <section className="sticky top-0 z-20 -mx-4 mt-4 overflow-hidden border-b-2 border-ink bg-paper/95 backdrop-blur-sm sm:static sm:mx-0 sm:rounded-md sm:border-2 sm:shadow-print-sm">
        <Banner banner={wearing('banner')} className="h-9 border-b-2 border-ink" />
        <div className="px-4 pb-3">
        <div className="-mt-5 flex items-end gap-4">
          <span className="rounded-full bg-paper">
            <ProfileFrame name={profile?.username} src={profile?.photoURL} frame={frame} size={64} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl font-extrabold">
              <NameInk ink={wearing('ink')}>{profile?.username ?? 'You'}</NameInk>
            </p>
            <TitleLine title={wearing('title')} className="-mt-0.5" />
            {trying && <p className="text-xs font-semibold text-pink-text">Trying {trying.name}</p>}
            {lp && (
              <div className="mt-1 flex items-center gap-2 text-sm">
                <span className="shrink-0 font-semibold">Level {lp.level}</span>
                <span className="relative h-2 flex-1 overflow-hidden rounded-full border border-ink bg-card" aria-hidden>
                  <span className="absolute inset-y-0 left-0 bg-pink" style={{ width: `${lp.pct * 100}%` }} />
                </span>
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5 rounded-md border-2 border-ink bg-sun px-3 py-1.5 text-on-sun shadow-print-sm">
            <Coins className="h-4 w-4" />
            <span className="numeral text-lg font-black">{state?.coins ?? 0}</span>
            <span className="sr-only">coins</span>
          </div>
        </div>
        <div className="board-paper mt-3 flex items-center gap-1.5 rounded-md p-1.5" aria-hidden>
          {['W', 'O', 'R', 'D', 'S'].map((ch, i) => (
            <span key={i} className="tile w-9 text-lg" data-state={(['correct', 'present', 'absent', 'correct', 'present'] as const)[i]}>
              {ch}
            </span>
          ))}
          <span className="ml-auto flex gap-1">
            {['Q', 'W', 'E'].map((k, i) => (
              <span key={k} className="key h-9 w-7 text-xs" data-state={i === 1 ? 'correct' : undefined}>
                {k}
              </span>
            ))}
          </span>
        </div>
        </div>
      </section>

      {!available && <p className="mt-4 rounded-md border-2 border-dashed border-ink/40 p-3 text-sm text-ink-soft">Make an account to keep what you unlock. You can still try everything.</p>}

      {/* Shelves */}
      <div role="tablist" aria-label="Kind" className="mt-6 flex gap-1 overflow-x-auto border-b-2 border-ink scrollbar-none">
        {SLOTS.map((s) => (
          <button
            key={s.id}
            role="tab"
            type="button"
            aria-selected={slot === s.id}
            onClick={() => {
              playSound('click_pallo');
              setSlot(s.id);
            }}
            className={cn('relative h-11 shrink-0 px-2.5 font-display text-base font-bold sm:px-3 sm:text-lg', slot === s.id ? 'text-ink' : 'text-ink-soft hover:text-ink')}
          >
            {s.label}
            <span className={cn('absolute inset-x-2 -bottom-0.5 h-[4px] origin-left rounded-full bg-pink transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.5,.5,1)]', slot === s.id ? 'scale-x-100' : 'scale-x-0')} />
          </button>
        ))}
      </div>
      <div className={cn('mt-3 flex flex-wrap gap-1.5', slot === 'achievements' && 'hidden')} role="radiogroup" aria-label="Show">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn('h-8 rounded-full border-2 px-3 text-sm font-semibold', filter === f.id ? 'border-ink bg-ink text-paper' : 'border-ink/30 hover:border-ink')}
          >
            {f.label}
          </button>
        ))}
      </div>

      {slot === 'achievements' ? (
        <Achievements />
      ) : items.length === 0 ? (
        <p className="mt-10 text-center text-ink-soft">Nothing here yet.</p>
      ) : (
        <ul key={`${slot}-${filter}`} className="mt-4 grid grid-cols-2 gap-3 pb-12 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item, i) => (
            <MarketCard key={item.id} item={item} index={i} onTry={setTrying} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** Everything you can earn, with how close you are. Titles they unlock are named. */
function Achievements() {
  const { state } = useRewards();
  const counts = state?.counts ?? EMPTY_COUNTS;
  return (
    <ul className="mt-4 grid gap-2.5 pb-12 sm:grid-cols-2">
      {ACHIEVEMENTS.map((a, i) => {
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

function MarketCard({ item, index, onTry }: { item: CatalogItem; index: number; onTry: (i: CatalogItem | null) => void }) {
  const { state, available, equip, buy, preview } = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [held, setHeld] = useState(false);
  const owned = isFree(item) || Boolean(state?.owned.includes(item.id));
  const worn = state?.equipped[item.slot] === item.key;
  const affordable = (state?.coins ?? 0) >= (item.price ?? Infinity);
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
          'relative flex h-full min-h-[15.5rem] flex-col rounded-md border-2 border-ink bg-card p-3 transition-[transform,box-shadow] duration-150',
          worn ? 'shadow-[4px_4px_0_hsl(var(--kelly))]' : 'shadow-print-sm',
          held && 'scale-[1.03] shadow-[6px_6px_0_hsl(var(--pink))]'
        )}
      >
        {worn && (
          <span className="absolute -right-2 -top-2 z-10 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-kelly px-2 py-0.5 text-xs font-bold text-on-kelly animate-stamp-in">
            <Check className="h-3 w-3" /> Wearing
          </span>
        )}
        <div className="grid h-24 place-items-center rounded border border-ink/15 bg-paper-sunk/60 px-2">
          <ItemPreview item={item} size={64} />
        </div>
        <p className="mt-2.5 font-display text-lg font-bold leading-tight">{item.name}</p>
        <p className="text-xs text-ink-soft">
          {owned ? 'Yours' : item.price ? (affordable ? `${item.price} coins` : `${item.price} coins, you have ${state?.coins ?? 0}`) : (
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3 w-3" /> {requirement(item)}
            </span>
          )}
        </p>

        <div className="mt-auto grid gap-1.5 pt-3">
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
            <span className="grid h-10 place-items-center text-center text-xs leading-tight text-ink-soft">{worn ? 'On now' : available ? 'Keep playing to unlock' : 'Make an account to unlock'}</span>
          )}
        </div>
      </div>
    </li>
  );
}
