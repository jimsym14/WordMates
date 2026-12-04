'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, Clock, Eye, Layers, Sparkles } from 'lucide-react';

import { Banner } from '@/components/cosmetics/looks';
import { ProfileFrame } from '@/components/profile-frame';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { CATALOG_BY_ID, type CatalogItem } from '@/lib/rewards/catalog';
import {
  getEventSeasonStatus,
  SEASONAL_EVENTS,
  stageProgress,
  type EventRegion,
  type EventSeasonStatus,
  type SeasonalEvent,
} from '@/lib/rewards/events';
import { evaluatePack, PACK_BY_ID } from '@/lib/rewards/packs';
import { contrastInkForHex } from '@/lib/rewards/palettes';
import { SocialClientError } from '@/lib/social-client';
import { cn } from '@/lib/utils';

const MONTH_UPPER = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const SLOT_LABELS: Record<string, string> = {
  paper: 'Board',
  keys: 'Keys',
  tiles: 'Tiles',
  banner: 'Banner',
  frame: 'Frame',
  theme: 'Theme',
};

function stageRewardLabel(rewardId: string, bonusRewardId?: string): string {
  const main = CATALOG_BY_ID.get(rewardId);
  const bonus = bonusRewardId ? CATALOG_BY_ID.get(bonusRewardId) : null;
  if (main?.slot === 'frame') {
    if (main.key === 'christmas') return 'Santa Hat Frame';
    if (main.key === 'halloween') return 'Witch Hat Frame';
    if (main.key === 'vivamexico') return 'Sombrero Frame';
    if (main.key === 'americana') return 'Uncle Sam Hat';
  }
  const mainSlot = main ? SLOT_LABELS[main.slot] ?? main.slot : 'Reward';
  if (!bonus) return mainSlot;
  return `${mainSlot} + ${SLOT_LABELS[bonus.slot] ?? bonus.slot}`;
}

/** Signature holiday trim bar along the top edge of every seasonal event card. */
function eventTopTrim(event: SeasonalEvent): string {
  switch (event.id) {
    case 'christmas':
      return 'repeating-linear-gradient(-45deg, #C62828 0 9px, #FFFDF8 9px 17px, #146B3A 17px 26px, #FFFDF8 26px 34px)';
    case 'halloween':
      return 'repeating-linear-gradient(-45deg, #E85D04 0 10px, #1B0E2E 10px 20px, #7209B7 20px 30px)';
    case 'vivamexico':
      return 'linear-gradient(90deg, #0C7540 0 33.3%, #FFFDF8 33.3% 66.6%, #CE2029 66.6% 100%)';
    case 'americana':
      return 'repeating-linear-gradient(90deg, #1242A8 0 14px, #FFFFFF 14px 21px, #C41825 21px 35px, #FFFFFF 35px 42px)';
    case 'pascha':
      return 'repeating-linear-gradient(90deg, #0B5ED7 0 18px, #FFFFFF 18px 26px, #C82828 26px 34px, #FFFFFF 34px 42px)';
    case 'apokries':
      return 'repeating-linear-gradient(-45deg, #7B2CBF 0 10px, #F59E0B 10px 20px, #D63384 20px 30px)';
    case 'muertos':
      return 'repeating-linear-gradient(90deg, #E86A10 0 12px, #B5179E 12px 24px, #14B8C4 24px 36px, #FACC15 36px 48px)';
    default:
      return `linear-gradient(90deg, ${event.accent[0]} 0%, ${event.accent[1]} 100%)`;
  }
}

function tileRadiusForKey(key: string): string {
  if (key === 'christmas') return '30%';
  if (key === 'halloween') return '44% 44% 16% 16%';
  if (key === 'pascha') return '50% 50% 14% 14%';
  if (key === 'spring') return '38% 12% 38% 12%';
  if (key === 'valentine') return '34%';
  return '6px';
}

type EventFilter = 'all' | 'live' | EventRegion;

const FILTER_TABS: { id: EventFilter; label: string }[] = [
  { id: 'all', label: 'All year' },
  { id: 'live', label: 'Live now' },
  { id: 'Global', label: 'Global' },
  { id: 'Greece', label: 'Greece' },
  { id: 'Mexico', label: 'Mexico' },
  { id: 'USA', label: 'USA' },
];

/**
 * Seasonal Holiday Almanac & Event Pass inside Styles:
 * displays every recurring holiday's exact calendar window (outside the banner),
 * full board/tile/keyboard style preview, rich editorial description, and 5-stage quest ladder.
 */
export function SeasonalEventsPanel({
  tryDisabled,
  onTryPack,
}: {
  tryDisabled: boolean;
  onTryPack: (items: CatalogItem[] | null) => void;
}) {
  const { playSound } = useSound();
  const [regionFilter, setRegionFilter] = useState<EventFilter>('all');

  const entries = useMemo(() => {
    const now = new Date();
    return SEASONAL_EVENTS.map((event) => ({
      event,
      status: getEventSeasonStatus(event, now),
    }));
  }, []);

  const filtered = useMemo(() => {
    if (regionFilter === 'all') return entries;
    if (regionFilter === 'live') return entries.filter((e) => e.status.active);
    return entries.filter((e) => e.event.region === regionFilter);
  }, [entries, regionFilter]);

  const live = useMemo(() => filtered.filter((e) => e.status.active), [filtered]);
  const upcoming = useMemo(
    () => filtered.filter((e) => !e.status.active).sort((a, b) => a.status.daysUntil - b.status.daysUntil),
    [filtered]
  );

  return (
    <div className="mt-4 space-y-6 pb-12">
      {/* Compact Almanac Header + Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-md border-2 border-ink bg-card px-3.5 py-2.5 shadow-print-sm">
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <Calendar className="h-4 w-4 shrink-0 text-pink" aria-hidden />
          <span>
            <strong className="font-extrabold text-ink">{SEASONAL_EVENTS.length} annual events</strong> — each returns on its dates every year with 5 quests to unlock the full 6-piece pack.
          </span>
        </div>
        <div
          className="flex flex-wrap items-center gap-1"
          role="radiogroup"
          aria-label="Filter seasonal events"
        >
          {FILTER_TABS.map((tab) => {
            const on = regionFilter === tab.id;
            const count =
              tab.id === 'all'
                ? entries.length
                : tab.id === 'live'
                  ? entries.filter((e) => e.status.active).length
                  : entries.filter((e) => e.event.region === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  playSound('click_pallo');
                  setRegionFilter(tab.id);
                }}
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-xs font-bold transition-colors',
                  on
                    ? 'border-ink bg-ink text-paper'
                    : 'border-ink/25 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                )}
              >
                {tab.id === 'live' && count > 0 && <span className="h-1.5 w-1.5 rounded-full bg-kelly" aria-hidden />}
                <span>{tab.label}</span>
                <span className="numeral text-[0.65rem] opacity-75">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Seasonal Event Spotlight */}
      {live.length > 0 && (
        <section aria-label="Active seasonal events" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-ink">
              <span className="live-dot" aria-hidden />
              Happening now
            </h2>
            <span className="text-xs font-semibold text-ink-soft">Play any mode to progress quests</span>
          </div>
          {live.map(({ event, status }) => (
            <EventCard
              key={event.id}
              event={event}
              season={status}
              featured
              tryDisabled={tryDisabled}
              onTryPack={onTryPack}
            />
          ))}
        </section>
      )}

      {/* Annual Calendar Grid */}
      {upcoming.length > 0 && (
        <section aria-label="Annual holiday schedule" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink/20 pb-1.5">
            <h2 className="font-display text-lg font-extrabold text-ink">
              {live.length > 0 ? 'Upcoming holiday calendar' : 'Holiday calendar'}
            </h2>
            <span className="text-xs font-medium text-ink-soft">
              Sorted by next arrival · Hold any event to preview its full pack
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {upcoming.map(({ event, status }) => (
              <EventCard
                key={event.id}
                event={event}
                season={status}
                tryDisabled={tryDisabled}
                onTryPack={onTryPack}
              />
            ))}
          </div>
        </section>
      )}

      {live.length === 0 && upcoming.length === 0 && (
        <div className="rounded-md border-2 border-dashed border-ink/30 bg-card p-8 text-center">
          <p className="font-display text-lg font-bold text-ink">No events in this filter right now</p>
          <button
            type="button"
            onClick={() => setRegionFilter('all')}
            className="btn-press mt-3 h-9 bg-ink px-4 text-xs text-paper [--press:2px]"
          >
            Show all {SEASONAL_EVENTS.length} seasonal events
          </button>
        </div>
      )}
    </div>
  );
}

/** Tear-off newspaper calendar block showing the exact recurring holiday dates (placed outside the banner). */
function DateStamp({ event, active }: { event: SeasonalEvent; active: boolean }) {
  const startMonth = MONTH_UPPER[event.start.month - 1];
  const endMonth = MONTH_UPPER[event.end.month - 1];
  const sameMonth = event.start.month === event.end.month;

  return (
    <div
      className={cn(
        'flex w-[3.75rem] shrink-0 flex-col overflow-hidden rounded-md border-2 border-ink bg-paper text-center shadow-print-sm',
        active && 'ring-2 ring-kelly/60'
      )}
      aria-label={`Event dates ${startMonth} ${event.start.day} to ${endMonth} ${event.end.day}`}
    >
      <span
        className="block border-b-[1.5px] border-ink px-1 py-0.5 text-[0.58rem] font-black uppercase tracking-wider"
        style={{ background: event.accent[0], color: contrastInkForHex(event.accent[0]) }}
      >
        {sameMonth ? startMonth : `${startMonth}–${endMonth}`}
      </span>
      <span className="numeral flex flex-1 items-center justify-center px-1 py-1 font-display text-sm font-black leading-none text-ink">
        {event.start.day}–{event.end.day}
      </span>
    </div>
  );
}

function EventCard({
  event,
  season,
  featured = false,
  tryDisabled,
  onTryPack,
}: {
  event: SeasonalEvent;
  season: EventSeasonStatus;
  featured?: boolean;
  tryDisabled: boolean;
  onTryPack: (items: CatalogItem[] | null) => void;
}) {
  const { state, customColors, available, equipPack, preview } = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const { toast } = useToast();
  const [expanded, setExpanded] = useState(featured);
  const [busy, setBusy] = useState(false);
  const [held, setHeld] = useState(false);
  const holdTimer = useRef<number | null>(null);

  const pack = PACK_BY_ID.get(event.packId);
  const packStatus = pack ? evaluatePack(pack, state?.owned) : null;
  const counts = state?.eventProgress?.[season.seasonKey];

  const themeItem = packStatus?.items.find((i) => i.slot === 'theme') ?? null;
  const tilesItem = packStatus?.items.find((i) => i.slot === 'tiles') ?? null;
  const keysItem = packStatus?.items.find((i) => i.slot === 'keys') ?? null;

  const completedStages = event.stages.filter((stage) => {
    const prog = stageProgress(stage, counts);
    const ownedAlready =
      !state?.isDev &&
      Boolean(state?.owned.includes(stage.rewardId)) &&
      (!stage.bonusRewardId || Boolean(state?.owned.includes(stage.bonusRewardId)));
    return prog.done || ownedAlready;
  }).length;

  const totalCoins = event.stages.reduce((sum, s) => sum + s.coins, 0);

  const startTry = useCallback(() => {
    if (tryDisabled || !pack || !packStatus) return;
    setHeld(true);
    triggerHaptic('light');
    preview(pack.items);
    onTryPack(packStatus.items);
  }, [onTryPack, pack, packStatus, preview, triggerHaptic, tryDisabled]);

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

  const handleWear = async () => {
    if (!available || busy || !pack || !packStatus || packStatus.ownedItems.length === 0) return;
    setBusy(true);
    try {
      await equipPack(pack.id);
      playSound('success_green');
      toast({ title: `${event.name} equipped` });
    } catch (e) {
      toast({ variant: 'destructive', title: e instanceof SocialClientError ? e.message : 'Couldn’t equip pack' });
    } finally {
      setBusy(false);
    }
  };

  const tileSwatches = tilesItem?.swatch.slice(0, 3) ?? ['#12A065', '#E8A317', '#6E748A'];
  const tileRadius = tilesItem ? tileRadiusForKey(tilesItem.key) : '6px';

  return (
    <article
      className={cn(
        'flex flex-col overflow-hidden rounded-md border-2 border-ink bg-card transition-[transform,box-shadow] duration-150',
        held && 'scale-[1.01]'
      )}
      style={{
        boxShadow: held
          ? `6px 6px 0 ${event.accent[0]}`
          : featured
            ? `5px 5px 0 ${event.accent[0]}`
            : `4px 4px 0 ${event.accent[0]}`,
      }}
    >
      {/* Signature holiday decorative trim bar */}
      <div
        className="h-2 w-full border-b-2 border-ink"
        style={{ background: eventTopTrim(event) }}
        aria-hidden
      />

      {/* Clean, unobstructed holiday Banner showcase with perched Frame */}
      <Banner
        banner={event.id}
        colors={customColors[`banner:${event.id}`] ?? null}
        className={cn(
          'relative flex items-center justify-between gap-3 border-b-2 border-ink px-3.5',
          featured ? 'min-h-[6.4rem] py-3.5' : 'min-h-[5.4rem] py-2.5'
        )}
      >
        <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
          <ProfileFrame
            name="WM"
            frame={event.id}
            colors={customColors[`frame:${event.id}`] ?? null}
            size={featured ? 68 : 56}
          />
        </span>

        {/* Theme palette specimen card on the right — keeps banner pattern wide open & readable */}
        {themeItem && (
          <span
            className="relative flex h-12 w-[4.5rem] shrink-0 overflow-hidden rounded-md border-2 border-ink shadow-print-sm"
            aria-hidden
          >
            <span
              className="flex flex-1 flex-col justify-between p-1.5"
              style={{ background: themeItem.swatch[0] ?? '#FBF9F3', color: themeItem.swatch[1] ?? '#1B2140' }}
            >
              <span className="font-display text-xs font-black leading-none">Aa</span>
              <span className="h-1.5 w-6 rounded-sm" style={{ background: themeItem.swatch[2] ?? event.accent[0] }} />
            </span>
            {themeItem.swatch[3] && (
              <span
                className="flex w-[38%] flex-col justify-between p-1.5"
                style={{ background: themeItem.swatch[3], color: themeItem.swatch[0] ?? '#FBF9F3' }}
              >
                <span className="font-display text-[10px] font-black leading-none">Aa</span>
                <span className="h-1.5 w-3 rounded-sm" style={{ background: themeItem.swatch[2] ?? event.accent[0] }} />
              </span>
            )}
          </span>
        )}
      </Banner>

      {/* Event-styled Body wrapped in this event's OWN Board Paper */}
      <div className={cn('flex flex-1 flex-col gap-3 p-3.5', `paper-swatch-${event.packId}`)}>
        {/* Title, dates & DateStamp — cleanly OUTSIDE the banner on a crisp high-contrast card panel */}
        <div className="rounded-md border-2 border-ink bg-paper/95 p-3 shadow-print-sm backdrop-blur-[2px]">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className={cn('font-display font-extrabold leading-tight text-ink', featured ? 'text-xl' : 'text-lg')}>
                  {event.name}
                </h3>
                {event.region !== 'Global' && (
                  <span
                    className="rounded-full border border-ink px-1.5 py-px text-[0.6rem] font-black uppercase tracking-wide"
                    style={{ background: event.accent[1], color: contrastInkForHex(event.accent[1]) }}
                  >
                    {event.region}
                  </span>
                )}
              </div>

              {/* Exact annual calendar window + live status */}
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.72rem] font-bold">
                <span className="inline-flex items-center gap-1 rounded-full border border-ink/25 bg-paper-sunk px-2 py-0.5 text-ink">
                  <Calendar className="h-3 w-3 shrink-0" style={{ color: event.accent[0] }} aria-hidden />
                  {season.windowLabel}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5',
                    season.active
                      ? 'border-ink bg-kelly font-extrabold text-on-kelly'
                      : 'border-ink/25 bg-card text-ink-soft'
                  )}
                >
                  <Clock className="h-3 w-3 shrink-0" aria-hidden />
                  {season.active ? `Live · ${season.daysLeft}d left` : `Returns in ${season.daysUntil}d`}
                </span>
              </div>
            </div>

            <DateStamp event={event} active={season.active} />
          </div>

          {/* Rich editorial description */}
          <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">{event.description}</p>

          {/* 6-piece reward loot strip */}
          {packStatus && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1" aria-label="Pack pieces included in this event">
                {packStatus.items.map((piece) => {
                  const pieceOwned = !state?.isDev && packStatus.ownedItems.some((o) => o.id === piece.id);
                  return (
                    <span
                      key={piece.id}
                      className={cn(
                        'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[0.64rem] font-bold leading-none',
                        pieceOwned ? 'border-kelly bg-kelly/15 text-ink' : 'border-ink/20 bg-card text-ink-soft'
                      )}
                    >
                      {pieceOwned && <Check className="h-2.5 w-2.5 text-kelly" />}
                      {SLOT_LABELS[piece.slot] ?? piece.slot}
                    </span>
                  );
                })}
              </div>
              <span
                className={cn(
                  'numeral shrink-0 rounded-full border-[1.5px] border-ink px-2 py-0.5 text-[0.66rem] font-black',
                  season.active
                    ? 'bg-kelly text-on-kelly'
                    : completedStages === 5
                      ? 'bg-sun text-on-sun'
                      : 'bg-paper-sunk text-ink-soft'
                )}
              >
                {season.active ? `${completedStages}/5 quests` : `+${totalCoins}¢`}
              </span>
            </div>
          )}
        </div>

        {/* Live Style Specimen resting directly on the event's Board Paper: Tiles + Keyboard */}
        <div
          className="flex items-center justify-between gap-2 rounded-md border-[1.5px] border-ink/45 bg-black/[0.04] px-3 py-2"
          aria-hidden
        >
          <div className="flex items-center gap-1.5">
            {tileSwatches.map((bg, idx) => (
              <span
                key={idx}
                className="grid h-7 w-7 place-items-center border-2 border-ink font-display text-xs font-black shadow-[0_2px_0_var(--shadow-ink)]"
                style={{
                  backgroundColor: bg,
                  color: contrastInkForHex(bg),
                  borderRadius: tileRadius,
                }}
              >
                {'WMS'[idx]}
              </span>
            ))}
          </div>

          {keysItem && (
            <div className={cn('flex items-center gap-1', `keys-preview-${keysItem.key}`)}>
              {['Q', 'W', 'E'].map((ch, idx) => (
                <span
                  key={ch}
                  className={cn(
                    'key-sample grid h-7 w-6 place-items-center text-[0.68rem] font-extrabold',
                    idx === 2 && 'key-sample-wide w-8'
                  )}
                >
                  {ch}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Featured overall quest progress bar */}
        {featured && season.active && (
          <div className="flex items-center gap-2.5 rounded-md border-[1.5px] border-ink/35 bg-paper/95 px-3 py-2">
            <span className="h-2 flex-1 overflow-hidden rounded-full border border-ink/40 bg-paper-sunk" aria-hidden>
              <span
                className="block h-full transition-[width] duration-300"
                style={{ width: `${(completedStages / 5) * 100}%`, background: event.accent[0] }}
              />
            </span>
            <span className="numeral shrink-0 text-xs font-extrabold text-ink">
              {completedStages} of 5 quests · +{totalCoins}¢
            </span>
          </div>
        )}

        {/* Quick actions */}
        <div className="mt-auto flex flex-wrap items-center gap-2">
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
            className={cn(
              'relative inline-flex h-9 touch-none select-none items-center justify-center gap-1.5 overflow-hidden rounded-md border-2 border-ink px-3 text-xs font-bold shadow-[2px_2px_0_var(--shadow-ink)] transition-colors [-webkit-touch-callout:none]',
              held ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-card'
            )}
          >
            <Eye className="h-3.5 w-3.5 shrink-0" />
            <span>{held ? 'Trying full pack' : 'Hold to try pack'}</span>
          </button>

          {packStatus && packStatus.ownedItems.length > 0 && (
            <button
              type="button"
              disabled={busy || !available}
              onClick={() => void handleWear()}
              className="btn-press h-9 gap-1.5 bg-kelly px-3 text-xs text-on-kelly [--press:2px]"
            >
              <Layers className="h-3.5 w-3.5 shrink-0" />
              <span>{busy ? 'Applying…' : packStatus.complete ? 'Wear full pack' : `Wear ${packStatus.ownedItems.length} unlocked`}</span>
            </button>
          )}

          {!featured && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => {
                playSound('quick_pop');
                setExpanded((v) => !v);
              }}
              className="ml-auto inline-flex h-9 items-center gap-1 rounded-md border-[1.5px] border-ink/35 bg-paper/95 px-2.5 text-xs font-bold text-ink hover:border-ink"
            >
              <span>{expanded ? 'Hide quests' : '5 quests'}</span>
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')} aria-hidden />
            </button>
          )}
        </div>

        {/* 5-stage challenge ladder */}
        {expanded && (
          <ol className="space-y-2 rounded-md border-2 border-ink bg-paper/95 p-2.5 shadow-print-sm">
            {event.stages.map((stage) => {
              const prog = stageProgress(stage, counts);
              const ownedStage =
                !state?.isDev &&
                Boolean(state?.owned.includes(stage.rewardId)) &&
                (!stage.bonusRewardId || Boolean(state?.owned.includes(stage.bonusRewardId)));
              const cleared = prog.done || ownedStage;
              const rewardText = stageRewardLabel(stage.rewardId, stage.bonusRewardId);

              return (
                <li
                  key={stage.stage}
                  className={cn(
                    'rounded-md border-[1.5px] px-2.5 py-2 transition-colors',
                    cleared ? 'border-kelly bg-kelly/10' : 'border-ink/20 bg-card'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2">
                      <span
                        className={cn(
                          'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] text-[0.65rem] font-black',
                          cleared
                            ? 'border-ink bg-kelly text-on-kelly'
                            : 'border-ink/35 bg-paper-sunk text-ink-soft'
                        )}
                        aria-hidden
                      >
                        {cleared ? <Check className="h-3 w-3 stroke-[3]" /> : stage.stage}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold leading-tight text-ink">{stage.title}</p>
                        <p className="mt-0.5 text-[0.72rem] leading-snug text-ink-soft">{stage.description}</p>
                      </div>
                    </div>

                    <span className="shrink-0 text-right">
                      <span className="inline-flex items-center gap-1 rounded-full border border-ink/25 bg-paper px-2 py-0.5 text-[0.65rem] font-extrabold text-ink">
                        <Sparkles className="h-2.5 w-2.5 text-pink" aria-hidden />
                        {rewardText}
                      </span>
                      <span className="mt-0.5 block text-[0.65rem] font-bold text-ink-soft">+{stage.coins}¢</span>
                    </span>
                  </div>

                  {season.active && !cleared && (
                    <div className="mt-2 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full border border-ink/30 bg-paper-sunk" aria-hidden>
                        <span
                          className="block h-full transition-[width] duration-300"
                          style={{ width: `${Math.round(prog.pct * 100)}%`, background: event.accent[0] }}
                        />
                      </span>
                      <span className="numeral shrink-0 text-[0.68rem] font-extrabold text-ink-soft">
                        {prog.value}/{prog.target}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </article>
  );
}
