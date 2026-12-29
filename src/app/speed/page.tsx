'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Home, Info, RotateCcw, User, X, Zap } from 'lucide-react';

import { PlayArea, type SubmitResult } from '@/components/game/play-area';
import { GameBanner } from '@/components/game/game-banner';
import { revealDuration } from '@/components/game/game-grid';
import { useGameDock } from '@/components/dock/corner-dock';
import { DictionaryDefinition } from '@/components/daily/dictionary-definition';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { getAnswers } from '@/lib/words/answers';
import { isValidGuess } from '@/lib/words/lexicon';
import { scoreGuess, type GuessResult } from '@/lib/wordle';
import { SPEED_RULES, SPEED_SKIP_PENALTY_MS } from '@/lib/play/speed';
import { cn } from '@/lib/utils';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { DemoGuess, ModeInfoPanel } from '@/components/play/mode-kit';
import { GiveUpButton } from '@/components/play/leave-solo-dialog';
import { CountdownOverlay } from '@/components/play/countdown-overlay';
import { LeaveMatchDialog } from '@/components/play/leave-match-dialog';
import { howToSteps } from '@/components/play/how-to';
import { HowToList, SpeedLettersPicker, SpeedStats, readSpeedBest, saveSpeedBest, speedLettersLabel, useSpeedBest, useSpeedSettings, type SpeedLetters } from '@/components/play/speed-kit';

/**
 * Speed Edition: solve as many words as you can before the clock runs out.
 * Words are 3, 4, 5 or 6 letters, or a mix; Normal gives 1 minute per letter
 * (4:30 for mix), and difficulty steps the clock up or down by 1 minute.
 * Every solve adds time; solves in a row build a streak that raises the pitch,
 * the glow and the size of every effect.
 */

const TRIES = 6;

type Phase = 'ready' | 'countdown' | 'running' | 'over';

const bonusMs = (tries: number) => Math.max(5, 16 - (tries - 1) * 2) * 1000;

const lengthFor = (letters: SpeedLetters) => (letters === 'mix' ? 3 + Math.floor(Math.random() * 4) : letters);

function pickWord(used: Set<string>, length: number) {
  const pool = getAnswers(length);
  for (let i = 0; i < 40; i++) {
    const w = pool[Math.floor(Math.random() * pool.length)];
    if (!used.has(w)) return w;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export default function SpeedPage() {
  useScrollLock();
  const router = useRouter();
  const fx = useFx();
  const rewards = useRewards();
  const { playCue, playSound } = useSound();
  const [settings, setSettings] = useSpeedSettings();

  const [phase, setPhase] = useState<Phase>('ready');
  const [count, setCount] = useState(3);
  const [info, setInfo] = useState(false);
  const [paused, setPaused] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [word, setWord] = useState('');
  const [wordIndex, setWordIndex] = useState(0);
  const [guesses, setGuesses] = useState<GuessResult[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [solved, setSolved] = useState<{ word: string; tries: number }[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [unfinishedWord, setUnfinishedWord] = useState<string | null>(null);
  const [openDef, setOpenDef] = useState<{ word: string; won: boolean } | null>(null);
  const [left, setLeft] = useState(0);
  const [bonus, setBonus] = useState<{ id: number; s: number; neg?: boolean } | null>(null);
  const [skipFlash, setSkipFlash] = useState<{ id: number; word: string; penalized: boolean } | null>(null);
  const [locked, setLocked] = useState(false);
  // Settings are fixed for a run once it starts.
  const [run, setRun] = useState(settings);
  const active = phase === 'ready' ? settings : run;
  const START_MS = Math.round(active.min * 60_000);
  const [wordLen, setWordLen] = useState(5);

  const deadline = useRef(0);
  const runRef = useRef(settings);
  const wordRef = useRef('');
  wordRef.current = word;
  const lockedRef = useRef(false);
  lockedRef.current = locked;
  const pausedAt = useRef<number | null>(null);
  const used = useRef(new Set<string>());
  const runId = useRef('');
  const lastWarn = useRef(0);

  const best = useSpeedBest(active);
  // Personal best before this run, so the results can say "New best".
  const [prevBest, setPrevBest] = useState(0);

  const nextWord = useCallback(() => {
    const len = lengthFor(runRef.current.letters);
    const w = pickWord(used.current, len);
    used.current.add(w);
    setWordLen(len);
    setWord(w);
    setGuesses([]);
    setWordIndex((i) => i + 1);
    setLocked(false);
  }, []);

  const start = useCallback(() => {
    playSound('ready');
    runRef.current = settings;
    setRun(settings);
    used.current = new Set();
    runId.current = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, '');
    rewards.rollRandomForMatch(`speed:${runId.current}`);
    setSolved([]);
    setMissed([]);
    setUnfinishedWord(null);
    setOpenDef(null);
    setStreak(0);
    setBestStreak(0);
    setLeft(Math.round(settings.min * 60_000));
    setPrevBest(readSpeedBest(settings));
    setCount(3);
    setPhase('countdown');
  }, [playSound, rewards, settings]);

  // Started from the front page's Speed popup: skip the intro and count in.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('go') !== '1') return;
    router.replace('/speed');
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3, 2, 1, go.
  useEffect(() => {
    if (phase !== 'countdown') return;
    playCue({ kind: 'countdown', step: count });
    if (count <= 0) {
      deadline.current = performance.now() + Math.round(runRef.current.min * 60_000);
      nextWord();
      setPhase('running');
      return;
    }
    const t = window.setTimeout(() => setCount((c) => c - 1), 700);
    return () => window.clearTimeout(t);
  }, [phase, count, nextWord, playCue]);

  const pause = () => {
    if (pausedAt.current == null) pausedAt.current = performance.now();
  };
  const resume = () => {
    if (pausedAt.current != null) {
      deadline.current += performance.now() - pausedAt.current;
      pausedAt.current = null;
    }
  };

  const endRun = useCallback(() => {
    setPaused(false);
    setLeaveOpen(false);
    const activeWord = wordRef.current;
    if (activeWord && !lockedRef.current) {
      setUnfinishedWord(activeWord);
    }
    setPhase('over');
  }, []);

  // Auto-pause when tabbing out or losing focus during a solo Speed run.
  useEffect(() => {
    if (phase !== 'running') {
      setPaused(false);
      return;
    }
    const triggerPause = () => {
      pause();
      setPaused(true);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') triggerPause();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', triggerPause);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', triggerPause);
    };
  }, [phase]);

  // Pause clock while the exit dialog is open.
  useEffect(() => {
    if (phase !== 'running') return;
    if (leaveOpen) pause();
  }, [leaveOpen, phase]);

  const resumeFromOverlay = useCallback(() => {
    resume();
    setPaused(false);
  }, []);

  const dock = useMemo(
    () => ({
      title: 'Speed · solo',
      helpId: 'speed' as const,
      rules: SPEED_RULES,
      leaveLabel: phase === 'running' ? 'End run' : 'Front page',
      onLeave: phase === 'running' ? endRun : () => router.push('/'),
    }),
    [phase, endRun, router]
  );
  useGameDock(dock);

  // Clock.
  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      if (pausedAt.current != null) return;
      const ms = deadline.current - performance.now();
      setLeft(ms);
      const s = Math.ceil(ms / 1000);
      if (s <= 10 && s > 0 && s !== lastWarn.current) {
        lastWarn.current = s;
        playCue({ kind: 'clockWarn' });
      }
      if (ms <= 0) endRun();
    }, 100);
    return () => window.clearInterval(id);
  }, [endRun, phase, playCue]);

  // Finish: big moment, reward, best score.
  useEffect(() => {
    if (phase !== 'over') return;
    const n = solved.length;
    if (n > best) saveSpeedBest(runRef.current, n);
    void (async () => {
      await fx.fire({
        kind: 'game',
        outcome: n > 0 ? 'win' : 'loss',
        mode: 'speed',
        title: `${n} ${n === 1 ? 'word' : 'words'}`,
        detail: n > best && best > 0 ? 'New best' : bestStreak > 1 ? `Best streak ${bestStreak}` : undefined,
      });
      if (n > 0) await rewards.claim({ source: 'speed', id: runId.current, solved: n, best: bestStreak, minutes: runRef.current.min });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const onSubmit = useCallback(
    async (guess: string): Promise<SubmitResult> => {
      if (phase !== 'running' || locked) return { ok: false, message: 'Hold on' };
      if (!(await isValidGuess(guess, word.length))) return { ok: false, message: 'Not in our dictionary' };
      const evaluations = scoreGuess(guess, word);
      const entry: GuessResult = { word: guess, evaluations, playerId: 'me', submittedAt: new Date().toISOString() };
      const next = [...guesses, entry];
      setGuesses(next);
      const won = guess === word;
      if (won || next.length >= TRIES) {
        setLocked(true);
        const wait = revealDuration(word.length) + (won ? 420 : 200);
        if (won) {
          const s = streak + 1;
          const add = runRef.current.noBonus ? 0 : bonusMs(next.length);
          deadline.current += add;
          window.setTimeout(() => {
            setStreak(s);
            setBestStreak((b) => Math.max(b, s));
            setSolved((list) => [...list, { word, tries: next.length }]);
            if (add > 0) setBonus({ id: Date.now(), s: add / 1000 });
            if (s >= 2) void fx.fire({ kind: 'combo', level: s - 1, label: `${s} in a row` });
            else playCue({ kind: 'roundWin', mode: 'speed', intensity: 0 });
            nextWord();
          }, wait);
        } else {
          window.setTimeout(() => {
            pause();
            setStreak(0);
            setMissed((m) => [...m, word]);
            void fx.fire({ kind: 'round', outcome: 'loss', mode: 'speed', title: word.toUpperCase(), detail: 'Streak reset' }).then(() => {
              resume();
              nextWord();
            });
          }, wait);
        }
      }
      return { ok: true };
    },
    [fx, guesses, locked, nextWord, phase, playCue, streak, word]
  );

  const skipWord = useCallback(() => {
    if (phase !== 'running' || locked || !word) return;
    const penalized = runRef.current.letters === 'mix';
    playSound('cancel');
    setStreak(0);
    setMissed((m) => [...m, word]);
    setSkipFlash({ id: Date.now(), word, penalized });
    if (penalized) {
      deadline.current -= SPEED_SKIP_PENALTY_MS;
      setBonus({ id: Date.now(), s: SPEED_SKIP_PENALTY_MS / 1000, neg: true });
      const msLeft = deadline.current - performance.now();
      setLeft(msLeft);
      if (msLeft <= 0) {
        endRun();
        return;
      }
    }
    nextWord();
  }, [phase, locked, word, playSound, nextWord, endRun]);

  useEffect(() => {
    if (!skipFlash) return;
    const t = window.setTimeout(() => setSkipFlash(null), 1400);
    return () => window.clearTimeout(t);
  }, [skipFlash]);

  useEffect(() => {
    if (!bonus) return;
    const t = window.setTimeout(() => setBonus(null), 1200);
    return () => window.clearTimeout(t);
  }, [bonus]);

  const heat = Math.min(10, streak);
  const urgent = phase === 'running' && left <= 10_000;
  const winRow = useMemo(() => {
    const i = guesses.findIndex((g) => g.word === word);
    return i >= 0 ? i : null;
  }, [guesses, word]);

  const live = phase === 'running' || phase === 'countdown';
  const steps = howToSteps('speed');
  const hasRunWords = solved.length > 0 || missed.length > 0 || Boolean(unfinishedWord);
  const twoCol = phase !== 'over' || hasRunWords;

  const toggleDef = (targetWord: string, won: boolean) => {
    playSound('click_pallo');
    setOpenDef((cur) => (cur?.word === targetWord ? null : { word: targetWord, won }));
  };

  return (
    <div
      className={cn('relative mx-auto flex w-full max-w-[34rem] flex-col', !live && 'lg:max-w-5xl lg:px-6')}
      style={{ height: 'var(--app-h, 100dvh)', '--heat': heat / 10 } as CSSProperties}
    >
      {/* Heat glow: grows with the streak. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 transition-opacity duration-700"
        style={{
          opacity: phase === 'running' ? 0.15 + heat * 0.07 : 0,
          background: `radial-gradient(120% 70% at 50% 0%, hsl(var(--sun) / ${0.35 + heat * 0.05}), hsl(var(--tomato) / ${0.15 + heat * 0.04}) 45%, transparent 75%)`,
        }}
      />

      <GameBanner
        title="Speed"
        onBack={() => {
          if (phase === 'running') {
            pause();
            setLeaveOpen(true);
            return;
          }
          router.push('/');
        }}
        mode={{
          icon: User,
          label: 'Solo',
          detail: [active.letters === 'mix' ? 'Mixed 3–6' : null, active.noBonus ? 'Strict clock' : null]
            .filter(Boolean)
            .join(' · ') || null,
        }}
        extra={phase === 'running' ? <GiveUpButton onGiveUp={endRun} /> : null}
      >
        {live && (
          <>
            {/* Clock + score */}
            <div className="flex items-center gap-3 py-2">
              <span className={cn('numeral w-16 text-2xl font-extrabold tabular-nums', urgent && 'text-tomato animate-bump')} key={urgent ? Math.ceil(left / 1000) : 'calm'}>
                {fmt(phase === 'running' ? left : START_MS)}
              </span>
              <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
                <div
                  className={cn('absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear', urgent ? 'bg-tomato' : 'bg-sun')}
                  style={{ width: `${Math.min(100, (Math.max(0, phase === 'running' ? left : START_MS) / START_MS) * 100)}%` }}
                />
              </div>
              <span className="flex items-baseline gap-1">
                <span className="numeral text-2xl font-extrabold">{solved.length}</span>
                <span className="text-sm text-ink-soft">solved</span>
              </span>
            </div>
            {/* Streak pips */}
            <div className="flex h-5 items-center gap-1" aria-label={`Streak ${streak}`}>
              {Array.from({ length: Math.max(5, Math.min(10, streak + 1)) }, (_, i) => (
                <span
                  key={i}
                  className={cn('h-2 flex-1 rounded-full border border-ink/40 transition-colors duration-300', i < streak ? (i < 3 ? 'bg-sun' : i < 6 ? 'bg-tomato' : 'bg-pink') : 'bg-transparent')}
                  style={i < streak ? { boxShadow: `0 0 ${4 + i * 1.5}px hsl(var(${i < 3 ? '--sun' : i < 6 ? '--tomato' : '--pink'}))` } : undefined}
                />
              ))}
              {bonus && (
                <span key={bonus.id} className={cn('ml-2 font-display text-sm font-black animate-stamp-in', bonus.neg ? 'text-tomato' : 'text-kelly')}>
                  {bonus.neg ? `−${bonus.s}s` : `+${bonus.s}s`}
                </span>
              )}
            </div>
          </>
        )}
      </GameBanner>

      {skipFlash && (
        <div className="pointer-events-none absolute inset-x-0 top-[34%] z-20 flex justify-center px-4" aria-live="polite">
          <p key={skipFlash.id} className="animate-stamp-in rounded-md border-2 border-ink bg-sun px-3.5 py-1 font-display text-sm font-black text-on-sun shadow-print-sm">
            Skipped · {skipFlash.word.toUpperCase()}{skipFlash.penalized ? ' (−10s)' : ''}
          </p>
        </div>
      )}

      {phase === 'running' && word ? (
        <PlayArea
          wordLength={wordLen}
          maxAttempts={TRIES}
          guesses={guesses}
          canType={!locked && !paused && !leaveOpen}
          roundKey={wordIndex}
          winRow={winRow}
          onSubmit={onSubmit}
          fxMode="speed"
          intensity={heat * 2}
          status={
            <div className="flex items-center gap-2">
              <span className="numeral text-base">{TRIES - guesses.length} left</span>
              <button
                type="button"
                disabled={locked || left <= 0}
                onClick={skipWord}
                className={cn(
                  'inline-flex h-7 items-center rounded-full border-[1.5px] px-2.5 text-[0.7rem] font-black transition-colors disabled:opacity-40',
                  active.letters === 'mix'
                    ? 'border-tomato/70 bg-tomato/15 text-tomato hover:bg-tomato hover:text-on-tomato'
                    : 'border-ink/40 bg-card text-ink hover:border-ink hover:bg-ink/[0.06]'
                )}
              >
                {active.letters === 'mix' ? 'Skip −10s' : 'Skip'}
              </button>
            </div>
          }
        />
      ) : phase === 'countdown' ? (
        <div className="flex flex-1 items-center justify-center">
          <CountdownOverlay count={count} accent="tomato" />
        </div>
      ) : (
        <div className="flex flex-1 items-center overflow-y-auto px-4 py-6 lg:px-0">
          <div className={cn('mx-auto grid w-full max-w-sm items-center gap-8', twoCol ? 'lg:max-w-none lg:grid-cols-2 lg:gap-12' : 'lg:max-w-md')}>
            {/* Left: the intro card, or your results */}
            <div className="flex flex-col gap-5">
              {phase === 'over' ? (
                <div className="overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print">
                  <div className="relative overflow-hidden border-b-2 border-ink bg-tomato px-5 py-4 text-on-tomato">
                    <span className="halftone pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30" aria-hidden />
                    <p className="relative kicker text-sm text-current">Time’s up</p>
                    <p className="relative mt-1 flex items-baseline gap-2">
                      <span className="numeral text-6xl font-black leading-none lg:text-7xl">{solved.length}</span>
                      <span className="font-display text-xl font-bold">{solved.length === 1 ? 'word' : 'words'}</span>
                      {solved.length > prevBest && prevBest > 0 && <span className="stamp ml-auto text-xs text-current">New best</span>}
                    </p>
                  </div>
                  <dl className="grid grid-cols-3 gap-2 px-4 py-4 text-center">
                    {[
                      ['Best streak', String(bestStreak), 'bg-sun text-on-sun'],
                      ['Missed', String(missed.length + (unfinishedWord ? 1 : 0)), 'bg-card'],
                      ['Your best', String(Math.max(best, solved.length)), 'bg-pink text-on-pink'],
                    ].map(([k, v, tone], i) => (
                      <div key={k} className={cn('rounded-lg border-2 border-ink px-1 py-2.5 shadow-print-sm', tone, i === 1 ? 'rotate-1' : '-rotate-1')}>
                        <dd className="numeral text-xl font-black leading-none">{v}</dd>
                        <dt className="mt-1 text-[0.7rem] font-bold opacity-90">{k}</dt>
                      </div>
                    ))}
                  </dl>
                  {unfinishedWord && (
                    <div className="flex items-center justify-between gap-2 border-t-2 border-ink/15 bg-paper px-4 py-2.5 text-sm">
                      <span className="font-semibold text-ink-soft">
                        Word you didn’t find:{' '}
                        <strong className="font-display font-black uppercase tracking-wide text-tomato">
                          {unfinishedWord}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleDef(unfinishedWord, false)}
                        aria-expanded={openDef?.word === unfinishedWord}
                        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2.5 text-xs font-bold text-ink hover:bg-paper-sunk"
                      >
                        <BookOpen className="h-3 w-3" />
                        <span>{openDef?.word === unfinishedWord ? 'Hide' : 'Define'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="overflow-hidden rounded-xl border-2 border-ink bg-card text-left shadow-print">
                  <div className="relative overflow-hidden border-b-2 border-ink bg-tomato px-5 py-4 text-on-tomato lg:py-6">
                    <span className="halftone pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30" aria-hidden />
                    <div className="relative flex items-center gap-3 lg:gap-4">
                      <span className="grid h-12 w-12 -rotate-6 place-items-center rounded-lg border-2 border-ink bg-sun text-on-sun shadow-print-sm lg:h-14 lg:w-14">
                        <Zap className="h-6 w-6 fill-current lg:h-7 lg:w-7" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-2xl font-extrabold leading-none lg:text-[2rem]">Beat the clock</p>
                        <p className="mt-1 text-sm font-semibold opacity-90 lg:text-base">Sweating is allowed.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playSound('pop_tap');
                        setInfo(true);
                      }}
                      className="relative mt-3 inline-flex h-8 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-xs font-bold text-ink shadow-print-sm lg:hidden"
                    >
                      <Info className="h-3.5 w-3.5" strokeWidth={2.75} /> How to play
                    </button>
                  </div>
                  <div className="px-4 py-5 lg:px-6 lg:py-7">
                    <div className="flex justify-center">
                      <DemoGuess size={40} />
                    </div>
                    <SpeedStats best={best} settings={settings} onChange={phase === 'ready' ? setSettings : undefined} className="mt-5" />
                    {phase === 'ready' && (
                      <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border-2 border-ink bg-paper p-1">
                        {(
                          [
                            { v: false, label: '+Bonus time' },
                            { v: true, label: 'No bonus (strict)' },
                          ] as const
                        ).map((opt) => {
                          const on = settings.noBonus === opt.v;
                          return (
                            <button
                              key={String(opt.v)}
                              type="button"
                              onClick={() => {
                                playSound('click_pallo');
                                setSettings({ noBonus: opt.v });
                              }}
                              className={cn(
                                'rounded-lg border-[1.5px] px-2 py-1.5 text-xs font-extrabold transition-colors',
                                on
                                  ? 'border-ink bg-tomato text-on-tomato shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                                  : 'border-transparent text-ink-soft hover:bg-card hover:text-ink'
                              )}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {phase === 'ready' && <SpeedLettersPicker value={settings.letters} onChange={(letters) => setSettings({ letters })} className="mt-4" />}
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                {phase === 'over' && (
                  <button type="button" onClick={() => router.push('/')} className="btn-press h-14 flex-1 bg-card text-base [--press:4px]">
                    <Home className="h-4 w-4" /> Front page
                  </button>
                )}
                <button type="button" onClick={start} className="btn-press h-14 flex-[1.4] bg-tomato text-lg text-on-tomato [--press:4px]">
                  {phase === 'over' ? (
                    <>
                      <RotateCcw className="h-4 w-4" /> Play again
                    </>
                  ) : (
                    'Start'
                  )}
                </button>
              </div>
            </div>

            {/* Right: how it works (desktop), or the words from this run */}
            {phase === 'over' ? (
              hasRunWords && (
                <div className="space-y-4 rounded-xl border-2 border-ink bg-card p-5 shadow-print">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="font-display text-2xl font-extrabold">This run</h2>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-soft">
                        <BookOpen className="h-3.5 w-3.5" /> Tap any word for definition
                      </span>
                    </div>
                    <div className="rule-thick mt-2" />
                  </div>
                  {unfinishedWord && (
                    <section>
                      <p className="kicker text-sm text-tomato">Didn’t find in time</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleDef(unfinishedWord, false)}
                          aria-expanded={openDef?.word === unfinishedWord}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded border-2 border-ink bg-tomato px-2.5 py-1 font-display text-sm font-black uppercase text-on-tomato shadow-print-sm transition-transform hover:-translate-y-px',
                            openDef?.word === unfinishedWord && 'ring-2 ring-cobalt ring-offset-2 ring-offset-card'
                          )}
                        >
                          <span>{unfinishedWord}</span>
                          <BookOpen className="h-3.5 w-3.5 opacity-90" />
                        </button>
                      </div>
                    </section>
                  )}
                  {solved.length > 0 && (
                    <section>
                      <p className="kicker text-sm">Solved</p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {solved.map((w) => {
                          const selected = openDef?.word === w.word;
                          return (
                            <li key={w.word}>
                              <button
                                type="button"
                                onClick={() => toggleDef(w.word, true)}
                                aria-expanded={selected}
                                className={cn(
                                  'flex items-center gap-1.5 rounded border-2 border-ink bg-kelly px-2 py-0.5 font-display text-sm font-bold uppercase text-on-kelly transition-transform hover:-translate-y-px',
                                  selected && 'ring-2 ring-cobalt ring-offset-2 ring-offset-card'
                                )}
                              >
                                {w.word}
                                <span className="font-body text-[0.7rem] font-semibold normal-case opacity-80">{w.tries}/{TRIES}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}
                  {missed.length > 0 && (
                    <section>
                      <p className="kicker text-sm">Missed</p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {missed.map((w) => {
                          const selected = openDef?.word === w;
                          return (
                            <li key={w}>
                              <button
                                type="button"
                                onClick={() => toggleDef(w, false)}
                                aria-expanded={selected}
                                className={cn(
                                  'rounded border-2 border-dashed border-ink/50 bg-paper px-2 py-0.5 font-display text-sm font-bold uppercase text-ink-soft transition-colors hover:border-ink hover:text-ink',
                                  selected && 'border-solid border-ink text-ink ring-2 ring-cobalt ring-offset-2 ring-offset-card'
                                )}
                              >
                                {w}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}
                  {openDef && (
                    <div className="relative rounded-lg border-2 border-ink bg-paper p-3.5 shadow-print-sm animate-press-in">
                      <button
                        type="button"
                        onClick={() => setOpenDef(null)}
                        aria-label="Close definition"
                        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md border border-ink/25 bg-card text-ink-soft hover:border-ink hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <div className="pr-7">
                        <DictionaryDefinition word={openDef.word} isWinState={openDef.won} />
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : (
              <section className="hidden lg:block" aria-labelledby="speed-how">
                <h2 id="speed-how" className="font-display text-2xl font-extrabold">
                  How it works
                </h2>
                <div className="rule-thick mt-2" />
                <HowToList steps={steps} className="mt-5" />
              </section>
            )}
          </div>
        </div>
      )}
      <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="tomato" title="Speed" steps={steps} fixed />

      {phase === 'running' && paused && !leaveOpen && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-paper/80 px-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Game paused"
        >
          <button
            type="button"
            onClick={resumeFromOverlay}
            className="sheet flex max-w-xs flex-col items-center gap-3 p-6 text-center shadow-print transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
          >
            <span className="grid h-12 w-12 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-sun text-on-sun shadow-print-sm">
              <Zap className="h-6 w-6 fill-current" />
            </span>
            <p className="font-display text-3xl font-black leading-none">Paused</p>
            <p className="text-sm font-semibold text-ink-soft">Your clock stopped safely. Tap to jump back in.</p>
            <span className="btn-press mt-1 h-11 w-full bg-tomato px-5 text-base text-on-tomato [--press:3px]">
              Tap to resume
            </span>
          </button>
        </div>
      )}

      <LeaveMatchDialog
        open={leaveOpen}
        onOpenChange={(open) => {
          setLeaveOpen(open);
          if (!open && phase === 'running' && !paused) resume();
        }}
        mode="end-solo"
        onForfeit={endRun}
      />
    </div>
  );
}
