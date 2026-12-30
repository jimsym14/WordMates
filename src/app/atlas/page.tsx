'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Check, Globe2, MapPin, Star, Zap } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { AtlasArena } from '@/components/play/atlas-arena';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { markStandaloneDailyChanged } from '@/lib/play/daily-status';
import {
  ATLAS_REGIONS,
  ATLAS_RULES,
  buildAtlasDeck,
  capitalChoicesFor,
  dailyAtlasDeck,
  evaluateAtlasCapital,
  evaluateAtlasSpot,
  poolForAtlasRegion,
  type AtlasCapitalRoundLog,
  type AtlasInputMode,
  type AtlasMode,
  type AtlasRegionFilter,
  type AtlasSpotRoundLog,
} from '@/lib/play/atlas';
import { cn } from '@/lib/utils';

type Tab = 'daily' | 'endless';

const DAILY_KEY = 'wm:atlas-daily-v1';

interface DailySave {
  date: string;
  spotLogs: AtlasSpotRoundLog[];
  done: boolean;
  total: number;
  claimed?: boolean;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function makeAtlasSeed() {
  return `atlas-endless-${Date.now()}`;
}

export default function AtlasPage() {
  const router = useRouter();
  const rewards = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const today = useMemo(() => todayIso(), []);
  const dailyDeck = useMemo(() => dailyAtlasDeck(today), [today]);

  const [tab, setTab] = useState<Tab>('daily');
  const [dailyIdx, setDailyIdx] = useState(0);
  const [dailyLogs, setDailyLogs] = useState<AtlasSpotRoundLog[]>([]);
  const [dailyDone, setDailyDone] = useState(false);
  const dailyClaimedRef = useRef(false);

  // Endless state
  const [mode, setMode] = useState<AtlasMode>('spot');
  const [inputMode, setInputMode] = useState<AtlasInputMode>('choices');
  const [region, setRegion] = useState<AtlasRegionFilter>('World');
  const [seed, setSeed] = useState(() => makeAtlasSeed());
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [spotRes, setSpotRes] = useState<AtlasSpotRoundLog | null>(null);
  const [capRes, setCapRes] = useState<AtlasCapitalRoundLog | null>(null);
  const endlessBatchRef = useRef({ batchNum: 1, rounds: 0, score: 0, solved: 0 });

  const lockScroll = !(tab === 'daily' && dailyDone);
  useScrollLock(lockScroll);

  const saveDaily = useCallback(
    (logs: AtlasSpotRoundLog[], done: boolean, claimed = dailyClaimedRef.current) => {
      try {
        const total = logs.reduce((s, r) => s + r.points, 0);
        const payload: DailySave = { date: today, spotLogs: logs, done, total, claimed };
        window.localStorage.setItem(DAILY_KEY, JSON.stringify(payload));
        if (done) markStandaloneDailyChanged();
      } catch {
        /* storage blocked */
      }
    },
    [today]
  );

  const claimDailyIfNeeded = useCallback(
    (logs: AtlasSpotRoundLog[]) => {
      if (dailyClaimedRef.current || logs.length < dailyDeck.length) return;
      dailyClaimedRef.current = true;
      saveDaily(logs, true, true);
      void rewards.claim({
        source: 'standalone',
        game: 'atlas',
        mode: 'daily',
        id: today,
        score: logs.reduce((s, r) => s + r.points, 0),
        rounds: logs.length,
        solved: logs.filter((l) => l.inside).length,
      });
    },
    [dailyDeck.length, rewards, saveDaily, today]
  );

  const flushEndlessBatch = useCallback(
    (suffix?: string) => {
      const b = endlessBatchRef.current;
      if (b.rounds <= 0 || (b.score <= 0 && b.solved <= 0)) {
        endlessBatchRef.current = { batchNum: suffix ? 1 : b.batchNum + 1, rounds: 0, score: 0, solved: 0 };
        return;
      }
      const id = suffix ? `${seed}-b${b.batchNum}-${suffix}` : `${seed}-b${b.batchNum}`;
      endlessBatchRef.current = { batchNum: suffix ? 1 : b.batchNum + 1, rounds: 0, score: 0, solved: 0 };
      void rewards.claim({
        source: 'standalone',
        game: 'atlas',
        mode: 'endless',
        id,
        score: b.score,
        rounds: b.rounds,
        solved: b.solved,
      });
    },
    [rewards, seed]
  );

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      let savedDone = false;
      try {
        const raw = window.localStorage.getItem(DAILY_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as DailySave;
          if (saved.date === today && Array.isArray(saved.spotLogs)) {
            dailyClaimedRef.current = Boolean(saved.claimed);
            setDailyLogs(saved.spotLogs);
            savedDone = Boolean(saved.done) || saved.spotLogs.length >= dailyDeck.length;
            setDailyDone(savedDone);
            setDailyIdx(Math.min(dailyDeck.length - 1, saved.spotLogs.length));
            if (saved.spotLogs.length >= dailyDeck.length && !saved.claimed) {
              claimDailyIfNeeded(saved.spotLogs);
            }
          }
        }
      } catch {
        /* storage blocked */
      }

      try {
        const params = new URLSearchParams(window.location.search);
        const qTab = params.get('tab');
        const qMode = params.get('mode');
        const qRegion = params.get('region');
        const qInput = params.get('input');
        if (qMode === 'spot' || qMode === 'capitals') setMode(qMode);
        if (qInput === 'choices' || qInput === 'type') setInputMode(qInput);
        if (qRegion && (ATLAS_REGIONS as readonly string[]).includes(qRegion)) {
          setRegion(qRegion as AtlasRegionFilter);
        }
        if (qTab === 'endless') setTab('endless');
        else if (qTab === 'daily') setTab('daily');
        else if (savedDone) setTab('endless');
      } catch {
        if (savedDone) setTab('endless');
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [today, dailyDeck.length, claimDailyIfNeeded]);

  const endlessPool = useMemo(() => poolForAtlasRegion(region), [region]);
  const endlessDeck = useMemo(
    () => buildAtlasDeck(seed, region, Math.max(10, endlessPool.length)),
    [seed, region, endlessPool.length]
  );
  const endlessCountry = endlessDeck[idx % Math.max(1, endlessDeck.length)];
  const endlessChoices = useMemo(
    () => (endlessCountry && mode === 'capitals' ? capitalChoicesFor(endlessCountry, seed, idx) : []),
    [endlessCountry, mode, seed, idx]
  );

  const dailyCountry = dailyDeck[Math.min(dailyIdx, dailyDeck.length - 1)];
  const currentDailyLog = dailyLogs[dailyIdx] ?? null;
  const dailyTotal = dailyLogs.reduce((s, r) => s + r.points, 0);
  const dailyCapHits = dailyLogs.filter((r) => r.capitalHit).length;

  const handleDailyLock = (lat: number, lon: number) => {
    if (!dailyCountry || currentDailyLog) return;
    const ev = evaluateAtlasSpot(lat, lon, dailyCountry);
    const nextLogs = [...dailyLogs, ev];
    setDailyLogs(nextLogs);
    const doneNow = nextLogs.length >= dailyDeck.length;
    saveDaily(nextLogs, doneNow);
    playSound(ev.capitalHit ? 'ready' : ev.inside ? 'success_green' : 'cancel');
    triggerHaptic(ev.inside ? 'success' : 'light');
  };

  const handleDailyNext = () => {
    if (dailyIdx + 1 >= dailyDeck.length) {
      setDailyDone(true);
      claimDailyIfNeeded(dailyLogs);
    } else {
      setDailyIdx((i) => i + 1);
    }
  };

  const handleEndlessSpot = (lat: number, lon: number) => {
    if (!endlessCountry || spotRes) return;
    const ev = evaluateAtlasSpot(lat, lon, endlessCountry);
    setSpotRes(ev);
    setScore((s) => s + ev.points);
    setStreak((st) => (ev.inside ? st + 1 : 0));
    endlessBatchRef.current.rounds += 1;
    endlessBatchRef.current.score += ev.points;
    if (ev.inside) endlessBatchRef.current.solved += 1;
    if (endlessBatchRef.current.rounds >= 5) flushEndlessBatch();
    playSound(ev.capitalHit ? 'ready' : ev.inside ? 'success_green' : 'cancel');
    triggerHaptic(ev.inside ? 'success' : 'light');
  };

  const handleEndlessCapital = (guess: string, elapsedMs: number) => {
    if (!endlessCountry || capRes) return;
    const ev = evaluateAtlasCapital(guess, endlessCountry, inputMode, elapsedMs, streak);
    setCapRes(ev);
    setScore((s) => s + ev.points);
    setStreak((st) => (ev.correct ? st + 1 : 0));
    endlessBatchRef.current.rounds += 1;
    endlessBatchRef.current.score += ev.points;
    if (ev.correct) endlessBatchRef.current.solved += 1;
    if (endlessBatchRef.current.rounds >= 5) flushEndlessBatch();
    playSound(ev.correct ? 'success_green' : 'cancel');
    triggerHaptic(ev.correct ? 'success' : 'warning');
  };

  const resetEndless = (nextRegion?: AtlasRegionFilter, nextMode?: AtlasMode) => {
    if (nextRegion === region || nextMode === mode) return;
    if (endlessBatchRef.current.rounds > 0 && (endlessBatchRef.current.score > 0 || endlessBatchRef.current.solved > 0)) {
      flushEndlessBatch('end');
    } else {
      endlessBatchRef.current = { batchNum: 1, rounds: 0, score: 0, solved: 0 };
    }
    if (nextRegion) setRegion(nextRegion);
    if (nextMode) setMode(nextMode);
    setSeed(makeAtlasSeed());
    setIdx(0);
    setScore(0);
    setStreak(0);
    setSpotRes(null);
    setCapRes(null);
  };

  const dock = useMemo(
    () => ({
      title: tab === 'daily' ? 'Atlas Spin · Daily' : `Atlas Spin · ${mode === 'spot' ? 'Spot' : 'Capitals'}`,
      rules: ATLAS_RULES,
      helpId: 'atlas' as const,
      leaveLabel: 'Knowledge & Quizzes',
      onLeave: () => router.push('/games?tab=world'),
    }),
    [tab, mode, router]
  );
  useGameDock(dock);

  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-2xl flex-col px-4',
        lockScroll
          ? 'h-[var(--app-h,100dvh)] overflow-hidden overscroll-none pb-[max(env(safe-area-inset-bottom),0.5rem)]'
          : 'min-h-[100dvh] pb-safe'
      )}
    >
      <GameBanner
        className="shrink-0 px-0"
        title="Atlas Spin"
        onBack={() => router.push('/games?tab=world')}
        mode={{
          icon: Globe2,
          label: tab === 'daily' ? 'Daily' : mode === 'spot' ? 'Spot' : 'Capitals',
          detail: tab === 'daily' ? today : region,
        }}
      />

      {/* Once today's Daily is complete, hide the big tab bar & show only a compact recap pill */}
      {!dailyDone ? (
        <div className="mx-auto mt-2 grid w-full max-w-xs shrink-0 grid-cols-2 rounded-full border-2 border-ink bg-card p-1 shadow-print-sm">
          {(
            [
              { id: 'daily' as const, label: 'Daily', Icon: Calendar },
              { id: 'endless' as const, label: 'Endless', Icon: Zap },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                aria-pressed={active}
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setTab(id);
                }}
                className={cn(
                  'inline-flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-black transition-colors',
                  active ? 'bg-cobalt text-on-cobalt' : 'text-ink-soft hover:text-ink'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-1.5 flex shrink-0 items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-cobalt px-2.5 py-0.5 text-[0.7rem] font-black text-on-cobalt">
            <Zap className="h-3 w-3" /> Endless
          </span>
          <button
            type="button"
            onClick={() => {
              playSound('click_pallo');
              setTab(tab === 'daily' ? 'endless' : 'daily');
            }}
            className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink/40 bg-card px-2.5 py-0.5 text-[0.7rem] font-bold text-ink-soft hover:border-ink hover:text-ink"
          >
            {tab === 'daily' ? 'Back to Endless' : (
              <>
                <Check className="h-3 w-3 text-kelly" strokeWidth={3} /> Daily Recap
              </>
            )}
          </button>
        </div>
      )}

      <main className={cn('mt-2 flex min-h-0 flex-1 flex-col', lockScroll && 'overflow-hidden')}>
        {tab === 'daily' ? (
          dailyDone ? (
            <section className="mx-auto mt-4 w-full max-w-md space-y-4 pb-8 text-center">
              <div className="sheet board-paper rounded-2xl border-2 border-ink bg-card p-5 shadow-print">
                <p className="kicker text-cobalt-text">Daily Globe Complete</p>
                <p className="numeral mt-1 text-5xl font-black">{dailyTotal.toLocaleString()}</p>
                <p className="mt-1 text-xs font-bold text-ink-soft">
                  {dailyLogs.filter((l) => l.inside).length}/{dailyDeck.length} inside borders
                  {dailyCapHits > 0 ? ` · ★ ${dailyCapHits} capital ${dailyCapHits === 1 ? 'hit' : 'hits'}` : ''}
                </p>

                <ul className="mt-4 space-y-1.5 text-left">
                  {dailyLogs.map((log, i) => {
                    const c = dailyDeck[i];
                    return (
                      <li
                        key={log.code}
                        className={cn(
                          'flex items-center justify-between rounded-lg border-[1.5px] px-3 py-2 text-xs font-extrabold',
                          log.inside ? 'border-kelly bg-kelly/10' : 'border-tomato bg-tomato/10'
                        )}
                      >
                        <span className="flex items-center gap-1.5">
                          <span>{c?.name ?? log.code}</span>
                          {log.capitalHit && <Star className="h-3.5 w-3.5 fill-sun text-ink" />}
                        </span>
                        <span className="numeral">
                          {log.inside ? `On target +${log.points}` : `${log.borderKm.toLocaleString()} km · +${log.points}`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => setTab('endless')}
                className="btn-press h-12 w-full bg-cobalt text-base font-black text-on-cobalt [--press:4px]"
              >
                Keep spinning in Endless
              </button>
            </section>
          ) : (
            dailyCountry && (
              <AtlasArena
                mode="spot"
                region="World"
                country={dailyCountry}
                roundIndex={dailyIdx}
                totalRounds={dailyDeck.length}
                score={dailyTotal}
                spotResult={currentDailyLog}
                onLockSpot={handleDailyLock}
                onNext={handleDailyNext}
                nextLabel={dailyIdx + 1 >= dailyDeck.length ? 'Finish' : 'Next stop'}
              />
            )
          )
        ) : (
          <div className="flex h-full min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
            {/* Compact single-row controls so the globe stays huge & rock-solid with zero scroll */}
            <div className="mx-auto flex w-full max-w-lg shrink-0 items-center justify-between gap-1.5">
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    resetEndless(undefined, 'spot');
                  }}
                  className={cn(
                    'inline-flex h-7 items-center gap-1 rounded-full border-[1.5px] border-ink px-2.5 text-[0.7rem] font-black',
                    mode === 'spot' ? 'bg-cobalt text-on-cobalt' : 'bg-card text-ink'
                  )}
                >
                  <MapPin className="h-3 w-3" /> Spot
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    resetEndless(undefined, 'capitals');
                  }}
                  className={cn(
                    'inline-flex h-7 items-center gap-1 rounded-full border-[1.5px] border-ink px-2.5 text-[0.7rem] font-black',
                    mode === 'capitals' ? 'bg-sun text-on-sun' : 'bg-card text-ink'
                  )}
                >
                  <Star className="h-3 w-3" /> Capitals
                </button>
                {mode === 'capitals' && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setInputMode((m) => (m === 'choices' ? 'type' : 'choices'));
                    }}
                    className="inline-flex h-7 items-center rounded-full border-[1.5px] border-ink bg-paper px-2 text-[0.68rem] font-extrabold text-ink"
                  >
                    {inputMode === 'choices' ? '4 Pick' : 'Type'}
                  </button>
                )}
              </div>

              <select
                aria-label="Filter region"
                value={region}
                onChange={(e) => {
                  playSound('click_pallo');
                  resetEndless(e.target.value as AtlasRegionFilter);
                }}
                className="h-7 max-w-[7.5rem] rounded-full border-[1.5px] border-ink bg-card px-2 text-[0.7rem] font-extrabold text-ink outline-none"
              >
                {ATLAS_REGIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </div>

            {endlessCountry && (
              <div className="min-h-0 flex-1 overflow-hidden">
                <AtlasArena
                  mode={mode}
                  inputMode={inputMode}
                  region={region}
                  country={endlessCountry}
                  choices={endlessChoices}
                  roundIndex={idx}
                  totalRounds={null}
                  score={score}
                  streak={streak}
                  spotResult={spotRes}
                  capitalResult={capRes}
                  onLockSpot={handleEndlessSpot}
                  onAnswerCapital={handleEndlessCapital}
                  onNext={() => {
                    if ((idx + 1) % endlessDeck.length === 0) setSeed(makeAtlasSeed());
                    setIdx((i) => i + 1);
                    setSpotRes(null);
                    setCapRes(null);
                  }}
                  nextLabel="Next"
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
