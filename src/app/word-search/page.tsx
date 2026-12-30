'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Calendar, Check, Search, Sparkles, Zap } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { WordInspectorModal } from '@/components/play/word-inspector-modal';
import { WordSearchBoard } from '@/components/play/word-search-board';
import { markStandaloneDailyChanged } from '@/lib/play/daily-status';
import {
  dailyWordSearchPuzzle,
  generateWordSearch,
  WORD_SEARCH_RULES,
  WORD_SEARCH_SIZES,
  wordSearchScore,
  type WordSearchSize,
} from '@/lib/play/word-search';
import { cn } from '@/lib/utils';

type Tab = 'daily' | 'endless';
const DAILY_KEY = 'wm:wordsearch-daily-v1';

interface DailySave {
  date: string;
  found: string[];
  hints: number;
  elapsedMs: number;
  score: number;
  done: boolean;
  claimed?: boolean;
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function makeWsSeed() {
  return `ws-endless-${Date.now()}`;
}

export default function WordSearchPage() {
  const router = useRouter();
  const rewards = useRewards();
  const { playSound, triggerHaptic } = useSound();
  const today = useMemo(() => todayIso(), []);
  const dailyPuzzle = useMemo(() => dailyWordSearchPuzzle(today), [today]);

  const [tab, setTab] = useState<Tab>('daily');
  const [dailyFound, setDailyFound] = useState<string[]>([]);
  const [dailyHints, setDailyHints] = useState(0);
  const [dailyDone, setDailyDone] = useState(false);
  const [dailyScore, setDailyScore] = useState(0);
  const dailyStartRef = useRef<number>(Date.now());
  const dailyClaimedRef = useRef(false);

  const [size, setSize] = useState<WordSearchSize>('classic');
  const [seed, setSeed] = useState(() => makeWsSeed());
  const [found, setFound] = useState<string[]>([]);
  const [hints, setHints] = useState(0);
  const [streak, setStreak] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [roundScore, setRoundScore] = useState<number | null>(null);
  const [inspectWord, setInspectWord] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const endlessStartRef = useRef<number>(Date.now());

  const endlessPuzzle = useMemo(() => generateWordSearch(seed, size), [seed, size]);

  const saveDaily = useCallback(
    (nextFound: string[], nextHints: number, done: boolean, score: number, claimed = dailyClaimedRef.current) => {
      try {
        const payload: DailySave = {
          date: today,
          found: nextFound,
          hints: nextHints,
          elapsedMs: Date.now() - dailyStartRef.current,
          score,
          done,
          claimed,
        };
        window.localStorage.setItem(DAILY_KEY, JSON.stringify(payload));
        if (done) markStandaloneDailyChanged();
      } catch {
        /* storage blocked */
      }
    },
    [today]
  );

  const claimDailyIfNeeded = useCallback(
    (score: number, foundCount: number) => {
      if (dailyClaimedRef.current || foundCount < dailyPuzzle.words.length) return;
      dailyClaimedRef.current = true;
      saveDaily(dailyPuzzle.words, dailyHints, true, score, true);
      void rewards.claim({
        source: 'standalone',
        game: 'wordsearch',
        mode: 'daily',
        id: today,
        score,
        rounds: 1,
        solved: 1,
      });
    },
    [dailyHints, dailyPuzzle.words, rewards, saveDaily, today]
  );

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      let savedDone = false;
      try {
        const raw = window.localStorage.getItem(DAILY_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as DailySave;
          if (saved.date === today && Array.isArray(saved.found)) {
            dailyClaimedRef.current = Boolean(saved.claimed);
            setDailyFound(saved.found);
            setDailyHints(saved.hints ?? 0);
            setDailyScore(saved.score ?? 0);
            savedDone = Boolean(saved.done) || saved.found.length >= dailyPuzzle.words.length;
            setDailyDone(savedDone);
            if (savedDone && !saved.claimed) {
              claimDailyIfNeeded(saved.score ?? 0, saved.found.length);
            }
          }
        }
      } catch {
        /* storage blocked */
      }

      try {
        const params = new URLSearchParams(window.location.search);
        const qTab = params.get('tab');
        const qSize = params.get('size');
        if (qSize === 'quick' || qSize === 'classic' || qSize === 'mega') setSize(qSize);
        if (qTab === 'endless') setTab('endless');
        else if (qTab === 'daily') setTab('daily');
        else if (savedDone) setTab('endless');
      } catch {
        if (savedDone) setTab('endless');
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [today, dailyPuzzle.words.length, claimDailyIfNeeded]);

  useEffect(() => {
    const running = (tab === 'daily' && !dailyDone) || (tab === 'endless' && roundScore === null);
    if (!running) return;
    const t = window.setInterval(() => {
      const refTime = tab === 'daily' ? dailyStartRef.current : endlessStartRef.current;
      setElapsedMs(Date.now() - refTime);
    }, 500);
    return () => window.clearInterval(t);
  }, [tab, dailyDone, roundScore]);

  const handleDailyFound = (word: string) => {
    if (dailyDone || dailyFound.includes(word)) return;
    const nextFound = [...dailyFound, word];
    setDailyFound(nextFound);
    const doneNow = nextFound.length >= dailyPuzzle.words.length;
    const sc = wordSearchScore(nextFound.length, dailyPuzzle.words.length, Date.now() - dailyStartRef.current, dailyHints);
    setDailyScore(sc);
    saveDaily(nextFound, dailyHints, doneNow, sc);
    if (doneNow) {
      setDailyDone(true);
      playSound('ready');
      triggerHaptic('success');
      claimDailyIfNeeded(sc, nextFound.length);
    }
  };

  const handleEndlessFound = (word: string) => {
    if (roundScore !== null || found.includes(word)) return;
    const nextFound = [...found, word];
    setFound(nextFound);
    if (nextFound.length >= endlessPuzzle.words.length) {
      const sc = wordSearchScore(nextFound.length, endlessPuzzle.words.length, Date.now() - endlessStartRef.current, hints);
      setRoundScore(sc);
      setTotalScore((t) => t + sc);
      setStreak((s) => s + 1);
      playSound('ready');
      triggerHaptic('success');
      void rewards.claim({
        source: 'standalone',
        game: 'wordsearch',
        mode: 'endless',
        id: seed,
        score: sc,
        rounds: 1,
        solved: 1,
      });
    }
  };

  const nextEndless = (nextSize?: WordSearchSize) => {
    if (nextSize) setSize(nextSize);
    setSeed(makeWsSeed());
    setFound([]);
    setHints(0);
    setRoundScore(null);
    setElapsedMs(0);
    endlessStartRef.current = Date.now();
  };

  const clockSecs = Math.floor(elapsedMs / 1000);
  const clockStr = `${Math.floor(clockSecs / 60)}:${String(clockSecs % 60).padStart(2, '0')}`;

  const dock = useMemo(
    () => ({
      title: tab === 'daily' ? 'Word Search · Daily' : `Word Search · ${endlessPuzzle.themeTitle}`,
      rules: WORD_SEARCH_RULES,
      helpId: 'wordsearch' as const,
      leaveLabel: 'Word Arcade',
      onLeave: () => router.push('/games?tab=arcade'),
    }),
    [tab, endlessPuzzle.themeTitle, router]
  );
  useGameDock(dock);

  const activeWords = tab === 'daily' ? dailyPuzzle.words : endlessPuzzle.words;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-4xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Word Search"
        onBack={() => router.push('/games?tab=arcade')}
        mode={{
          icon: Search,
          label: tab === 'daily' ? 'Daily' : endlessPuzzle.size === 'quick' ? '8×8' : endlessPuzzle.size === 'mega' ? '12×12' : '10×10',
          detail: tab === 'daily' ? today : endlessPuzzle.themeTitle,
        }}
      />

      {!dailyDone ? (
        <div className="mx-auto mt-2.5 grid w-full max-w-xs grid-cols-2 rounded-full border-2 border-ink bg-card p-1 shadow-print-sm">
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
                  'inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-black transition-colors',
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

      <main className="mt-3 flex-1 pb-6">
        {tab === 'daily' ? (
          dailyDone ? (
            <section className="mx-auto mt-3 max-w-md space-y-4 text-center">
              <div className="sheet board-paper rounded-2xl border-2 border-ink bg-card p-5 shadow-print">
                <p className="kicker text-pink-text">Daily Word Search Complete</p>
                <p className="mt-1 font-display text-2xl font-black">{dailyPuzzle.themeTitle}</p>
                <p className="numeral mt-1 text-5xl font-black">{dailyScore.toLocaleString()}</p>
                <p className="mt-1 text-xs font-bold text-ink-soft">
                  {dailyPuzzle.words.length}/{dailyPuzzle.words.length} found
                  {dailyHints > 0 ? ` · ${dailyHints} hint${dailyHints === 1 ? '' : 's'}` : ' · No hints!'}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {dailyPuzzle.words.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setInspectWord(w)}
                      className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-ink bg-paper px-2 py-1 text-xs font-black uppercase hover:bg-sun/35"
                    >
                      {w} <BookOpen className="h-2.5 w-2.5 opacity-60" />
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTab('endless')}
                className="btn-press h-12 w-full bg-pink text-base font-black text-on-pink [--press:4px]"
              >
                Play Endless Magazine Grids
              </button>
            </section>
          ) : (
            <WordSearchBoard
              puzzle={dailyPuzzle}
              foundWords={dailyFound}
              hintsUsed={dailyHints}
              onFoundWord={handleDailyFound}
              onUseHint={() => setDailyHints((h) => h + 1)}
              onInspectWord={setInspectWord}
              topSlot={
                <div className="flex w-full max-w-[26rem] items-center justify-between text-xs font-extrabold">
                  <span className="numeral rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5">{clockStr}</span>
                  <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
                    {dailyFound.length}/{dailyPuzzle.words.length} found
                  </span>
                </div>
              }
            />
          )
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {WORD_SEARCH_SIZES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    nextEndless(s.id);
                  }}
                  className={cn(
                    'inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-ink px-3 text-xs font-black',
                    size === s.id ? 'bg-pink text-on-pink shadow-print-sm' : 'bg-card text-ink'
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {roundScore !== null ? (
              <section className="mx-auto mt-3 max-w-md space-y-4 text-center">
                <div className="sheet board-paper rounded-2xl border-2 border-ink bg-card p-5 shadow-print">
                  <p className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-kelly px-3 py-0.5 text-xs font-black text-on-kelly">
                    <Sparkles className="h-3.5 w-3.5" /> {endlessPuzzle.themeTitle} Cleared!
                  </p>
                  <p className="numeral mt-2 text-5xl font-black">+{roundScore.toLocaleString()}</p>
                  <p className="mt-1 text-xs font-bold text-ink-soft">
                    Session total: {totalScore.toLocaleString()} pts · {streak} streak
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                    {endlessPuzzle.words.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setInspectWord(w)}
                        className="inline-flex items-center gap-1 rounded-lg border-[1.5px] border-ink bg-paper px-2 py-1 text-xs font-black uppercase hover:bg-sun/35"
                      >
                        {w} <BookOpen className="h-2.5 w-2.5 opacity-60" />
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSound('ready');
                    nextEndless();
                  }}
                  className="btn-press h-12 w-full bg-pink text-base font-black text-on-pink [--press:4px]"
                >
                  Next Magazine Grid
                </button>
              </section>
            ) : (
              <WordSearchBoard
                puzzle={endlessPuzzle}
                foundWords={found}
                hintsUsed={hints}
                onFoundWord={handleEndlessFound}
                onUseHint={() => setHints((h) => h + 1)}
                onInspectWord={setInspectWord}
                topSlot={
                  <div className="flex w-full max-w-[26rem] items-center justify-between text-xs font-extrabold">
                    <span className="numeral rounded-full border-[1.5px] border-ink bg-card px-2.5 py-0.5">{clockStr}</span>
                    {streak >= 2 && (
                      <span className="rounded-full border-[1.5px] border-ink bg-sun px-2 py-0.5 text-[0.7rem] font-black text-on-sun">
                        {streak} streak
                      </span>
                    )}
                    <span className="numeral rounded-full border-[1.5px] border-ink bg-ink px-2.5 py-0.5 text-paper">
                      {totalScore.toLocaleString()} pts
                    </span>
                  </div>
                }
              />
            )}
          </div>
        )}
      </main>

      <WordInspectorModal
        word={inspectWord}
        words={activeWords}
        onSelectWord={setInspectWord}
        onClose={() => setInspectWord(null)}
      />
    </div>
  );
}
