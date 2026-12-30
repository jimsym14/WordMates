'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, BookOpen, Calendar, X, Zap } from 'lucide-react';
import { markStandaloneDailyChanged } from '@/lib/play/daily-status';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { EtymologyArena } from '@/components/play/etymology-arena';
import {
  buildEtymologyDeck,
  dailyEtymologyDeck,
  ETYMOLOGY_BY_ID,
  ETYMOLOGY_RULES,
  ETYMOLOGY_CATEGORIES,
  evaluateEtymologyAnswer,
  type EtymologyAnswerLog,
  type EtymologyCategory,
  type EtymologyInputMode,
} from '@/lib/play/etymology';
import { cn } from '@/lib/utils';

type Tab = 'daily' | 'endless';
const DAILY_KEY = 'wm:rootline-daily-v1';

interface DailySave {
  date: string;
  logs: EtymologyAnswerLog[];
  done: boolean;
  claimed?: boolean;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function makeRootlineSeed() {
  return `rootline-endless-${Date.now()}`;
}

export default function RootlinePage() {
  const router = useRouter();
  const rewards = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const today = useMemo(() => todayIso(), []);
  const dailyDeck = useMemo(() => dailyEtymologyDeck(today), [today]);

  const [tab, setTab] = useState<Tab>('daily');
  const [dailyIdx, setDailyIdx] = useState(0);
  const [dailyLogs, setDailyLogs] = useState<EtymologyAnswerLog[]>([]);
  const [dailyHint, setDailyHint] = useState(false);
  const [dailyDone, setDailyDone] = useState(false);
  const dailyClaimedRef = useRef(false);

  const [category, setCategory] = useState<EtymologyCategory>('All Origins');
  const [inputMode, setInputMode] = useState<EtymologyInputMode>('choices');
  const [seed, setSeed] = useState(() => makeRootlineSeed());
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hint, setHint] = useState(false);
  const [curRes, setCurRes] = useState<EtymologyAnswerLog | null>(null);
  const endlessBatchRef = useRef({ batchNum: 1, rounds: 0, score: 0, solved: 0 });

  const saveDaily = useCallback(
    (logs: EtymologyAnswerLog[], done: boolean, claimed = dailyClaimedRef.current) => {
      try {
        window.localStorage.setItem(DAILY_KEY, JSON.stringify({ date: today, logs, done, claimed }));
        if (done) markStandaloneDailyChanged();
      } catch {
        /* storage blocked */
      }
    },
    [today]
  );

  const claimDailyIfNeeded = useCallback(
    (logs: EtymologyAnswerLog[]) => {
      if (dailyClaimedRef.current || logs.length < dailyDeck.length) return;
      dailyClaimedRef.current = true;
      saveDaily(logs, true, true);
      void rewards.claim({
        source: 'standalone',
        game: 'etymology',
        mode: 'daily',
        id: today,
        score: logs.reduce((s, r) => s + r.points, 0),
        rounds: logs.length,
        solved: logs.filter((l) => l.correct).length,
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
        game: 'etymology',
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
          if (saved.date === today && Array.isArray(saved.logs)) {
            dailyClaimedRef.current = Boolean(saved.claimed);
            setDailyLogs(saved.logs);
            savedDone = Boolean(saved.done) || saved.logs.length >= dailyDeck.length;
            setDailyDone(savedDone);
            setDailyIdx(Math.min(dailyDeck.length - 1, saved.logs.length));
            if (saved.logs.length >= dailyDeck.length && !saved.claimed) {
              claimDailyIfNeeded(saved.logs);
            }
          }
        }
      } catch {
        /* storage blocked */
      }
      try {
        const params = new URLSearchParams(window.location.search);
        const qTab = params.get('tab');
        const qCat = params.get('category');
        const qInput = params.get('input');
        if (qCat && (ETYMOLOGY_CATEGORIES as readonly string[]).includes(qCat)) setCategory(qCat as EtymologyCategory);
        if (qInput === 'choices' || qInput === 'type') setInputMode(qInput);
        if (qTab === 'endless') setTab('endless');
        else if (qTab === 'daily') setTab('daily');
        else if (savedDone) setTab('endless');
      } catch {
        if (savedDone) setTab('endless');
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [today, dailyDeck.length, claimDailyIfNeeded]);

  const endlessDeck = useMemo(() => buildEtymologyDeck(seed, category, ETYMOLOGY_BY_ID.size), [seed, category]);
  const endlessQ = endlessDeck[idx % Math.max(1, endlessDeck.length)];

  const dailyQ = dailyDeck[Math.min(dailyIdx, dailyDeck.length - 1)];
  const currentDailyLog = dailyLogs[dailyIdx] ?? null;
  const dailyTotal = dailyLogs.reduce((s, r) => s + r.points, 0);

  const handleDailyAnswer = (guess: string, elapsedMs: number) => {
    if (!dailyQ || currentDailyLog) return;
    let dStreak = 0;
    for (let i = dailyLogs.length - 1; i >= 0; i--) {
      if (dailyLogs[i].correct) dStreak++;
      else break;
    }
    const ev = evaluateEtymologyAnswer(dailyQ, guess, elapsedMs, dStreak, dailyHint, 'choices');
    const nextLogs = [...dailyLogs, ev];
    setDailyLogs(nextLogs);
    saveDaily(nextLogs, nextLogs.length >= dailyDeck.length);
    playSound(ev.correct ? 'success_green' : 'cancel');
    triggerHaptic(ev.correct ? 'success' : 'warning');
  };

  const handleEndlessAnswer = (guess: string, elapsedMs: number) => {
    if (!endlessQ || curRes) return;
    const ev = evaluateEtymologyAnswer(endlessQ, guess, elapsedMs, streak, hint, inputMode);
    setCurRes(ev);
    setScore((s) => s + ev.points);
    setStreak((st) => (ev.correct ? st + 1 : 0));
    endlessBatchRef.current.rounds += 1;
    endlessBatchRef.current.score += ev.points;
    if (ev.correct) endlessBatchRef.current.solved += 1;
    if (endlessBatchRef.current.rounds >= 5) flushEndlessBatch();
    playSound(ev.correct ? 'success_green' : 'cancel');
    triggerHaptic(ev.correct ? 'success' : 'warning');
  };

  const dock = useMemo(
    () => ({
      title: tab === 'daily' ? 'Rootline · Daily Folio' : `Rootline · ${category}`,
      rules: ETYMOLOGY_RULES,
      helpId: 'etymology' as const,
      leaveLabel: 'Knowledge & Quizzes',
      onLeave: () => router.push('/games?tab=world'),
    }),
    [tab, category, router]
  );
  useGameDock(dock);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Rootline"
        onBack={() => router.push('/games?tab=world')}
        mode={{ icon: BookOpen, label: tab === 'daily' ? 'Daily' : 'Endless', detail: tab === 'daily' ? today : category }}
      />

      {!dailyDone ? (
        <div className="mx-auto mt-3 grid w-full max-w-xs grid-cols-2 rounded-full border-2 border-ink bg-card p-1 shadow-print-sm">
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
                  'inline-flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-black transition-colors',
                  active ? 'bg-sun text-on-sun' : 'text-ink-soft hover:text-ink'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun px-2.5 py-0.5 text-[0.7rem] font-black text-on-sun">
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

      <main className="mt-3 flex-1">
        {tab === 'daily' ? (
          dailyDone ? (
            <section className="mx-auto mt-4 max-w-md space-y-4 text-center">
              <div className="sheet board-paper rounded-2xl border-2 border-ink bg-card p-5 shadow-print">
                <p className="kicker text-sun-text">Daily Folio Complete</p>
                <p className="numeral mt-1 text-5xl font-black">{dailyTotal.toLocaleString()}</p>
                <p className="mt-1 text-xs font-bold text-ink-soft">
                  {dailyLogs.filter((l) => l.correct).length}/{dailyDeck.length} origins cracked
                </p>
                <ul className="mt-4 space-y-2 text-left">
                  {dailyLogs.map((log, i) => {
                    const entry = ETYMOLOGY_BY_ID.get(log.entryId);
                    return (
                      <li
                        key={`${log.entryId}-${i}`}
                        className={cn(
                          'flex items-start justify-between gap-2 rounded-xl border-[1.5px] p-2.5 text-xs',
                          log.correct ? 'border-kelly bg-kelly/10' : 'border-tomato bg-tomato/10'
                        )}
                      >
                        <div className="min-w-0">
                          <p className="font-display font-black text-ink">
                            {entry?.word} · <span className="text-cobalt">{entry?.nativeScript}</span>
                          </p>
                          <p className="mt-0.5 text-ink-soft">{entry?.originLang}: “{entry?.literalMeaning}”</p>
                        </div>
                        {log.correct ? (
                          <Check className="h-4 w-4 shrink-0 text-kelly" strokeWidth={3} />
                        ) : (
                          <X className="h-4 w-4 shrink-0 text-tomato" strokeWidth={3} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => setTab('endless')}
                className="btn-press h-12 w-full bg-sun text-base font-black text-on-sun [--press:4px]"
              >
                Explore more origins
              </button>
            </section>
          ) : (
            dailyQ && (
              <EtymologyArena
                question={dailyQ}
                roundIndex={dailyIdx}
                totalRounds={dailyDeck.length}
                score={dailyTotal}
                hintUsed={dailyHint}
                result={currentDailyLog}
                onUseHint={() => setDailyHint(true)}
                onAnswer={handleDailyAnswer}
                onNext={() => {
                  if (dailyIdx + 1 >= dailyDeck.length) {
                    setDailyDone(true);
                    claimDailyIfNeeded(dailyLogs);
                  } else {
                    setDailyIdx((i) => i + 1);
                    setDailyHint(false);
                  }
                }}
                nextLabel={dailyIdx + 1 >= dailyDeck.length ? 'Finish' : 'Next'}
              />
            )
          )
        ) : (
          <div className="space-y-3">
            <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-1.5 pb-1">
              {ETYMOLOGY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    if (cat === category) return;
                    if (endlessBatchRef.current.rounds > 0 && (endlessBatchRef.current.score > 0 || endlessBatchRef.current.solved > 0)) {
                      flushEndlessBatch('end');
                    } else {
                      endlessBatchRef.current = { batchNum: 1, rounds: 0, score: 0, solved: 0 };
                    }
                    setCategory(cat);
                    setScore(0);
                    setStreak(0);
                    setSeed(makeRootlineSeed());
                    setIdx(0);
                    setCurRes(null);
                    setHint(false);
                  }}
                  className={cn(
                    'shrink-0 rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold',
                    category === cat ? 'bg-sun text-on-sun shadow-print-sm' : 'bg-card text-ink'
                  )}
                >
                  {cat}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setInputMode((m) => (m === 'choices' ? 'type' : 'choices'));
                }}
                className="shrink-0 rounded-full border-[1.5px] border-ink bg-paper px-2.5 py-1 text-xs font-extrabold text-ink"
              >
                {inputMode === 'choices' ? 'Choices' : 'Blanks'}
              </button>
            </div>

            {endlessQ && (
              <EtymologyArena
                question={endlessQ}
                inputMode={inputMode}
                roundIndex={idx}
                totalRounds={null}
                score={score}
                streak={streak}
                hintUsed={hint}
                result={curRes}
                onUseHint={() => setHint(true)}
                onAnswer={handleEndlessAnswer}
                onNext={() => {
                  if ((idx + 1) % endlessDeck.length === 0) setSeed(makeRootlineSeed());
                  setIdx((i) => i + 1);
                  setCurRes(null);
                  setHint(false);
                }}
                nextLabel="Next"
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
