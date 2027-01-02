'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import {
  BookMarked,
  BookOpenText,
  Calendar,
  Check,
  Flame,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
  X,
  Zap,
} from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { PhrasebookArena } from '@/components/play/phrasebook-arena';
import { DifficultyCrest, InkBurst, PhraseMascot } from '@/components/play/phrasebook-art';
import { markStandaloneDailyChanged } from '@/lib/play/daily-status';
import {
  buildPhrasebookDeck,
  dailyPhrasebookDeck,
  evaluatePhrasebookAnswer,
  PHRASEBOOK_BY_ID,
  PHRASEBOOK_FOCUS_OPTIONS,
  PHRASEBOOK_LANGUAGES,
  PHRASEBOOK_RULES,
  PHRASEBOOK_TIERS,
  phrasebookAudioUrl,
  type PhrasebookAnswerLog,
  type PhraseExercise,
  type PhraseFocus,
  type PhraseLangFilter,
  type PhraseTier,
} from '@/lib/play/phrasebook';
import {
  recordPhrasebookLessonDone,
  recordPhrasebookResult,
  usePhrasebookProgress,
} from '@/lib/play/phrasebook-progress';
import { cn } from '@/lib/utils';

type Tab = 'daily' | 'practice' | 'wordbook';
const DAILY_KEY = 'wm:phrasebook-daily-v1';

interface DailySave {
  date: string;
  lang: PhraseLangFilter;
  logs: PhrasebookAnswerLog[];
  done: boolean;
  claimed?: boolean;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function makePracticeSeed(): string {
  return `pb-practice-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function playQuickAudio(url: string) {
  if (typeof window === 'undefined') return;
  try {
    const a = new Audio(url);
    void a.play().catch(() => {});
  } catch {
    /* ignore */
  }
}

export default function PhrasebookPage() {
  const router = useRouter();
  const rewards = useRewards();
  const { playSound, playCue } = useSound();
  const reduce = useReducedMotion();
  const progress = usePhrasebookProgress();
  const today = useMemo(() => todayIso(), []);

  const [tab, setTab] = useState<Tab>('daily');
  const [dailyLang, setDailyLang] = useState<PhraseLangFilter>('both');
  const dailyDeck = useMemo(() => dailyPhrasebookDeck(today, dailyLang), [today, dailyLang]);

  const [dailyIdx, setDailyIdx] = useState(0);
  const [dailyLogs, setDailyLogs] = useState<PhrasebookAnswerLog[]>([]);
  const [dailyHint, setDailyHint] = useState(false);
  const [dailyDone, setDailyDone] = useState(false);
  const dailyClaimedRef = useRef(false);

  // Practice Studio state
  const [pLang, setPLang] = useState<PhraseLangFilter>('both');
  const [pTier, setPTier] = useState<PhraseTier>('starter');
  const [pFocus, setPFocus] = useState<PhraseFocus>('all');
  const [pSeed, setPSeed] = useState(() => makePracticeSeed());
  const [reviewIds, setReviewIds] = useState<string[] | null>(null);
  const [pIdx, setPIdx] = useState(0);
  const [pLogs, setPLogs] = useState<PhrasebookAnswerLog[]>([]);
  const [pHint, setPHint] = useState(false);
  const [pDone, setPDone] = useState(false);
  const practiceClaimedRef = useRef<string | null>(null);

  // Wordbook filter
  const [wbFilter, setWbFilter] = useState<PhraseLangFilter>('both');

  const saveDaily = useCallback(
    (lang: PhraseLangFilter, logs: PhrasebookAnswerLog[], done: boolean, claimed = dailyClaimedRef.current) => {
      try {
        window.localStorage.setItem(DAILY_KEY, JSON.stringify({ date: today, lang, logs, done, claimed }));
        if (done) markStandaloneDailyChanged();
      } catch {
        /* storage blocked */
      }
    },
    [today]
  );

  const claimDailyIfNeeded = useCallback(
    (logs: PhrasebookAnswerLog[]) => {
      if (dailyClaimedRef.current || logs.length < dailyDeck.length) return;
      dailyClaimedRef.current = true;
      saveDaily(dailyLang, logs, true, true);
      recordPhrasebookLessonDone();
      const perfect = logs.every((l) => l.correct);
      playCue({ kind: 'lessonFanfare', perfect });
      void rewards.claim({
        source: 'standalone',
        game: 'phrasebook',
        mode: 'daily',
        id: `${today}-${dailyLang}`,
        score: logs.reduce((s, r) => s + r.points, 0),
        rounds: logs.length,
        solved: logs.filter((l) => l.correct).length,
      });
    },
    [dailyDeck.length, dailyLang, playCue, rewards, saveDaily, today]
  );

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      let savedDone = false;
      try {
        const params = new URLSearchParams(window.location.search);
        const qTab = params.get('tab');
        const qLang = params.get('lang');
        const requestedLang: PhraseLangFilter | null =
          qLang === 'el' || qLang === 'es' || qLang === 'both' ? qLang : null;
        if (requestedLang) {
          setDailyLang(requestedLang);
          setPLang(requestedLang);
        }

        const raw = window.localStorage.getItem(DAILY_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as DailySave;
          if (saved.date === today && Array.isArray(saved.logs) && (!requestedLang || saved.lang === requestedLang)) {
            dailyClaimedRef.current = Boolean(saved.claimed);
            setDailyLang(saved.lang ?? 'both');
            setDailyLogs(saved.logs);
            savedDone = Boolean(saved.done) || saved.logs.length >= 6;
            setDailyDone(savedDone);
            setDailyIdx(Math.min(5, saved.logs.length));
          }
        }

        if (qTab === 'practice') setTab('practice');
        else if (qTab === 'wordbook') setTab('wordbook');
        else if (qTab === 'daily') setTab('daily');
        else if (savedDone) setTab('practice');
      } catch {
        /* ignore */
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [today]);

  const practiceDeck: PhraseExercise[] = useMemo(() => {
    if (reviewIds && reviewIds.length > 0) {
      return reviewIds
        .map((id) => PHRASEBOOK_BY_ID.get(id))
        .filter((e): e is PhraseExercise => Boolean(e));
    }
    return buildPhrasebookDeck(pSeed, pLang, pTier, pFocus, 6);
  }, [reviewIds, pSeed, pLang, pTier, pFocus]);

  const streakFromLogs = (logs: PhrasebookAnswerLog[]) => {
    let st = 0;
    for (let i = logs.length - 1; i >= 0; i--) {
      if (logs[i].correct) st++;
      else break;
    }
    return st;
  };

  const bestStreakFromLogs = (logs: PhrasebookAnswerLog[]) => {
    let best = 0;
    let cur = 0;
    for (const l of logs) {
      if (l.correct) {
        cur++;
        if (cur > best) best = cur;
      } else {
        cur = 0;
      }
    }
    return best;
  };

  const dailyCard = dailyDeck[Math.min(dailyIdx, Math.max(0, dailyDeck.length - 1))];
  const dailyNextAudio = dailyDeck[dailyIdx + 1] ? phrasebookAudioUrl(dailyDeck[dailyIdx + 1].id) : null;
  const currentDailyLog = dailyLogs[dailyIdx] ?? null;
  const dailyTotal = dailyLogs.reduce((s, r) => s + r.points, 0);
  const dailyStreak = streakFromLogs(dailyLogs);

  const practiceCard = practiceDeck[Math.min(pIdx, Math.max(0, practiceDeck.length - 1))];
  const practiceNextAudio = practiceDeck[pIdx + 1] ? phrasebookAudioUrl(practiceDeck[pIdx + 1].id) : null;
  const currentPracticeLog = pLogs[pIdx] ?? null;
  const practiceTotal = pLogs.reduce((s, r) => s + r.points, 0);
  const practiceStreak = streakFromLogs(pLogs);

  const handleDailyAnswer = (guess: string, elapsedMs: number) => {
    if (!dailyCard || currentDailyLog) return;
    const log = evaluatePhrasebookAnswer(dailyCard, guess, elapsedMs, dailyStreak, dailyHint);
    const nextLogs = [...dailyLogs, log];
    setDailyLogs(nextLogs);
    recordPhrasebookResult(dailyCard, log.correct);
    saveDaily(dailyLang, nextLogs, nextLogs.length >= dailyDeck.length);
  };

  const handlePracticeAnswer = (guess: string, elapsedMs: number) => {
    if (!practiceCard || currentPracticeLog) return;
    const log = evaluatePhrasebookAnswer(practiceCard, guess, elapsedMs, practiceStreak, pHint);
    const nextLogs = [...pLogs, log];
    setPLogs(nextLogs);
    recordPhrasebookResult(practiceCard, log.correct);
  };

  const finishPracticeLesson = useCallback(
    (logs: PhrasebookAnswerLog[]) => {
      setPDone(true);
      recordPhrasebookLessonDone();
      const perfect = logs.length > 0 && logs.every((l) => l.correct);
      playCue({ kind: 'lessonFanfare', perfect });
      if (practiceClaimedRef.current !== pSeed && !reviewIds) {
        practiceClaimedRef.current = pSeed;
        void rewards.claim({
          source: 'standalone',
          game: 'phrasebook',
          mode: 'endless',
          id: pSeed,
          score: logs.reduce((s, r) => s + r.points, 0),
          rounds: logs.length,
          solved: logs.filter((l) => l.correct).length,
        });
      }
    },
    [pSeed, playCue, reviewIds, rewards]
  );

  const restartPractice = (opts?: { lang?: PhraseLangFilter; tier?: PhraseTier; focus?: PhraseFocus; review?: string[] }) => {
    if (opts?.lang) setPLang(opts.lang);
    if (opts?.tier) setPTier(opts.tier);
    if (opts?.focus) setPFocus(opts.focus);
    setReviewIds(opts?.review ?? null);
    setPSeed(makePracticeSeed());
    setPIdx(0);
    setPLogs([]);
    setPHint(false);
    setPDone(false);
  };

  const wordbookList = useMemo(() => {
    return Object.values(progress.words)
      .filter((w) => wbFilter === 'both' || w.lang === wbFilter)
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  }, [progress.words, wbFilter]);

  const elMastered = useMemo(
    () => Object.values(progress.words).filter((w) => w.lang === 'el' && w.mastery >= 1).length,
    [progress.words]
  );
  const esMastered = useMemo(
    () => Object.values(progress.words).filter((w) => w.lang === 'es' && w.mastery >= 1).length,
    [progress.words]
  );

  const dock = useMemo(
    () => ({
      title: `Phrasebook · ${tab === 'daily' ? 'Daily' : tab === 'practice' ? 'Practice' : 'Wordbook'}`,
      rules: PHRASEBOOK_RULES,
      helpId: 'phrasebook' as const,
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
        title="Phrasebook"
        onBack={() => router.push('/games?tab=world')}
        mode={{
          icon: BookOpenText,
          label: tab === 'daily' ? 'Daily 6' : tab === 'practice' ? 'Practice' : 'Wordbook',
          detail: progress.streakDays > 0 ? `${progress.streakDays}d streak` : 'Greek & Spanish',
        }}
      />

      {/* 3-Tab Switcher */}
      <div className="mx-auto mt-3 grid w-full max-w-sm grid-cols-3 rounded-full border-2 border-ink bg-card p-1 shadow-print-sm">
        {(
          [
            { id: 'daily' as const, label: 'Daily', Icon: Calendar },
            { id: 'practice' as const, label: 'Practice', Icon: Zap },
            { id: 'wordbook' as const, label: 'Wordbook', Icon: BookMarked },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                playSound('click_pallo');
                setTab(id);
              }}
              className={cn(
                'inline-flex h-9 items-center justify-center gap-1 rounded-full text-xs font-black transition-colors',
                active ? 'bg-kelly text-on-kelly' : 'text-ink-soft hover:text-ink'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      <main className="mt-4 flex-1">
        {tab === 'daily' && (
          dailyDone ? (
            <LessonCertificate
              title="Daily 6 Complete!"
              subtitle={`${today} · ${dailyLang === 'el' ? 'Greek' : dailyLang === 'es' ? 'Spanish' : 'Greek & Spanish'}`}
              deck={dailyDeck}
              logs={dailyLogs}
              bestStreak={bestStreakFromLogs(dailyLogs)}
              reduce={Boolean(reduce)}
              primaryLabel="Keep practicing"
              onPrimary={() => setTab('practice')}
              secondaryLabel="Open Wordbook"
              onSecondary={() => setTab('wordbook')}
            />
          ) : (
            dailyCard && (
              <div className="space-y-3">
                {dailyLogs.length === 0 && (
                  <div className="mx-auto flex max-w-lg items-center justify-center gap-1.5">
                    {PHRASEBOOK_LANGUAGES.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setDailyLang(l.id);
                          setDailyIdx(0);
                          setDailyHint(false);
                        }}
                        className={cn(
                          'rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.68rem] font-black',
                          dailyLang === l.id ? 'bg-ink text-paper' : 'bg-card text-ink'
                        )}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                )}
                <PhrasebookArena
                  exercise={dailyCard}
                  seed={`daily:${today}:${dailyLang}`}
                  nextAudioUrl={dailyNextAudio}
                  roundIndex={dailyIdx}
                  totalRounds={dailyDeck.length}
                  score={dailyTotal}
                  streak={dailyStreak}
                  hintsUsed={dailyHint}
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
                  nextLabel={dailyIdx + 1 >= dailyDeck.length ? 'Finish lesson' : 'Continue'}
                />
              </div>
            )
          )
        )}

        {tab === 'practice' && (
          <div className="space-y-3">
            {/* Compact Filter Bar */}
            {!pDone && (
              <div className="mx-auto flex max-w-lg flex-wrap items-center justify-center gap-1.5">
                {PHRASEBOOK_LANGUAGES.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      restartPractice({ lang: l.id });
                    }}
                    className={cn(
                      'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-[0.68rem] font-black',
                      pLang === l.id && !reviewIds ? 'bg-ink text-paper' : 'bg-card text-ink'
                    )}
                  >
                    {l.badge}
                  </button>
                ))}
                {PHRASEBOOK_TIERS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      restartPractice({ tier: t.id });
                    }}
                    className={cn(
                      'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-[0.68rem] font-black',
                      pTier === t.id && !reviewIds
                        ? t.id === 'starter'
                          ? 'bg-kelly text-on-kelly'
                          : t.id === 'everyday'
                            ? 'bg-cobalt text-on-cobalt'
                            : 'bg-pink text-on-pink'
                        : 'bg-card text-ink'
                    )}
                  >
                    {t.cefr}
                  </button>
                ))}
                <select
                  aria-label="Exercise style"
                  value={pFocus}
                  onChange={(e) => {
                    playSound('click_pallo');
                    restartPractice({ focus: e.target.value as PhraseFocus });
                  }}
                  className="h-7 rounded-full border-[1.5px] border-ink bg-paper px-2.5 text-[0.68rem] font-black text-ink focus:outline-none"
                >
                  {PHRASEBOOK_FOCUS_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {reviewIds && !pDone && (
              <div className="mx-auto flex max-w-lg items-center justify-center gap-2 rounded-xl border border-sun bg-sun/20 px-3 py-1.5 text-xs font-black text-ink">
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reviewing missed words ({reviewIds.length})</span>
              </div>
            )}

            {pDone ? (
              <LessonCertificate
                title={reviewIds ? 'Review Cleared!' : 'Lesson Complete!'}
                subtitle={`${PHRASEBOOK_TIERS.find((t) => t.id === pTier)?.label ?? ''} · ${PHRASEBOOK_LANGUAGES.find((l) => l.id === pLang)?.label ?? ''}`}
                deck={practiceDeck}
                logs={pLogs}
                bestStreak={bestStreakFromLogs(pLogs)}
                reduce={Boolean(reduce)}
                missedIds={pLogs.filter((l) => !l.correct).map((l) => l.exerciseId)}
                onReviewMissed={(ids) => restartPractice({ review: ids })}
                primaryLabel="Next fresh lesson"
                onPrimary={() => restartPractice()}
                secondaryLabel="Open Wordbook"
                onSecondary={() => setTab('wordbook')}
              />
            ) : (
              practiceCard && (
                <PhrasebookArena
                  exercise={practiceCard}
                  seed={pSeed}
                  nextAudioUrl={practiceNextAudio}
                  roundIndex={pIdx}
                  totalRounds={practiceDeck.length}
                  score={practiceTotal}
                  streak={practiceStreak}
                  hintsUsed={pHint}
                  result={currentPracticeLog}
                  onUseHint={() => setPHint(true)}
                  onAnswer={handlePracticeAnswer}
                  onNext={() => {
                    if (pIdx + 1 >= practiceDeck.length) {
                      finishPracticeLesson(pLogs);
                    } else {
                      setPIdx((i) => i + 1);
                      setPHint(false);
                    }
                  }}
                  nextLabel={pIdx + 1 >= practiceDeck.length ? 'See certificate' : 'Continue'}
                />
              )
            )}
          </div>
        )}

        {tab === 'wordbook' && (
          <section className="mx-auto max-w-lg space-y-4 pb-10">
            {/* Summary banner */}
            <div className="sheet grid grid-cols-3 gap-2 rounded-2xl border-2 border-ink bg-card p-3.5 text-center shadow-print">
              <div className="rounded-xl border border-ink/20 bg-cobalt/10 p-2">
                <p className="numeral font-display text-2xl font-black text-cobalt-text">{elMastered}</p>
                <p className="text-[0.62rem] font-black uppercase text-ink-soft">Greek words</p>
              </div>
              <div className="rounded-xl border border-ink/20 bg-sun/20 p-2">
                <p className="numeral font-display text-2xl font-black text-ink">{esMastered}</p>
                <p className="text-[0.62rem] font-black uppercase text-ink-soft">Spanish words</p>
              </div>
              <div className="rounded-xl border border-ink/20 bg-kelly/15 p-2">
                <p className="numeral inline-flex items-center justify-center gap-0.5 font-display text-2xl font-black text-kelly-text">
                  <Flame className="h-4 w-4 fill-tomato text-ink" />
                  {progress.streakDays}
                </p>
                <p className="text-[0.62rem] font-black uppercase text-ink-soft">Day streak</p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-1.5">
              {PHRASEBOOK_LANGUAGES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setWbFilter(l.id);
                  }}
                  className={cn(
                    'rounded-full border-[1.5px] border-ink px-3 py-1 text-xs font-black',
                    wbFilter === l.id ? 'bg-ink text-paper' : 'bg-card text-ink'
                  )}
                >
                  {l.label}
                </button>
              ))}
            </div>

            {wordbookList.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-ink/30 bg-card p-8 text-center">
                <PhraseMascot mood="idle" size={56} className="mx-auto" />
                <p className="mt-2 font-display text-lg font-black">Your Wordbook is waiting!</p>
                <p className="mt-1 text-xs font-semibold text-ink-soft">
                  Finish a Daily 6 or Practice lesson to collect stamped Greek &amp; Spanish cards here.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('daily')}
                  className="btn-press mt-4 h-10 bg-kelly px-5 text-sm font-black text-on-kelly [--press:3px]"
                >
                  Start Daily 6
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {wordbookList.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-2 rounded-2xl border-2 border-ink bg-card p-3 shadow-print-sm"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'rounded border border-ink px-1 py-0.2 text-[0.55rem] font-black',
                            entry.lang === 'el' ? 'bg-cobalt text-on-cobalt' : 'bg-sun text-on-sun'
                          )}
                        >
                          {entry.lang === 'el' ? 'ΕΛ' : 'ES'}
                        </span>
                        <DifficultyCrest tier={entry.tier} compact className="px-1.5 py-0 text-[0.55rem]" />
                      </div>
                      <p className="truncate font-display text-base font-black leading-tight text-ink">
                        {entry.vocabWord}
                      </p>
                      <p className="truncate text-xs font-bold text-ink-soft">{entry.vocabMeaning}</p>
                      {entry.phonetic && (
                        <p className="text-[0.62rem] font-semibold text-cobalt-text">/{entry.phonetic}/</p>
                      )}
                      <div className="flex items-center gap-0.5 pt-0.5" aria-label={`Mastery ${entry.mastery} of 3`}>
                        {[0, 1, 2].map((s) => (
                          <Star
                            key={s}
                            className={cn(
                              'h-3 w-3',
                              s < entry.mastery
                                ? 'fill-sun text-ink'
                                : 'fill-transparent text-ink/25'
                            )}
                            strokeWidth={2}
                          />
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Play audio for ${entry.vocabWord}`}
                      onClick={() => playQuickAudio(entry.audioUrl)}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-2 border-ink bg-paper text-cobalt-text shadow-[1.5px_1.5px_0_var(--shadow-ink)] hover:bg-sun/35 active:translate-y-0.5"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function LessonCertificate({
  title,
  subtitle,
  deck,
  logs,
  bestStreak,
  reduce,
  missedIds = [],
  onReviewMissed,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: {
  title: string;
  subtitle: string;
  deck: PhraseExercise[];
  logs: PhrasebookAnswerLog[];
  bestStreak: number;
  reduce: boolean;
  missedIds?: string[];
  onReviewMissed?: (ids: string[]) => void;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel: string;
  onSecondary: () => void;
}) {
  const totalPts = logs.reduce((s, r) => s + r.points, 0);
  const rightCount = logs.filter((l) => l.correct).length;
  const accuracy = logs.length > 0 ? Math.round((rightCount / logs.length) * 100) : 0;
  const perfect = logs.length > 0 && rightCount === logs.length;

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      className="mx-auto max-w-md space-y-4 pb-10"
    >
      <div className="sheet board-paper relative overflow-hidden rounded-3xl border-2 border-ink bg-card p-5 text-center shadow-print">
        <div className="relative mx-auto w-fit">
          {perfect && <InkBurst trigger="cert" />}
          <PhraseMascot mood={perfect ? 'streak' : 'celebrate'} size={70} className="mx-auto" />
        </div>

        <p className="kicker mt-2 text-kelly-text">
          {perfect ? (
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5" /> Spotless Edition
            </span>
          ) : (
            subtitle
          )}
        </p>
        <h2 className="mt-1 font-display text-3xl font-black leading-none">{title}</h2>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-xl border-2 border-ink bg-sun/25 p-2">
            <p className="numeral font-display text-xl font-black text-ink">{totalPts.toLocaleString()}</p>
            <p className="text-[0.6rem] font-black uppercase text-ink-soft">Points</p>
          </div>
          <div className="rounded-xl border-2 border-ink bg-kelly/20 p-2">
            <p className="numeral font-display text-xl font-black text-kelly-text">{accuracy}%</p>
            <p className="text-[0.6rem] font-black uppercase text-ink-soft">Accuracy</p>
          </div>
          <div className="rounded-xl border-2 border-ink bg-cobalt/15 p-2">
            <p className="numeral font-display text-xl font-black text-cobalt-text">{bestStreak}×</p>
            <p className="text-[0.6rem] font-black uppercase text-ink-soft">Best streak</p>
          </div>
        </div>

        {/* Collectible New Word Stamps */}
        <div className="mt-4 space-y-2 text-left">
          <p className="kicker text-[0.65rem]">Stamped word cards (tap to listen)</p>
          <ul className="space-y-1.5">
            {deck.map((ex, i) => {
              const log = logs[i];
              return (
                <li key={`${ex.id}-${i}`}>
                  <button
                    type="button"
                    onClick={() => playQuickAudio(phrasebookAudioUrl(ex.id))}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl border-[1.5px] px-3 py-2 text-left text-xs transition-colors hover:bg-paper',
                      log?.correct ? 'border-kelly bg-kelly/10' : 'border-tomato/60 bg-tomato/10'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="font-display font-black text-ink">{ex.vocabWord}</span>
                        <span className="text-[0.62rem] font-bold text-ink-soft">
                          {ex.lang === 'el' ? 'ΕΛ' : 'ES'}
                        </span>
                      </span>
                      <span className="block truncate text-[0.68rem] font-semibold text-ink-soft">
                        {ex.vocabMeaning}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Volume2 className="h-3.5 w-3.5 text-cobalt-text" />
                      {log?.correct ? (
                        <Check className="h-4 w-4 text-kelly" strokeWidth={3} />
                      ) : (
                        <X className="h-4 w-4 text-tomato" strokeWidth={3} />
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {missedIds.length > 0 && onReviewMissed && (
        <button
          type="button"
          onClick={() => onReviewMissed(missedIds)}
          className="btn-press flex h-11 w-full items-center justify-center gap-1.5 bg-sun text-sm font-black text-on-sun [--press:3px]"
        >
          <RotateCcw className="h-4 w-4" />
          Review {missedIds.length} missed {missedIds.length === 1 ? 'card' : 'cards'}
        </button>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onSecondary}
          className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border-2 border-ink bg-card text-sm font-black text-ink shadow-print-sm hover:bg-paper"
        >
          <BookMarked className="h-4 w-4" />
          {secondaryLabel}
        </button>
        <button
          type="button"
          onClick={onPrimary}
          className="btn-press inline-flex h-12 items-center justify-center gap-1.5 bg-kelly text-sm font-black text-on-kelly [--press:4px]"
        >
          <RefreshCw className="h-4 w-4" />
          {primaryLabel}
        </button>
      </div>
    </motion.section>
  );
}
