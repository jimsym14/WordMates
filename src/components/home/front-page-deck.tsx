'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Clock, Sparkles } from 'lucide-react';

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

/**
 * Top-right front-page Gazette card. Renders The Daily Word newspaper card,
 * and whenever a seasonal holiday event is live, adds crisp left/right arrow
 * controls to flip between The Daily Word and event-branded quest cards.
 * Automatically prioritizes whichever card isn't completed yet, and gently
 * cycles between active unfinished cards every few seconds when idle.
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

  // Slides that still have unfinished goals: Daily (0) and any active Event (1..N)
  const unfinishedSlides = useMemo(() => {
    const out: number[] = [];
    if (!dailyDone) out.push(0);
    eventCompletions.forEach((ec, i) => {
      if (!ec.complete) out.push(i + 1);
    });
    return out;
  }, [dailyDone, eventCompletions]);

  const [manualSlide, setManualSlide] = useState<number | null>(null);
  const [autoTick, setAutoTick] = useState(0);
  const pausedInteractionRef = useRef(false);
  const manualUntilRef = useRef(0);

  // Derive the active slide cleanly without synchronous setState in effects.
  const derivedSlide = useMemo(() => {
    if (totalSlides <= 1) return 0;
    if (manualSlide !== null && manualSlide < totalSlides) return manualSlide;
    if (unfinishedSlides.length === 1) return unfinishedSlides[0];
    const pool = unfinishedSlides.length >= 2 ? unfinishedSlides : Array.from({ length: totalSlides }, (_, i) => i);
    return pool[autoTick % pool.length] ?? 0;
  }, [autoTick, manualSlide, totalSlides, unfinishedSlides]);

  // Gently auto-switch between cards when both Daily and Event are active (or both complete),
  // pausing on hover/focus or right after a manual tap.
  useEffect(() => {
    if (totalSlides <= 1) return;
    if (unfinishedSlides.length === 1) return; // Stay focused on the single unfinished card
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const intervalMs = unfinishedSlides.length >= 2 ? 9000 : 11000;
    const id = window.setInterval(() => {
      if (pausedInteractionRef.current) return;
      if (Date.now() < manualUntilRef.current) return;
      setManualSlide(null);
      setAutoTick((t) => t + 1);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [totalSlides, unfinishedSlides.length]);

  const activeEventIndex = derivedSlide > 0 ? derivedSlide - 1 : -1;
  const activeEventEntry = activeEventIndex >= 0 ? activeEvents[activeEventIndex] ?? null : null;

  const chooseSlide = (next: number) => {
    playSound('click_pallo');
    triggerHaptic('light');
    manualUntilRef.current = Date.now() + 25_000;
    setManualSlide(next);
  };

  const stepSlide = (delta: number) => {
    if (totalSlides <= 1) return;
    chooseSlide((derivedSlide + delta + totalSlides) % totalSlides);
  };

  const lead = today
    ? today.result === 'won'
      ? { kicker: `No. ${edition}`, headline: 'The Daily Word', cta: 'See today’s recap' }
      : { kicker: `No. ${edition}`, headline: 'The Daily Word', cta: 'See the answer' }
    : { kicker: `No. ${edition}`, headline: 'The Daily Word', cta: 'Play today’s word' };

  const eventPaperClass = activeEventEntry ? `paper-swatch-${activeEventEntry.event.id}` : null;
  const eventStyle = activeEventEntry
    ? ({
        boxShadow: `4px 4px 0 ${activeEventEntry.event.accent[0]}`,
      } as CSSProperties)
    : undefined;

  return (
    <div
      onMouseEnter={() => {
        pausedInteractionRef.current = true;
      }}
      onMouseLeave={() => {
        pausedInteractionRef.current = false;
      }}
      onFocusCapture={() => {
        pausedInteractionRef.current = true;
      }}
      onBlurCapture={() => {
        pausedInteractionRef.current = false;
      }}
      className={cn(
        'sheet home-daily relative overflow-hidden p-5 transition-[background-color,box-shadow] duration-300 short:p-4',
        activeEventEntry ? eventPaperClass : 'daily-paper'
      )}
      style={eventStyle}
    >
      {/* Festive event top trim bar & subtle readability scrim when showing an Event card */}
      {activeEventEntry ? (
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
      ) : (
        <span
          className="halftone idle-drift pointer-events-none absolute -right-7 -top-7 h-28 w-28 rounded-full opacity-55"
          aria-hidden
        />
      )}

      {/* Card flipper bar when one or more seasonal holiday events are live */}
      {totalSlides > 1 && (
        <div
          className={cn(
            'relative z-10 mb-2.5 flex flex-col gap-1.5 pb-2',
            activeEventEntry
              ? 'mt-1 rounded-lg border-[1.5px] border-ink/25 bg-paper/92 px-2 py-1.5 backdrop-blur-[2px]'
              : 'border-b border-ink/15'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => stepSlide(-1)}
              aria-label="Previous newspaper card"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md border-[1.5px] border-ink bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)] transition-transform hover:-translate-y-px active:translate-y-px active:shadow-none"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {/* Centered active slide label — never overflows or collides with the arrows */}
            <div className="flex min-w-0 flex-1 items-center justify-center">
              {derivedSlide === 0 || !activeEventEntry ? (
                <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border-[1.5px] border-ink bg-ink px-3 py-0.5 text-[0.72rem] font-extrabold text-paper shadow-[1.5px_1.5px_0_var(--shadow-ink)]">
                  {dailyDone && <Check className="h-3 w-3 shrink-0 stroke-[3]" aria-hidden />}
                  <span className="truncate">The Daily Word</span>
                  <span className="numeral shrink-0 opacity-75">
                    1/{totalSlides}
                  </span>
                </span>
              ) : (
                <span
                  style={{
                    backgroundColor: activeEventEntry.event.accent[0],
                    color: contrastInkForHex(activeEventEntry.event.accent[0]),
                  }}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border-[1.5px] border-ink px-3 py-0.5 text-[0.72rem] font-extrabold shadow-[1.5px_1.5px_0_var(--shadow-ink)]"
                >
                  {eventCompletions[activeEventIndex]?.complete ? (
                    <Check className="h-3 w-3 shrink-0 stroke-[3]" aria-hidden />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-90" aria-hidden />
                  )}
                  <span className="truncate">{activeEventEntry.event.name}</span>
                  <span className="numeral shrink-0 opacity-80">
                    {derivedSlide + 1}/{totalSlides}
                  </span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => stepSlide(1)}
              aria-label="Next newspaper card"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-md border-[1.5px] border-ink bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)] transition-transform hover:-translate-y-px active:translate-y-px active:shadow-none"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Interactive pill indicators for every active card (Daily + all live seasonal events) */}
          <div className="flex items-center justify-center gap-1.5" role="tablist" aria-label="Front page cards">
            <button
              type="button"
              role="tab"
              aria-selected={derivedSlide === 0}
              aria-label="The Daily Word"
              title="The Daily Word"
              onClick={() => {
                if (derivedSlide !== 0) chooseSlide(0);
              }}
              className={cn(
                'h-2 rounded-full border border-ink/70 transition-all duration-200',
                derivedSlide === 0 ? 'w-6 bg-ink' : 'w-2 bg-ink/25 hover:bg-ink/50'
              )}
            />
            {activeEvents.map(({ event }, i) => {
              const idx = i + 1;
              const on = derivedSlide === idx;
              return (
                <button
                  key={event.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-label={event.name}
                  title={event.name}
                  onClick={() => {
                    if (!on) chooseSlide(idx);
                  }}
                  style={{ backgroundColor: event.accent[0], opacity: on ? 1 : 0.45 }}
                  className={cn(
                    'h-2 rounded-full border border-ink/70 transition-all duration-200 hover:opacity-100',
                    on ? 'w-6' : 'w-2'
                  )}
                />
              );
            })}
          </div>
        </div>
      )}

      {derivedSlide === 0 || !activeEventEntry ? (
        <div key="daily-card" className="relative z-10 animate-press-in">
          {/* Printed edition folio bar */}
          <div className="relative flex items-center justify-between gap-2 pb-2">
            <span className="flex flex-col gap-0.5">
              <span className="kicker text-[0.98rem] leading-none">{lead.kicker}</span>
              <span className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-soft/80 leading-none">
                Daily Edition
              </span>
            </span>
            {today && (
              <span
                className={cn(
                  'stamp daily-stamp flex-col gap-0.5 text-center leading-none',
                  today.result === 'won' ? 'text-kelly' : 'text-tomato'
                )}
              >
                <span className="text-[0.72rem] font-black uppercase tracking-[0.06em]">
                  {today.result === 'won' ? 'Solved' : 'Missed'}
                </span>
                {today.result === 'won' && today.guesses != null && (
                  <span className="numeral w-full border-t border-current/35 pt-0.5 text-[0.66rem] font-extrabold italic">
                    in {today.guesses}
                  </span>
                )}
              </span>
            )}
          </div>
          <div className="daily-rule relative" aria-hidden />

          <h2
            id="daily-heading"
            className="relative mt-2.5 font-display text-[clamp(1.9rem,6vw,2.45rem)] font-extrabold leading-[1.02] tracking-[-0.015em] [font-variation-settings:'SOFT'_50,'opsz'_144] lg:text-[2.15rem] short:mt-2 short:text-[1.85rem]"
          >
            {lead.headline}
          </h2>

          <WeekStrip history={history} todayKey={dailyDate} className="relative mt-3.5 short:mt-2.5" />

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
          {today && (
            <p className="relative mt-2 text-center text-[0.7rem] font-semibold text-ink-soft">
              Done for today · next edition at midnight
            </p>
          )}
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
