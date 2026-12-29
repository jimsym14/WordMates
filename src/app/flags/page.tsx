'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Flag, Heart, Home, RotateCcw, Trophy, Zap } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useFx } from '@/components/fx/fx-provider';
import { useSound } from '@/components/sound-provider';
import { FlagArena, type FlagFeedback } from '@/components/play/flag-arena';
import { LeaveMatchDialog } from '@/components/play/leave-match-dialog';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import {
  buildFlagDeck,
  FLAG_REGIONS,
  FLAG_RULES,
  flagChoicesFor,
  flagRoundPoints,
  matchesCountryName,
  poolForFlagRegion,
  type CountryEntry,
  type FlagInputMode,
  type FlagRegionFilter,
} from '@/lib/play/geo';
import { cn } from '@/lib/utils';

type Phase = 'ready' | 'running' | 'over';

const BEST_KEY = 'wm:flags-endless-best';

function readBest(region: FlagRegionFilter): number {
  if (typeof window === 'undefined') return 0;
  try {
    const map = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}') as Record<string, number>;
    return Number(map[region] ?? 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(region: FlagRegionFilter, score: number) {
  if (typeof window === 'undefined') return;
  try {
    const map = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}') as Record<string, number>;
    if (score > (Number(map[region] ?? 0) || 0)) {
      map[region] = score;
      window.localStorage.setItem(BEST_KEY, JSON.stringify(map));
    }
  } catch {
    /* storage blocked */
  }
}

export default function FlagsEndlessPage() {
  useScrollLock(true);
  const router = useRouter();
  const fx = useFx();
  const { playSound, triggerHaptic } = useSound();

  const [region, setRegion] = useState<FlagRegionFilter>('World');
  const [inputMode, setInputMode] = useState<FlagInputMode>('choices');
  const [phase, setPhase] = useState<Phase>('ready');
  const [seed, setSeed] = useState(() => `${Date.now()}`);
  const [deck, setDeck] = useState<CountryEntry[]>([]);
  const [index, setIndex] = useState(0);
  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [history, setHistory] = useState<{ country: CountryEntry; correct: boolean; points: number }[]>([]);
  const [feedback, setFeedback] = useState<FlagFeedback | null>(null);
  const [paused, setPaused] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [best, setBest] = useState(0);
  const [prevBest, setPrevBest] = useState(0);

  const fxFiredRef = useRef(false);

  useEffect(() => {
    setBest(readBest(region));
  }, [region]);

  // Auto-pause on blur / tab hide during active Endless run.
  useEffect(() => {
    if (phase !== 'running') {
      setPaused(false);
      return;
    }
    const pauseNow = () => setPaused(true);
    const onVis = () => {
      if (document.visibilityState === 'hidden') pauseNow();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', pauseNow);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', pauseNow);
    };
  }, [phase]);

  const start = useCallback(() => {
    playSound('ready');
    const newSeed = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const pool = poolForFlagRegion(region);
    setSeed(newSeed);
    setDeck(buildFlagDeck(newSeed, region, pool.length));
    setIndex(0);
    setHearts(3);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setHistory([]);
    setFeedback(null);
    setPaused(false);
    setLeaveOpen(false);
    setPrevBest(readBest(region));
    fxFiredRef.current = false;
    setPhase('running');
  }, [region, playSound]);

  const endGame = useCallback(() => {
    setPaused(false);
    setLeaveOpen(false);
    saveBest(region, score);
    setBest((b) => Math.max(b, score));
    setPhase('over');
  }, [region, score]);

  useEffect(() => {
    if (phase !== 'over' || fxFiredRef.current) return;
    fxFiredRef.current = true;
    void fx.fire({
      kind: 'game',
      outcome: score > 0 ? 'win' : 'loss',
      mode: 'solo',
      title: `${score.toLocaleString()} pts`,
      detail: score > prevBest && prevBest > 0 ? 'New best!' : `Best streak: ${bestStreak}`,
    });
  }, [phase, score, prevBest, bestStreak, fx]);

  const country = deck[index];
  const choices = useMemo(
    () => (country && inputMode === 'choices' ? flagChoicesFor(country, seed, index) : []),
    [country, inputMode, seed, index]
  );

  const handleGuess = useCallback(
    (guess: string, elapsedMs: number, hintUsed: boolean) => {
      if (!country || feedback) return;
      const correct =
        inputMode === 'choices'
          ? guess.toUpperCase() === country.code || matchesCountryName(guess, country)
          : matchesCountryName(guess, country);
      const pts = flagRoundPoints(correct, elapsedMs, streak, hintUsed, inputMode);

      setHistory((h) => [...h, { country, correct, points: pts }]);
      if (correct) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));
        setScore((s) => s + pts);
        playSound('success_green');
        triggerHaptic('success');
      } else {
        setStreak(0);
        setHearts((h) => Math.max(0, h - 1));
        playSound('cancel');
        triggerHaptic('warning');
      }
      setFeedback({
        correct,
        correctCode: country.code,
        correctName: country.name,
        fact: country.fact,
        points: pts,
        pickedCode: inputMode === 'choices' ? guess : null,
      });
    },
    [country, feedback, inputMode, streak, playSound, triggerHaptic]
  );

  const handleNext = useCallback(() => {
    setFeedback(null);
    if (hearts <= 0) {
      endGame();
      return;
    }
    if (index + 1 >= deck.length) {
      // Endless loop: reshuffle a fresh cycle.
      const nextSeed = `${seed}-cycle-${index + 1}`;
      const pool = poolForFlagRegion(region);
      setSeed(nextSeed);
      setDeck(buildFlagDeck(nextSeed, region, pool.length));
      setIndex(0);
      return;
    }
    setIndex((i) => i + 1);
  }, [hearts, endGame, index, deck.length, seed, region]);

  const dock = useMemo(
    () => ({
      title: 'Flag Dash · Endless',
      helpId: 'flags' as const,
      rules: FLAG_RULES,
      leaveLabel: phase === 'running' ? 'End run' : 'Front page',
      onLeave: phase === 'running' ? endGame : () => router.push('/'),
    }),
    [phase, endGame, router]
  );
  useGameDock(dock);

  return (
    <div className="mx-auto flex h-[var(--app-h,100dvh)] w-full max-w-2xl flex-col overflow-hidden px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Flag Dash"
        onBack={() => (phase === 'running' ? setLeaveOpen(true) : router.push('/'))}
        mode={{ icon: Flag, label: 'Endless', detail: region }}
        extra={
          phase === 'running' ? (
            <span className="inline-flex items-center gap-1" aria-label={`${hearts} hearts left`}>
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={cn(
                    'h-4 w-4 transition-transform',
                    i < hearts ? 'fill-tomato text-tomato' : 'text-ink/25'
                  )}
                />
              ))}
            </span>
          ) : null
        }
      />

      <main className="min-h-0 flex-1 overflow-y-auto py-4">
        {phase === 'ready' && (
          <div className="mx-auto max-w-md space-y-4">
            <div className="sheet overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
              <div className="flex items-center justify-between border-b-2 border-ink bg-cobalt px-5 py-4 text-on-cobalt">
                <div>
                  <p className="text-xs font-extrabold opacity-85">3 Hearts Survival</p>
                  <h2 className="font-display text-2xl font-black leading-none">Endless Flags</h2>
                </div>
                {best > 0 && (
                  <span className="rounded-lg border-2 border-ink bg-sun px-2.5 py-1 text-center text-on-sun shadow-print-sm">
                    <span className="block text-[0.58rem] font-black uppercase leading-none">Best</span>
                    <span className="numeral text-sm font-black">{best.toLocaleString()}</span>
                  </span>
                )}
              </div>

              <div className="space-y-4 p-4">
                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Region</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {FLAG_REGIONS.map((reg) => (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setRegion(reg);
                        }}
                        className={cn(
                          'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold',
                          region === reg ? 'bg-cobalt text-on-cobalt shadow-print-sm' : 'bg-paper text-ink'
                        )}
                      >
                        {reg}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-extrabold text-ink-soft">Answer style</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'choices', label: '4 Choices' },
                        { id: 'type', label: 'Type It (+50)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          playSound('click_pallo');
                          setInputMode(opt.id);
                        }}
                        className={cn(
                          'h-10 rounded-xl border-2 border-ink text-xs font-black',
                          inputMode === opt.id ? 'bg-ink text-paper' : 'bg-paper text-ink'
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <button type="button" onClick={start} className="btn-press h-14 w-full bg-cobalt text-lg text-on-cobalt [--press:4px]">
              <Zap className="h-5 w-5 fill-current" /> Start survival run
            </button>
          </div>
        )}

        {phase === 'running' && country && (
          <FlagArena
            country={country}
            choices={choices}
            inputMode={inputMode}
            index={index}
            total={null}
            streak={streak}
            score={score}
            paused={paused || leaveOpen}
            feedback={feedback}
            onGuess={handleGuess}
            onNext={handleNext}
          />
        )}

        {phase === 'over' && (
          <div className="mx-auto max-w-md space-y-4 pb-8 text-center">
            <div className="sheet p-6">
              <span className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-2xl border-2 border-ink bg-sun text-on-sun shadow-print-sm">
                <Trophy className="h-7 w-7" />
              </span>
              <p className="kicker mt-3">{region}</p>
              <p className="numeral mt-1 text-5xl font-black">{score.toLocaleString()}</p>
              {score > prevBest && prevBest > 0 && (
                <span className="stamp mt-2 inline-block text-xs text-kelly">New best!</span>
              )}
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border-2 border-ink bg-paper p-2">
                  <p className="numeral text-lg font-black">{history.filter((h) => h.correct).length}</p>
                  <p className="text-[0.65rem] font-bold text-ink-soft">Correct</p>
                </div>
                <div className="rounded-lg border-2 border-ink bg-paper p-2">
                  <p className="numeral text-lg font-black">{bestStreak}</p>
                  <p className="text-[0.65rem] font-bold text-ink-soft">Best streak</p>
                </div>
                <div className="rounded-lg border-2 border-ink bg-paper p-2">
                  <p className="numeral text-lg font-black">{Math.max(best, score).toLocaleString()}</p>
                  <p className="text-[0.65rem] font-bold text-ink-soft">Record</p>
                </div>
              </div>
            </div>

            {history.length > 0 && (
              <div className="sheet-flat rounded-xl border-2 border-ink bg-card p-3.5 text-left">
                <p className="kicker mb-2 text-xs">Recent flags</p>
                <ul className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                  {history.slice(-10).reverse().map((h, idx) => (
                    <li
                      key={`${h.country.code}-${idx}`}
                      className={cn(
                        'rounded border p-1 text-center',
                        h.correct ? 'border-kelly bg-kelly/10' : 'border-tomato bg-tomato/10'
                      )}
                    >
                      <div className="aspect-[3/2] overflow-hidden rounded-[2px] border border-ink/20">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/flags/${h.country.code.toLowerCase()}.svg`} alt={h.country.name} className="h-full w-full object-cover" draggable={false} />
                      </div>
                      <p className="mt-0.5 truncate text-[0.58rem] font-extrabold">{h.country.name}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-2">
              <button type="button" onClick={start} className="btn-press h-13 w-full bg-cobalt py-3 text-base text-on-cobalt [--press:4px]">
                <RotateCcw className="h-4 w-4" /> Play again
              </button>
              <button type="button" onClick={() => router.push('/')} className="btn-press h-11 w-full bg-card text-sm [--press:3px]">
                <Home className="h-4 w-4" /> Front page
              </button>
            </div>
          </div>
        )}
      </main>

      {phase === 'running' && paused && !leaveOpen && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-paper/85 px-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <button
            type="button"
            onClick={() => setPaused(false)}
            className="sheet flex max-w-xs flex-col items-center gap-3 p-6 text-center shadow-print"
          >
            <Flag className="h-8 w-8 text-cobalt" />
            <p className="font-display text-3xl font-black">Paused</p>
            <p className="text-sm font-semibold text-ink-soft">Tap to jump back into your survival run.</p>
            <span className="btn-press mt-1 h-11 w-full bg-cobalt px-5 text-base text-on-cobalt [--press:3px]">
              Resume
            </span>
          </button>
        </div>
      )}

      <LeaveMatchDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        mode="end-solo"
        onForfeit={endGame}
      />
    </div>
  );
}
