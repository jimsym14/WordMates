'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Check, Flame, Globe2, Share2, Zap } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useSound } from '@/components/sound-provider';
import { useToast } from '@/hooks/use-toast';
import { OutlineArena } from '@/components/play/outline-arena';
import { LeaveMatchDialog } from '@/components/play/leave-match-dialog';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { markStandaloneDailyChanged } from '@/lib/play/daily-status';
import {
  buildOutlineDeck,
  dailyOutlineCountry,
  evaluateOutlineGuess,
  OUTLINE_DIFFICULTIES,
  OUTLINE_MAX_TRIES,
  OUTLINE_REGIONS,
  OUTLINE_RULES,
  outlineRoundPoints,
  poolForOutlineRegion,
  type OutlineDifficulty,
  type OutlineGuess,
  type OutlineRegionFilter,
} from '@/lib/play/outline';
import { cn } from '@/lib/utils';

type Tab = 'daily' | 'endless';

interface DailySave {
  date: string;
  guesses: OutlineGuess[];
  hintsUsed: number;
  done: boolean;
  solved: boolean;
  skipped?: boolean;
  points: number;
  streak: number;
}

const DAILY_KEY = 'wm:borderline-daily-v1';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function shareEmojiGrid(date: string, guesses: OutlineGuess[], solved: boolean): string {
  const rows = guesses.map((g) => {
    if (g.correct) return '🟩🟩🟩🟩🟩 🎯';
    const filled = Math.min(5, Math.max(0, Math.round(g.proximity / 20)));
    return `${'🟨'.repeat(filled)}${'⬜'.repeat(5 - filled)} ${g.arrow}`;
  });
  return `Borderline ${date} ${solved ? guesses.length : 'X'}/${OUTLINE_MAX_TRIES}\n${rows.join('\n')}`;
}

function makeEndlessSeed(prefix: string) {
  return `${prefix}-${Date.now()}`;
}

export default function BorderlinePage() {
  useScrollLock(true);
  const router = useRouter();
  const { toast } = useToast();
  const { playSound, triggerHaptic } = useSound();

  const today = useMemo(() => todayIso(), []);
  const dailyCountry = useMemo(() => dailyOutlineCountry(today), [today]);

  const [tab, setTab] = useState<Tab>('daily');
  const [dailyGuesses, setDailyGuesses] = useState<OutlineGuess[]>([]);
  const [dailyHints, setDailyHints] = useState(0);
  const [dailyDone, setDailyDone] = useState(false);
  const [dailySolved, setDailySolved] = useState(false);
  const [dailySkipped, setDailySkipped] = useState(false);
  const [dailyPoints, setDailyPoints] = useState(0);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Endless Atlas state.
  const [region, setRegion] = useState<OutlineRegionFilter>('World');
  const [difficulty, setDifficulty] = useState<OutlineDifficulty>('standard');
  const [seed, setSeed] = useState(() => `endless-${Date.now()}`);
  const [endlessIdx, setEndlessIdx] = useState(0);
  const [endlessGuesses, setEndlessGuesses] = useState<OutlineGuess[]>([]);
  const [endlessHints, setEndlessHints] = useState(0);
  const [endlessDone, setEndlessDone] = useState(false);
  const [endlessSolved, setEndlessSolved] = useState(false);
  const [endlessSkipped, setEndlessSkipped] = useState(false);
  const [endlessPts, setEndlessPts] = useState(0);
  const [endlessTotal, setEndlessTotal] = useState(0);
  const [endlessStreak, setEndlessStreak] = useState(0);
  const [leaveOpen, setLeaveOpen] = useState(false);

  // Load daily progress from localStorage.
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      let savedDone = false;
      try {
        const raw = window.localStorage.getItem(DAILY_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as DailySave;
          if (saved.date === today) {
            setDailyGuesses(saved.guesses ?? []);
            setDailyHints(saved.hintsUsed ?? 0);
            savedDone = Boolean(saved.done);
            setDailyDone(savedDone);
            setDailySolved(Boolean(saved.solved));
            setDailySkipped(Boolean(saved.skipped));
            setDailyPoints(saved.points ?? 0);
            setDailyStreak(saved.streak ?? 0);
          } else {
            setDailyStreak(saved.solved ? (saved.streak ?? 0) : 0);
          }
        }
      } catch {
        /* storage blocked */
      }
      try {
        const params = new URLSearchParams(window.location.search);
        const qTab = params.get('tab');
        const qRegion = params.get('region');
        const qDiff = params.get('difficulty');
        if (qRegion && (OUTLINE_REGIONS as readonly string[]).includes(qRegion)) setRegion(qRegion as OutlineRegionFilter);
        if (qDiff === 'iconic' || qDiff === 'standard' || qDiff === 'all') setDifficulty(qDiff);
        if (qTab === 'endless') setTab('endless');
        else if (qTab === 'daily') setTab('daily');
        else if (savedDone) setTab('endless');
      } catch {
        if (savedDone) setTab('endless');
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [today]);

  const persistDaily = useCallback(
    (patch: Partial<DailySave>) => {
      try {
        const done = patch.done ?? dailyDone;
        const next: DailySave = {
          date: today,
          guesses: patch.guesses ?? dailyGuesses,
          hintsUsed: patch.hintsUsed ?? dailyHints,
          done,
          solved: patch.solved ?? dailySolved,
          skipped: patch.skipped ?? dailySkipped,
          points: patch.points ?? dailyPoints,
          streak: patch.streak ?? dailyStreak,
        };
        window.localStorage.setItem(DAILY_KEY, JSON.stringify(next));
        if (done) markStandaloneDailyChanged();
      } catch {
        /* storage blocked */
      }
    },
    [today, dailyGuesses, dailyHints, dailyDone, dailySolved, dailySkipped, dailyPoints, dailyStreak]
  );

  const handleDailyGuess = (raw: string) => {
    setErr(null);
    const ev = evaluateOutlineGuess(raw, dailyCountry);
    if (!ev.code) {
      playSound('cancel');
      setErr('Pick a country from the autocomplete list.');
      return;
    }
    if (dailyGuesses.some((g) => g.code === ev.code)) {
      playSound('cancel');
      setErr('You already guessed that country.');
      return;
    }
    const next = [...dailyGuesses, ev];
    setDailyGuesses(next);
    const doneNow = ev.correct || next.length >= OUTLINE_MAX_TRIES;
    if (doneNow) {
      const pts = outlineRoundPoints(ev.correct, next.length, dailyHints);
      const nextStreak = ev.correct ? dailyStreak + 1 : 0;
      setDailyDone(true);
      setDailySolved(ev.correct);
      setDailyPoints(pts);
      setDailyStreak(nextStreak);
      playSound(ev.correct ? 'success_green' : 'cancel');
      triggerHaptic(ev.correct ? 'success' : 'warning');
      persistDaily({ guesses: next, done: true, solved: ev.correct, points: pts, streak: nextStreak });
    } else {
      persistDaily({ guesses: next });
    }
  };

  const handleDailyHint = () => {
    const next = Math.min(3, dailyHints + 1);
    setDailyHints(next);
    persistDaily({ hintsUsed: next });
  };

  const handleDailySkip = () => {
    setDailyDone(true);
    setDailySolved(false);
    setDailySkipped(true);
    setDailyPoints(0);
    setDailyStreak(0);
    playSound('cancel');
    persistDaily({ done: true, solved: false, skipped: true, points: 0, streak: 0 });
  };

  const copyShare = async () => {
    const text = shareEmojiGrid(today, dailyGuesses, dailySolved);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      playSound('pop_tap');
      toast({ title: 'Compass grid copied!' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ title: 'Couldn’t copy', description: text });
    }
  };

  // Endless Atlas deck.
  const endlessPool = useMemo(() => poolForOutlineRegion(region, difficulty), [region, difficulty]);
  const endlessDeck = useMemo(
    () => buildOutlineDeck(seed, region, endlessPool.length, difficulty),
    [seed, region, difficulty, endlessPool.length]
  );
  const endlessCountry = endlessDeck[endlessIdx % Math.max(1, endlessDeck.length)];

  const resetEndlessRound = (nextIdx: number, nextRegion?: OutlineRegionFilter, nextDiff?: OutlineDifficulty) => {
    if ((nextRegion && nextRegion !== region) || (nextDiff && nextDiff !== difficulty)) {
      if (nextRegion) setRegion(nextRegion);
      if (nextDiff) setDifficulty(nextDiff);
      setSeed(makeEndlessSeed('endless'));
      setEndlessIdx(0);
    } else {
      setEndlessIdx(nextIdx);
    }
    setEndlessGuesses([]);
    setEndlessHints(0);
    setEndlessDone(false);
    setEndlessSolved(false);
    setEndlessSkipped(false);
    setEndlessPts(0);
    setErr(null);
  };

  const handleEndlessSkip = () => {
    setEndlessDone(true);
    setEndlessSolved(false);
    setEndlessSkipped(true);
    setEndlessPts(0);
    setEndlessStreak(0);
    setErr(null);
  };

  const handleEndlessGuess = (raw: string) => {
    if (!endlessCountry) return;
    setErr(null);
    const ev = evaluateOutlineGuess(raw, endlessCountry);
    if (!ev.code) {
      playSound('cancel');
      setErr('Pick a country from the autocomplete list.');
      return;
    }
    if (endlessGuesses.some((g) => g.code === ev.code)) {
      playSound('cancel');
      setErr('You already guessed that country.');
      return;
    }
    const next = [...endlessGuesses, ev];
    setEndlessGuesses(next);
    const doneNow = ev.correct || next.length >= OUTLINE_MAX_TRIES;
    if (doneNow) {
      const pts = outlineRoundPoints(ev.correct, next.length, endlessHints);
      setEndlessDone(true);
      setEndlessSolved(ev.correct);
      setEndlessPts(pts);
      setEndlessTotal((t) => t + pts);
      setEndlessStreak((s) => (ev.correct ? s + 1 : 0));
      playSound(ev.correct ? 'success_green' : 'cancel');
      triggerHaptic(ev.correct ? 'success' : 'warning');
    }
  };

  const dock = useMemo(
    () => ({
      title: tab === 'daily' ? 'Borderline · Daily' : 'Borderline · Endless',
      helpId: 'outline' as const,
      rules: OUTLINE_RULES,
      leaveLabel: 'Knowledge',
      onLeave: () => router.push('/games?tab=world'),
    }),
    [tab, router]
  );
  useGameDock(dock);

  return (
    <div className="mx-auto flex h-[var(--app-h,100dvh)] w-full max-w-2xl flex-col overflow-hidden px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Borderline"
        onBack={() => (tab === 'endless' && endlessGuesses.length > 0 && !endlessDone ? setLeaveOpen(true) : router.push('/games?tab=world'))}
        mode={{ icon: Globe2, label: tab === 'daily' ? 'Daily' : 'Endless', detail: tab === 'daily' ? today : region }}
      />

      {/* Tab switcher (collapses Daily into a compact recap toggle once completed) */}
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
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setErr(null);
                  setTab(id);
                }}
                className={cn(
                  'inline-flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-black transition-colors',
                  active ? 'bg-kelly text-on-kelly' : 'text-ink-soft hover:text-ink'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mx-auto mt-2.5 flex w-full max-w-md items-center justify-between gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full border-2 border-ink bg-kelly px-3 text-xs font-black text-on-kelly shadow-print-sm">
            {tab === 'endless' ? <Zap className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
            {tab === 'endless' ? 'Endless Atlas' : 'Daily Recap'}
          </span>
          <button
            type="button"
            onClick={() => {
              playSound('click_pallo');
              setErr(null);
              setTab(tab === 'endless' ? 'daily' : 'endless');
            }}
            className="inline-flex h-8 items-center gap-1 rounded-full border-2 border-ink bg-card px-3 text-xs font-extrabold text-ink shadow-print-sm hover:bg-paper"
          >
            {tab === 'endless' ? '✓ Daily Recap' : '← Back to Endless'}
          </button>
        </div>
      )}

      <main className="-mx-2 flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2 pt-2.5">
        {err && (
          <p className="mx-auto mb-2 max-w-md rounded-lg border-2 border-tomato bg-tomato/15 px-3 py-1.5 text-center text-xs font-bold text-tomato">
            {err}
          </p>
        )}

        {tab === 'daily' ? (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <OutlineArena
              fit
              country={dailyCountry}
              guesses={dailyGuesses}
              hintsUsed={dailyHints}
              roundIndex={0}
              totalRounds={1}
              score={dailyPoints}
              done={dailyDone}
              solved={dailySolved}
              skipped={dailySkipped}
              pointsEarned={dailyPoints}
              onGuess={handleDailyGuess}
              onUnlockHint={handleDailyHint}
              onSkip={handleDailySkip}
              topSlot={
                dailyStreak > 0 ? (
                  <div className="flex items-center justify-center gap-1.5 text-xs font-black text-kelly">
                    <Flame className="h-3.5 w-3.5" /> {dailyStreak} day streak
                  </div>
                ) : null
              }
            />
            {dailyDone && (
              <div className="mx-auto flex w-full max-w-md shrink-0 gap-2 pb-1">
                <button
                  type="button"
                  onClick={() => void copyShare()}
                  className="btn-press h-11 flex-1 bg-kelly text-sm text-on-kelly [--press:3px]"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                  {copied ? 'Copied!' : 'Share compass result'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setErr(null);
                    setTab('endless');
                  }}
                  className="btn-press h-11 shrink-0 bg-card px-4 text-sm text-ink [--press:3px]"
                >
                  Play Endless →
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="scrollbar-none -mx-1 flex w-full max-w-md shrink-0 items-center gap-1.5 self-center overflow-x-auto px-1 pb-1 pt-0.5">
              {OUTLINE_DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    resetEndlessRound(0, undefined, d.id);
                  }}
                  className={cn(
                    'shrink-0 rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.7rem] font-black',
                    difficulty === d.id ? 'bg-ink text-paper shadow-print-sm' : 'bg-paper text-ink-soft'
                  )}
                >
                  {d.label}
                </button>
              ))}
              <span className="h-4 w-px shrink-0 bg-ink/20" aria-hidden />
              {OUTLINE_REGIONS.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    resetEndlessRound(0, reg);
                  }}
                  className={cn(
                    'shrink-0 rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.7rem] font-extrabold',
                    region === reg ? 'bg-kelly text-on-kelly shadow-print-sm' : 'bg-card text-ink'
                  )}
                >
                  {reg}
                </button>
              ))}
            </div>
            {endlessCountry && (
              <OutlineArena
                fit
                country={endlessCountry}
                guesses={endlessGuesses}
                hintsUsed={endlessHints}
                roundIndex={endlessIdx}
                totalRounds={null}
                score={endlessTotal}
                done={endlessDone}
                solved={endlessSolved}
                skipped={endlessSkipped}
                pointsEarned={endlessPts}
                onGuess={handleEndlessGuess}
                onUnlockHint={() => setEndlessHints((h) => Math.min(3, h + 1))}
                onSkip={handleEndlessSkip}
                onNext={() => resetEndlessRound(endlessIdx + 1)}
                nextLabel="Next"
                topSlot={
                  endlessStreak >= 2 ? (
                    <div className="flex items-center justify-center gap-1.5 text-xs font-black text-kelly">
                      <Flame className="h-3.5 w-3.5" /> {endlessStreak} solved in a row
                    </div>
                  ) : null
                }
              />
            )}
          </div>
        )}
      </main>

      <LeaveMatchDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        mode="end-solo"
        title="Leave Endless Atlas?"
        description="Your current country guesses will reset."
        forfeitLabel="Leave"
        onForfeit={() => {
          setLeaveOpen(false);
          router.push('/games?tab=world');
        }}
      />
    </div>
  );
}
