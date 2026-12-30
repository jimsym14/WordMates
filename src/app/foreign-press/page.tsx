'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Check, FileText, Headphones, Heart, Languages, SkipForward, X, Zap } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { LanguageArena } from '@/components/play/language-arena';
import { markStandaloneDailyChanged } from '@/lib/play/daily-status';
import {
  buildLanguageDeck,
  dailyLanguageDeck,
  isLanguageSkip,
  LANGUAGE_BY_CODE,
  LANGUAGE_RULES,
  LANGUAGE_TIERS,
  languageChoicesFor,
  languageRoundPoints,
  matchesLanguageName,
  type LanguageAnswerLog,
  type LanguageFormat,
  type LanguagePresentation,
  type LanguageTier,
} from '@/lib/play/language';
import { cn } from '@/lib/utils';

type Tab = 'daily' | 'endless';
const DAILY_KEY = 'wm:foreign-press-daily-v1';

interface DailySave {
  date: string;
  logs: LanguageAnswerLog[];
  done: boolean;
  claimed?: boolean;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function makeFpSeed() {
  return `fp-endless-${Date.now()}`;
}

export default function ForeignPressPage() {
  const router = useRouter();
  const rewards = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const today = useMemo(() => todayIso(), []);
  const dailyDeck = useMemo(() => dailyLanguageDeck(today), [today]);

  const [tab, setTab] = useState<Tab>('daily');
  const [presentation, setPresentation] = useState<LanguagePresentation>('radio');
  const [dailyIdx, setDailyIdx] = useState(0);
  const [dailyLogs, setDailyLogs] = useState<LanguageAnswerLog[]>([]);
  const [dailyHints, setDailyHints] = useState(0);
  const [dailyDone, setDailyDone] = useState(false);
  const dailyClaimedRef = useRef(false);

  const [tier, setTier] = useState<LanguageTier>('global');
  const [format, setFormat] = useState<LanguageFormat>('sentences');
  const [seed, setSeed] = useState(() => makeFpSeed());
  const [idx, setIdx] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hints, setHints] = useState(0);
  const [curRes, setCurRes] = useState<LanguageAnswerLog | null>(null);
  const endlessStatsRef = useRef<{ rounds: number; score: number; solved: number; claimedSeed: string | null }>({
    rounds: 0,
    score: 0,
    solved: 0,
    claimedSeed: null,
  });

  const saveDaily = useCallback(
    (logs: LanguageAnswerLog[], done: boolean, claimed = dailyClaimedRef.current) => {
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
    (logs: LanguageAnswerLog[]) => {
      if (dailyClaimedRef.current || logs.length < dailyDeck.length) return;
      dailyClaimedRef.current = true;
      saveDaily(logs, true, true);
      void rewards.claim({
        source: 'standalone',
        game: 'language',
        mode: 'daily',
        id: today,
        score: logs.reduce((s, r) => s + r.points, 0),
        rounds: logs.length,
        solved: logs.filter((l) => l.correct).length,
      });
    },
    [dailyDeck.length, rewards, saveDaily, today]
  );

  const claimEndlessIfNeeded = useCallback(() => {
    const st = endlessStatsRef.current;
    if (st.claimedSeed === seed || st.rounds <= 0 || (st.score <= 0 && st.solved <= 0)) return;
    st.claimedSeed = seed;
    void rewards.claim({
      source: 'standalone',
      game: 'language',
      mode: 'endless',
      id: seed,
      score: st.score,
      rounds: st.rounds,
      solved: st.solved,
    });
  }, [rewards, seed]);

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
        const qTier = params.get('tier');
        const qFmt = params.get('format');
        const qMode = params.get('mode');
        if (qTier === 'scripts' || qTier === 'global' || qTier === 'cousins' || qTier === 'deep') setTier(qTier);
        if (qFmt === 'sentences' || qFmt === 'words') setFormat(qFmt);
        if (qMode === 'radio' || qMode === 'print') setPresentation(qMode);
        if (qTab === 'endless') setTab('endless');
        else if (qTab === 'daily') setTab('daily');
        else if (savedDone) setTab('endless');
      } catch {
        if (savedDone) setTab('endless');
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [today, dailyDeck.length, claimDailyIfNeeded]);

  const dailyCard = dailyDeck[Math.min(dailyIdx, dailyDeck.length - 1)];
  const dailyNextAudio = dailyDeck[dailyIdx + 1]?.audioUrl ?? null;
  const dailyChoices = useMemo(
    () => (dailyCard ? languageChoicesFor(dailyCard.code, 'global', `foreign-daily:${today}`, dailyIdx, presentation) : []),
    [dailyCard, today, dailyIdx, presentation]
  );
  const currentDailyLog = dailyLogs[dailyIdx] ?? null;
  const dailyTotal = dailyLogs.reduce((s, r) => s + r.points, 0);

  const endlessDeck = useMemo(() => buildLanguageDeck(seed, tier, format, 36), [seed, tier, format]);
  const endlessCard = endlessDeck[idx % Math.max(1, endlessDeck.length)];
  const endlessNextAudio = endlessDeck[(idx + 1) % Math.max(1, endlessDeck.length)]?.audioUrl ?? null;
  const endlessChoices = useMemo(
    () => (endlessCard ? languageChoicesFor(endlessCard.code, tier, seed, idx, presentation) : []),
    [endlessCard, tier, seed, idx, presentation]
  );

  const handleDailyAnswer = (guess: string, elapsedMs: number) => {
    if (!dailyCard || currentDailyLog) return;
    const target = LANGUAGE_BY_CODE.get(dailyCard.code);
    if (!target) return;
    let dStreak = 0;
    for (let i = dailyLogs.length - 1; i >= 0; i--) {
      if (dailyLogs[i].correct) dStreak++;
      else break;
    }
    const skipped = isLanguageSkip(guess);
    const correct = !skipped && matchesLanguageName(guess, target);
    const pts = languageRoundPoints(correct, elapsedMs, dStreak, dailyHints, presentation);
    const pureEar = correct && presentation === 'radio' && dailyHints === 0;
    const log: LanguageAnswerLog = {
      code: dailyCard.code,
      guess,
      correct,
      hintsUsed: dailyHints,
      elapsedMs,
      points: pts,
      ...(skipped ? { skipped: true } : {}),
      ...(pureEar ? { pureEar: true } : {}),
    };
    const nextLogs = [...dailyLogs, log];
    setDailyLogs(nextLogs);
    saveDaily(nextLogs, nextLogs.length >= dailyDeck.length);
    playSound(correct ? 'success_green' : 'cancel');
    triggerHaptic(correct ? 'success' : 'warning');
  };

  const handleEndlessAnswer = (guess: string, elapsedMs: number) => {
    if (!endlessCard || curRes || hearts <= 0) return;
    const target = LANGUAGE_BY_CODE.get(endlessCard.code);
    if (!target) return;
    const skipped = isLanguageSkip(guess);
    const correct = !skipped && matchesLanguageName(guess, target);
    const pts = languageRoundPoints(correct, elapsedMs, streak, hints, presentation);
    const pureEar = correct && presentation === 'radio' && hints === 0;
    setCurRes({
      code: endlessCard.code,
      guess,
      correct,
      hintsUsed: hints,
      elapsedMs,
      points: pts,
      ...(skipped ? { skipped: true } : {}),
      ...(pureEar ? { pureEar: true } : {}),
    });
    endlessStatsRef.current.rounds += 1;
    if (correct) {
      endlessStatsRef.current.score += pts;
      endlessStatsRef.current.solved += 1;
      setScore((s) => s + pts);
      setStreak((st) => st + 1);
      playSound('success_green');
      triggerHaptic('success');
    } else {
      setStreak(0);
      setHearts((h) => Math.max(0, h - 1));
      playSound('cancel');
      triggerHaptic('warning');
    }
  };

  const resetEndless = (nextTier?: LanguageTier, nextFmt?: LanguageFormat) => {
    if (nextTier === tier || nextFmt === format) return;
    claimEndlessIfNeeded();
    endlessStatsRef.current = { rounds: 0, score: 0, solved: 0, claimedSeed: null };
    if (nextTier) setTier(nextTier);
    if (nextFmt) setFormat(nextFmt);
    setSeed(makeFpSeed());
    setIdx(0);
    setHearts(3);
    setScore(0);
    setStreak(0);
    setHints(0);
    setCurRes(null);
  };

  const dock = useMemo(
    () => ({
      title: tab === 'daily' ? 'Foreign Press · Daily' : 'Foreign Press · Endless',
      rules: LANGUAGE_RULES,
      helpId: 'language' as const,
      leaveLabel: 'Knowledge & Quizzes',
      onLeave: () => router.push('/games?tab=world'),
    }),
    [tab, router]
  );
  useGameDock(dock);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Foreign Press"
        onBack={() => router.push('/games?tab=world')}
        mode={{
          icon: Languages,
          label: tab === 'daily' ? 'Daily' : 'Endless',
          detail: `${presentation === 'radio' ? 'Radio' : 'Print'} · ${tab === 'daily' ? today : (LANGUAGE_TIERS.find((t) => t.id === tier)?.label ?? tier)}`,
        }}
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
                  active ? 'bg-pink text-on-pink' : 'text-ink-soft hover:text-ink'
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
          <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-pink px-2.5 py-0.5 text-[0.7rem] font-black text-on-pink">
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
                <p className="kicker text-pink-text">Daily Dispatches Complete</p>
                <p className="numeral mt-1 text-5xl font-black">{dailyTotal.toLocaleString()}</p>
                <p className="mt-1 text-xs font-bold text-ink-soft">
                  {dailyLogs.filter((l) => l.correct).length}/{dailyDeck.length} languages spotted
                </p>
                <ul className="mt-4 space-y-2 text-left">
                  {dailyLogs.map((log, i) => {
                    const lang = LANGUAGE_BY_CODE.get(log.code);
                    return (
                      <li
                        key={`${log.code}-${i}`}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-xl border-[1.5px] px-3 py-2 text-xs',
                          log.correct ? 'border-kelly bg-kelly/10' : 'border-tomato bg-tomato/10'
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-black">{lang?.name ?? log.code}</span>
                          {log.pureEar && (
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-ink bg-sun px-1.5 py-0.5 text-[0.6rem] font-black text-on-sun">
                              <Headphones className="h-2.5 w-2.5" /> Pure Ear
                            </span>
                          )}
                        </div>
                        {log.correct ? (
                          <Check className="h-4 w-4 text-kelly" strokeWidth={3} />
                        ) : log.skipped ? (
                          <SkipForward className="h-4 w-4 text-ink-soft" />
                        ) : (
                          <X className="h-4 w-4 text-tomato" strokeWidth={3} />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => setTab('endless')}
                className="btn-press h-12 w-full bg-pink text-base font-black text-on-pink [--press:4px]"
              >
                Play Endless 3-Hearts
              </button>
            </section>
          ) : (
            dailyCard && (
              <LanguageArena
                card={dailyCard}
                nextAudioUrl={dailyNextAudio}
                choices={dailyChoices}
                presentation={presentation}
                onTogglePresentation={(next) => setPresentation(next)}
                roundIndex={dailyIdx}
                totalRounds={dailyDeck.length}
                score={dailyTotal}
                hintsUsed={dailyHints}
                result={currentDailyLog}
                onUnlockHint={() => setDailyHints((h) => Math.min(2, h + 1))}
                onAnswer={handleDailyAnswer}
                onNext={() => {
                  if (dailyIdx + 1 >= dailyDeck.length) {
                    setDailyDone(true);
                    claimDailyIfNeeded(dailyLogs);
                  } else {
                    setDailyIdx((i) => i + 1);
                    setDailyHints(0);
                  }
                }}
                nextLabel={dailyIdx + 1 >= dailyDeck.length ? 'Finish' : 'Next'}
              />
            )
          )
        ) : (
          <div className="space-y-3">
            <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-1.5 pb-1">
              {LANGUAGE_TIERS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    resetEndless(t.id);
                  }}
                  className={cn(
                    'shrink-0 rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold',
                    tier === t.id ? 'bg-pink text-on-pink shadow-print-sm' : 'bg-card text-ink'
                  )}
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  resetEndless(undefined, format === 'sentences' ? 'words' : 'sentences');
                }}
                className="shrink-0 rounded-full border-[1.5px] border-ink bg-paper px-2.5 py-1 text-xs font-extrabold text-ink"
              >
                {format === 'sentences' ? 'Phrases' : 'Trios'}
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setPresentation((p) => (p === 'radio' ? 'print' : 'radio'));
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink bg-paper px-2.5 py-1 text-xs font-extrabold text-ink"
              >
                {presentation === 'radio' ? <Headphones className="h-3 w-3 text-pink-text" /> : <FileText className="h-3 w-3 text-cobalt-text" />}
                {presentation === 'radio' ? 'Radio' : 'Print'}
              </button>
            </div>

            {hearts <= 0 && !curRes ? (
              <section className="mx-auto mt-6 max-w-md rounded-2xl border-2 border-ink bg-card p-6 text-center shadow-print">
                <p className="kicker text-tomato-text">Out of hearts</p>
                <p className="numeral mt-1 text-5xl font-black">{score.toLocaleString()}</p>
                <p className="mt-1 text-xs font-bold text-ink-soft">Run ended on dispatch #{idx + 1}</p>
                <button
                  type="button"
                  onClick={() => resetEndless()}
                  className="btn-press mt-5 h-12 w-full bg-pink text-on-pink [--press:4px]"
                >
                  Play again
                </button>
              </section>
            ) : (
              endlessCard && (
                <LanguageArena
                  card={endlessCard}
                  nextAudioUrl={endlessNextAudio}
                  choices={endlessChoices}
                  presentation={presentation}
                  onTogglePresentation={(next) => setPresentation(next)}
                  roundIndex={idx}
                  totalRounds={null}
                  score={score}
                  streak={streak}
                  hintsUsed={hints}
                  result={curRes}
                  onUnlockHint={() => setHints((h) => Math.min(2, h + 1))}
                  onAnswer={handleEndlessAnswer}
                  onNext={() => {
                    if (hearts <= 0) {
                      claimEndlessIfNeeded();
                      setCurRes(null);
                      return;
                    }
                    if ((idx + 1) % endlessDeck.length === 0) setSeed(makeFpSeed());
                    setIdx((i) => i + 1);
                    setHints(0);
                    setCurRes(null);
                  }}
                  nextLabel={hearts <= 0 ? 'See score' : 'Next'}
                  topSlot={
                    <div className="flex items-center justify-center gap-1.5">
                      {[0, 1, 2].map((i) => (
                        <Heart
                          key={i}
                          className={cn(
                            'h-5 w-5 stroke-ink stroke-[2]',
                            i < hearts ? 'fill-tomato text-tomato' : 'fill-transparent text-ink/25'
                          )}
                        />
                      ))}
                    </div>
                  }
                />
              )
            )}
          </div>
        )}
      </main>
    </div>
  );
}
