'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Clock, Sparkles } from 'lucide-react';

import { Banner } from '@/components/cosmetics/looks';
import { StreakLine, WeekStrip } from '@/components/home/podium';
import { ProfileFrame } from '@/components/profile-frame';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { CATALOG_BY_ID } from '@/lib/rewards/catalog';
import {
  getActiveSeasonalEvents,
  stageProgress,
  type EventSeasonStatus,
  type SeasonalEvent,
} from '@/lib/rewards/events';
import { contrastInkForHex } from '@/lib/rewards/palettes';
import { cn } from '@/lib/utils';

type DailyRecord = { result: 'won' | 'lost'; guesses?: number };

const STAGE_SLOT_SHORT: Record<string, string> = {
  paper: 'Board',
  keys: 'Keys',
  tiles: 'Tiles',
  banner: 'Banner',
  frame: 'Frame',
  theme: 'Theme',
};

function shortRewardTag(rewardId: string, bonusRewardId?: string): string {
  const main = CATALOG_BY_ID.get(rewardId);
  const bonus = bonusRewardId ? CATALOG_BY_ID.get(bonusRewardId) : null;
  if (main?.slot === 'frame') {
    if (main.key === 'christmas') return 'Santa Hat';
    if (main.key === 'halloween') return 'Witch Hat';
    if (main.key === 'vivamexico') return 'Sombrero';
    if (main.key === 'americana') return 'Top Hat';
  }
  const a = main ? STAGE_SLOT_SHORT[main.slot] ?? main.slot : 'Reward';
  if (!bonus) return a;
  return `${a}+${STAGE_SLOT_SHORT[bonus.slot] ?? bonus.slot}`;
}

/** Event-specific decorative top trim bar so every holiday card wears its own signature look. */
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
    default:
      return `linear-gradient(90deg, ${event.accent[0]} 0%, ${event.accent[1]} 100%)`;
  }
}

export interface DailyCardProps {
  edition: number;
  dailyDate: string;
  history: Record<string, DailyRecord> | undefined;
  today: DailyRecord | undefined;
  streak: number;
  maxStreak: number;
  solvedTotal: number;
  canViewStats: boolean;
  onOpenDaily: () => void;
}

function formatMidnightCountdown(now: Date): string {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const totalMins = Math.max(1, Math.floor((next.getTime() - now.getTime()) / 60_000));
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hrs > 0 ? `${hrs}h ${String(mins).padStart(2, '0')}m left` : `${mins}m left`;
}

function formatShortEditionDate(dailyDate: string): string {
  const d = new Date(`${dailyDate}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dailyDate;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).toUpperCase();
}

/**
 * Top-right front-page Gazette card. Renders The Daily Word as a curated,
 * limited once-a-day broadsheet edition, with subtle bookmark tabs when
 * seasonal holiday events are live (never auto-flipping away mid-read).
 */
export function FrontPageDeck({
  edition,
  dailyDate,
  history,
  today,
  streak,
  maxStreak,
  solvedTotal,
  canViewStats,
  onOpenDaily,
}: DailyCardProps) {
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();
  const { state, customColors } = useRewards();

  const activeEvents = useMemo(() => getActiveSeasonalEvents(), []);
  const totalSlides = 1 + activeEvents.length;

  const dailyDone = Boolean(today);
  const eventCompletions = useMemo(
    () =>
      activeEvents.map(({ event, status }) => {
        const counts = state?.eventProgress?.[status.seasonKey];
        const doneCount = event.stages.filter((stage) => {
          const prog = stageProgress(stage, counts);
          const ownedStage =
            !state?.isDev &&
            Boolean(state?.owned.includes(stage.rewardId)) &&
            (!stage.bonusRewardId || Boolean(state?.owned.includes(stage.bonusRewardId)));
          return prog.done || ownedStage;
        }).length;
        return { doneCount, complete: doneCount >= event.stages.length };
      }),
    [activeEvents, state?.eventProgress, state?.isDev, state?.owned]
  );

  // Always keep The Daily Word front-and-center as the primary curated print;
  // players can switch to seasonal event tabs cleanly with a single tap.
  const [selectedSlide, setSelectedSlide] = useState(0);
  const derivedSlide = selectedSlide < totalSlides ? selectedSlide : 0;

  const [countdown, setCountdown] = useState<string>('');
  useEffect(() => {
    const update = () => setCountdown(formatMidnightCountdown(new Date()));
    const raf = window.requestAnimationFrame(update);
    const id = window.setInterval(update, 30_000);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, []);

  const shortDate = useMemo(() => formatShortEditionDate(dailyDate), [dailyDate]);

  const activeEventIndex = derivedSlide > 0 ? derivedSlide - 1 : -1;
  const activeEventEntry = activeEventIndex >= 0 ? activeEvents[activeEventIndex] ?? null : null;

  const chooseSlide = (next: number) => {
    if (next === derivedSlide) return;
    playSound('click_pallo');
    triggerHaptic('light');
    setSelectedSlide(next);
  };

  const lead = today
    ? today.result === 'won'
      ? { kicker: `No. ${edition}`, headline: 'The Daily Word', cta: 'Open printed ticket' }
      : { kicker: `No. ${edition}`, headline: 'The Daily Word', cta: 'See today’s answer' }
    : { kicker: `No. ${edition}`, headline: 'The Daily Word', cta: `Unseal No. ${edition}` };

  const eventPaperClass = activeEventEntry ? `paper-swatch-${activeEventEntry.event.id}` : null;
  const eventStyle = activeEventEntry
    ? ({
        boxShadow: `4px 4px 0 ${activeEventEntry.event.accent[0]}`,
      } as CSSProperties)
    : undefined;

  return (
    <div
      className={cn(
        'sheet home-daily relative overflow-hidden p-5 transition-[background-color,box-shadow] duration-300 short:p-4',
        activeEventEntry ? eventPaperClass : 'daily-paper'
      )}
      style={eventStyle}
    >
      {/* Festive event top trim bar & subtle readability scrim when showing an Event card */}
      {activeEventEntry && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-2 border-b-[1.5px] border-ink/70"
            style={{ background: eventTopTrim(activeEventEntry.event) }}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-paper/35 via-paper/55 to-paper/75"
          />
        </>
      )}

      {/* Curated editorial bookmark tabs when seasonal holiday events are live */}
      {totalSlides > 1 && (
        <div
          role="tablist"
          aria-label="Front page editions"
          className={cn(
            'relative z-10 mb-3 flex items-center gap-1.5 border-b border-ink/15 pb-2.5',
            activeEventEntry && 'mt-1 rounded-xl border border-ink/25 bg-paper/92 p-1.5 backdrop-blur-[2px]'
          )}
        >
          <button
            type="button"
            role="tab"
            aria-selected={derivedSlide === 0}
            onClick={() => chooseSlide(0)}
            className={cn(
              'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border-[1.5px] px-2.5 text-[0.7rem] font-extrabold transition-all',
              derivedSlide === 0
                ? 'border-ink bg-ink text-paper shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                : 'border-ink/20 bg-paper/80 text-ink-soft hover:border-ink/50 hover:text-ink'
            )}
          >
            {dailyDone ? (
              <Check className="h-3 w-3 shrink-0 stroke-[3]" aria-hidden />
            ) : (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-pink" aria-hidden />
            )}
            <span>Daily</span>
          </button>

          {activeEvents.map(({ event }, i) => {
            const idx = i + 1;
            const on = derivedSlide === idx;
            const ec = eventCompletions[i];
            const compactName = event.name.split(/\s+/).slice(0, 2).join(' ');
            return (
              <button
                key={event.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => chooseSlide(idx)}
                style={
                  on
                    ? {
                        backgroundColor: event.accent[0],
                        color: contrastInkForHex(event.accent[0]),
                      }
                    : undefined
                }
                className={cn(
                  'inline-flex h-7 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border-[1.5px] px-2 text-[0.7rem] font-extrabold transition-all',
                  on
                    ? 'border-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                    : 'border-ink/20 bg-paper/80 text-ink-soft hover:border-ink/50 hover:text-ink'
                )}
              >
                {ec?.complete ? (
                  <Check className="h-3 w-3 shrink-0 stroke-[3]" aria-hidden />
                ) : (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: on ? 'currentColor' : event.accent[0] }}
                    aria-hidden
                  />
                )}
                <span className="truncate">{compactName}</span>
              </button>
            );
          })}
        </div>
      )}

      {derivedSlide === 0 || !activeEventEntry ? (
        <div key="daily-card" className="relative z-10 animate-press-in">
          {/* Curated broadsheet folio bar */}
          <div className="daily-rule" aria-hidden />
          <div className="flex items-center justify-between gap-2 py-1.5 text-[0.66rem] font-extrabold uppercase tracking-[0.12em] text-ink-soft">
            <span className="numeral font-display font-black italic tracking-normal text-ink">
              {lead.kicker}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-ink/25 bg-paper/90 px-2 py-0.5 text-[0.6rem] font-black tracking-[0.1em] text-pink">
              <Clock className="h-2.5 w-2.5 shrink-0" aria-hidden />
              {countdown || 'Today only'}
            </span>
            <span className="numeral font-bold">{shortDate}</span>
          </div>
          <div className="border-t border-ink/25" aria-hidden />

          {/* Broadsheet masthead + limited-edition deck */}
          <div className="relative mt-2.5 text-center short:mt-2">
            <h2
              id="daily-heading"
              className="masthead font-masthead text-[clamp(2rem,7vw,2.55rem)] font-normal leading-[1.06] text-ink lg:text-[2.25rem]"
            >
              {lead.headline}
            </h2>
            <p className="mt-1 font-display text-xs italic text-ink-soft">
              {today
                ? 'Today’s limited print is archived · next edition at midnight'
                : 'One shared five-letter word · disappears at midnight'}
            </p>
            {today && (
              <div className="mt-2 flex justify-center">
                <span
                  className={cn(
                    'stamp daily-stamp inline-flex items-center gap-1.5 text-[0.7rem] font-black uppercase tracking-[0.08em]',
                    today.result === 'won' ? 'text-kelly' : 'text-tomato'
                  )}
                >
                  <span>{today.result === 'won' ? 'Solved' : 'Missed'}</span>
                  {today.result === 'won' && today.guesses != null && (
                    <span className="numeral border-l border-current/35 pl-1.5 italic">
                      {today.guesses}/6
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Unplayed collector's 5-letter sealed press strip */}
          {!today && (
            <div className="mt-3 flex flex-col items-center gap-1.5 short:mt-2.5" aria-hidden>
              <div className="flex items-center justify-center gap-1.5">
                {['✦', '·', '?', '·', '✦'].map((glyph, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      'grid h-8 w-8 place-items-center rounded-md border-[1.5px] font-display text-sm font-black shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
                      idx === 2
                        ? 'border-ink bg-sun text-on-sun'
                        : 'border-ink/45 bg-paper text-ink-soft/75'
                    )}
                  >
                    {glyph}
                  </span>
                ))}
              </div>
              <span className="text-[0.6rem] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
                5 letters · 6 tries · 1 press per day
              </span>
            </div>
          )}

          {/* 7-day printed archive bay */}
          <div className="mt-3 border-t border-dashed border-ink/20 pt-2.5 short:mt-2.5 short:pt-2">
            <WeekStrip history={history} todayKey={dailyDate} className="relative" />
          </div>

          <div className="relative mt-3 border-t border-dashed border-ink/20 pt-2.5 short:mt-2.5 short:pt-2">
            <StreakLine
              streak={streak}
              best={maxStreak}
              solved={solvedTotal}
              action={
                canViewStats ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('pop_tap');
                      router.push('/statistics');
                    }}
                    className="shrink-0 self-center text-sm font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-pink"
                  >
                    All stats
                  </button>
                ) : null
              }
            />
          </div>

          <button
            type="button"
            onClick={onOpenDaily}
            className={cn(
              'btn-press group relative mt-3.5 h-12 w-full px-5 [--press:4px] short:mt-2.5 short:h-11',
              today ? 'border-2 border-ink bg-card text-ink' : 'bg-pink text-on-pink'
            )}
          >
            {today && <Check className="h-4 w-4 shrink-0 stroke-[2.75]" aria-hidden />}
            {lead.cta}
            {!today && (
              <span className="idle-lean">
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            )}
          </button>
        </div>
      ) : (
        <LiveEventCard
          key={activeEventEntry.event.id}
          event={activeEventEntry.event}
          season={activeEventEntry.status}
          counts={state?.eventProgress?.[activeEventEntry.status.seasonKey]}
          owned={state?.owned}
          isDev={state?.isDev}
          customBannerColors={customColors[`banner:${activeEventEntry.event.id}`] ?? null}
          customFrameColors={customColors[`frame:${activeEventEntry.event.id}`] ?? null}
          onOpenEvent={() => {
            playSound('pop_tap');
            router.push('/styles?tab=market&shelf=events');
          }}
        />
      )}
    </div>
  );
}

function LiveEventCard({
  event,
  season,
  counts,
  owned,
  isDev,
  customBannerColors,
  customFrameColors,
  onOpenEvent,
}: {
  event: SeasonalEvent;
  season: EventSeasonStatus;
  counts?: Partial<Record<string, number>>;
  owned?: string[];
  isDev?: boolean;
  customBannerColors: { primary: string; secondary: string } | null;
  customFrameColors: { primary: string; secondary: string } | null;
  onOpenEvent: () => void;
}) {
  const completedCount = event.stages.filter((stage) => {
    const prog = stageProgress(stage, counts);
    const ownedStage =
      !isDev &&
      Boolean(owned?.includes(stage.rewardId)) &&
      (!stage.bonusRewardId || Boolean(owned?.includes(stage.bonusRewardId)));
    return prog.done || ownedStage;
  }).length;

  return (
    <div className="relative z-10 animate-press-in">
      {/* Event-branded banner header with perched hat/crest frame */}
      <Banner
        banner={event.id}
        colors={customBannerColors}
        className="relative flex items-center gap-2.5 rounded-md border-2 border-ink px-2.5 py-2 shadow-print-sm"
      >
        <span className="relative shrink-0 rounded-full bg-paper/95 p-0.5 shadow-print-sm">
          <ProfileFrame name="WM" frame={event.id} colors={customFrameColors} size={48} />
        </span>
        <div className="min-w-0 flex-1 rounded border-[1.5px] border-ink bg-paper/95 px-2.5 py-1">
          <p className="truncate font-display text-base font-extrabold leading-tight text-ink">
            {event.name}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[0.68rem] font-bold text-ink-soft">
            <Clock className="h-3 w-3 shrink-0" aria-hidden />
            <span>{season.windowLabel}</span>
            <span>·</span>
            <span className="font-extrabold text-kelly-text">{season.daysLeft}d left</span>
          </p>
        </div>
        <span className="numeral shrink-0 rounded-full border-2 border-ink bg-sun px-2 py-0.5 text-[0.68rem] font-black text-on-sun shadow-print-sm">
          {completedCount}/5
        </span>
      </Banner>

      {/* Compact 5-quest checklist sitting cleanly over the event board texture */}
      <ol className="relative mt-2.5 space-y-1.5">
        {event.stages.map((stage) => {
          const prog = stageProgress(stage, counts);
          const ownedStage =
            !isDev &&
            Boolean(owned?.includes(stage.rewardId)) &&
            (!stage.bonusRewardId || Boolean(owned?.includes(stage.bonusRewardId)));
          const cleared = prog.done || ownedStage;
          const rewardTag = shortRewardTag(stage.rewardId, stage.bonusRewardId);

          return (
            <li
              key={stage.stage}
              className={cn(
                'flex items-center gap-2 rounded border-[1.5px] px-2 py-1 text-xs shadow-[1px_1px_0_rgba(0,0,0,0.08)] backdrop-blur-[2px]',
                cleared ? 'border-kelly bg-paper/95' : 'border-ink/35 bg-paper/95'
              )}
            >
              <span
                className={cn(
                  'grid h-4 w-4 shrink-0 place-items-center rounded-full border text-[0.6rem] font-black',
                  cleared ? 'border-ink bg-kelly text-on-kelly' : 'border-ink/35 bg-paper-sunk text-ink-soft'
                )}
                aria-hidden
              >
                {cleared ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : stage.stage}
              </span>
              <span className={cn('min-w-0 flex-1 font-semibold leading-snug text-ink', cleared && 'line-through opacity-75')}>
                {stage.description}
              </span>
              <span className="numeral shrink-0 text-[0.68rem] font-extrabold text-ink-soft">
                {cleared ? 'Done' : `${prog.value}/${prog.target}`}
              </span>
              <span className="hidden shrink-0 items-center gap-0.5 rounded-full border border-ink/25 bg-card px-1.5 py-px text-[0.62rem] font-extrabold text-ink sm:inline-flex">
                <Sparkles className="h-2.5 w-2.5 text-pink" aria-hidden />
                {rewardTag}
              </span>
            </li>
          );
        })}
      </ol>

      <button
        type="button"
        onClick={onOpenEvent}
        style={{ backgroundColor: event.accent[0], color: contrastInkForHex(event.accent[0]) }}
        className="btn-press group relative mt-3 h-11 w-full px-4 text-sm [--press:4px] short:mt-2.5"
      >
        <span>Preview pack & all events</span>
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </button>
    </div>
  );
}
