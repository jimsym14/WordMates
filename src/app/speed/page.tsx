'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { Info, User, Zap } from 'lucide-react';

import { PlayArea, type SubmitResult } from '@/components/game/play-area';
import { GameBanner } from '@/components/game/game-banner';
import { revealDuration } from '@/components/game/game-grid';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { getAnswers } from '@/lib/words/answers';
import { isValidGuess } from '@/lib/words/lexicon';
import { scoreGuess, type GuessResult } from '@/lib/wordle';
import { cn } from '@/lib/utils';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { DemoGuess, ModeInfoPanel } from '@/components/play/mode-kit';
import { howToSteps } from '@/components/play/how-to';

/**
 * Speed Edition: solve as many five-letter words as you can before the clock runs out.
 * Every solve adds time; solves in a row build a streak that raises the pitch,
 * the glow and the size of every effect.
 */

const LENGTH = 5;
const TRIES = 6;
const START_MS = 120_000;
const BEST_KEY = 'wm-speed-best';

type Phase = 'ready' | 'countdown' | 'running' | 'over';

const bonusMs = (tries: number) => Math.max(5, 16 - (tries - 1) * 2) * 1000;

function pickWord(used: Set<string>) {
  const pool = getAnswers(LENGTH);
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

  const [phase, setPhase] = useState<Phase>('ready');
  const [count, setCount] = useState(3);
  const [info, setInfo] = useState(false);
  const [word, setWord] = useState('');
  const [wordIndex, setWordIndex] = useState(0);
  const [guesses, setGuesses] = useState<GuessResult[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [solved, setSolved] = useState<{ word: string; tries: number }[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [left, setLeft] = useState(START_MS);
  const [bonus, setBonus] = useState<{ id: number; s: number } | null>(null);
  const [best, setBest] = useState(0);
  const [locked, setLocked] = useState(false);

  const deadline = useRef(0);
  const pausedAt = useRef<number | null>(null);
  const used = useRef(new Set<string>());
  const runId = useRef('');
  const lastWarn = useRef(0);

  useEffect(() => {
    setBest(Number(localStorage.getItem(BEST_KEY) ?? 0) || 0);
  }, []);

  const nextWord = useCallback(() => {
    const w = pickWord(used.current);
    used.current.add(w);
    setWord(w);
    setGuesses([]);
    setWordIndex((i) => i + 1);
    setLocked(false);
  }, []);

  const start = useCallback(() => {
    playSound('ready');
    used.current = new Set();
    runId.current = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-z0-9-]/gi, '');
    setSolved([]);
    setMissed([]);
    setStreak(0);
    setBestStreak(0);
    setLeft(START_MS);
    setCount(3);
    setPhase('countdown');
  }, [playSound]);

  // 3, 2, 1, go.
  useEffect(() => {
    if (phase !== 'countdown') return;
    playCue({ kind: 'countdown', step: count });
    if (count <= 0) {
      deadline.current = performance.now() + START_MS;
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
      if (ms <= 0) setPhase('over');
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, playCue]);

  // Finish: big moment, reward, best score.
  useEffect(() => {
    if (phase !== 'over') return;
    const n = solved.length;
    if (n > best) {
      localStorage.setItem(BEST_KEY, String(n));
      setBest(n);
    }
    void (async () => {
      await fx.fire({
        kind: 'game',
        outcome: n > 0 ? 'win' : 'loss',
        mode: 'speed',
        title: `${n} ${n === 1 ? 'word' : 'words'}`,
        detail: n > best && best > 0 ? 'New best' : bestStreak > 1 ? `Best streak ${bestStreak}` : undefined,
      });
      if (n > 0) await rewards.claim({ source: 'speed', id: runId.current, solved: n, best: bestStreak });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const onSubmit = useCallback(
    async (guess: string): Promise<SubmitResult> => {
      if (phase !== 'running' || locked) return { ok: false, message: 'Hold on' };
      if (!(await isValidGuess(guess, LENGTH))) return { ok: false, message: 'Not in our dictionary' };
      const evaluations = scoreGuess(guess, word);
      const entry: GuessResult = { word: guess, evaluations, playerId: 'me', submittedAt: new Date().toISOString() };
      const next = [...guesses, entry];
      setGuesses(next);
      const won = guess === word;
      if (won || next.length >= TRIES) {
        setLocked(true);
        const wait = revealDuration(LENGTH) + (won ? 420 : 200);
        if (won) {
          const s = streak + 1;
          const add = bonusMs(next.length);
          deadline.current += add;
          window.setTimeout(() => {
            setStreak(s);
            setBestStreak((b) => Math.max(b, s));
            setSolved((list) => [...list, { word, tries: next.length }]);
            setBonus({ id: Date.now(), s: add / 1000 });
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

  return (
    <div
      className="relative mx-auto flex w-full max-w-[34rem] flex-col"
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
        onBack={() => router.push('/')}
        mode={{ icon: User, label: 'Solo', detail: `${LENGTH} letters, ${TRIES} tries each` }}
      >
        {/* Clock + score */}
        <div className="flex items-center gap-3 py-2">
          <span className={cn('numeral w-16 text-2xl font-extrabold tabular-nums', urgent && 'text-tomato animate-bump')} key={urgent ? Math.ceil(left / 1000) : 'calm'}>
            {fmt(phase === 'running' ? left : phase === 'over' ? 0 : START_MS)}
          </span>
          <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
            <div
              className={cn('absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear', urgent ? 'bg-tomato' : 'bg-sun')}
              style={{ width: `${Math.min(100, (Math.max(0, phase === 'running' ? left : 0) / START_MS) * 100)}%` }}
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
            <span key={bonus.id} className="ml-2 font-display text-sm font-black text-kelly animate-stamp-in">
              +{bonus.s}s
            </span>
          )}
        </div>
      </GameBanner>

      {phase === 'running' && word ? (
        <PlayArea
          wordLength={LENGTH}
          maxAttempts={TRIES}
          guesses={guesses}
          canType={!locked}
          roundKey={wordIndex}
          winRow={winRow}
          onSubmit={onSubmit}
          fxMode="speed"
          intensity={heat * 2}
          status={<span className="numeral text-base">{TRIES - guesses.length} left</span>}
        />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
          {phase === 'countdown' ? (
            <span key={count} className="numeral text-[7rem] font-black leading-none animate-stamp-in">
              {count > 0 ? count : 'Go'}
            </span>
          ) : (
            <>
              {phase === 'over' ? (
                <div className="w-full max-w-sm">
                  <p className="numeral text-6xl font-black">{solved.length}</p>
                  <p className="text-ink-soft">words · best streak {bestStreak} · personal best {best}</p>
                  {(solved.length > 0 || missed.length > 0) && (
                    <ul className="mt-5 flex flex-wrap justify-center gap-1.5">
                      {solved.map((s) => (
                        <li key={s.word} className="rounded border-2 border-ink bg-kelly px-2 py-0.5 font-display text-sm font-bold uppercase text-on-kelly">
                          {s.word}
                        </li>
                      ))}
                      {missed.map((w) => (
                        <li key={w} className="rounded border-2 border-dashed border-ink/40 px-2 py-0.5 font-display text-sm font-bold uppercase text-ink-soft line-through">
                          {w}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <div className="relative w-full max-w-sm overflow-hidden rounded-xl border-2 border-ink bg-card text-left shadow-print">
                  <div className="relative overflow-hidden border-b-2 border-ink bg-tomato px-4 pb-4 pt-4 text-on-tomato">
                    <span className="halftone pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30" aria-hidden />
                    <div className="relative flex items-center gap-3">
                      <span className="grid h-12 w-12 -rotate-6 place-items-center rounded-lg border-2 border-ink bg-sun text-on-sun shadow-print-sm">
                        <Zap className="h-6 w-6 fill-current" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-2xl font-extrabold leading-none">Beat the clock</p>
                        <p className="mt-1 text-sm font-semibold opacity-90">Solve fast, earn time, chain streaks</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playSound('pop_tap');
                        setInfo(true);
                      }}
                      className="relative mt-3 inline-flex h-8 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-xs font-bold text-ink shadow-print-sm"
                    >
                      <Info className="h-3.5 w-3.5" strokeWidth={2.75} /> How to play
                    </button>
                  </div>
                  <div className="px-4 py-4">
                    <div className="flex justify-center"><DemoGuess size={36} /></div>
                    <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                      {[
                        ['Clock', '2:00', 'bg-sun text-on-sun'],
                        ['Per solve', '+5–16s', 'bg-kelly text-on-kelly'],
                        ['Your best', String(best), 'bg-pink text-on-pink'],
                      ].map(([k, v, tone], i) => (
                        <div key={k} className={cn('rounded-lg border-2 border-ink px-1 py-2 shadow-print-sm', tone, i === 1 ? 'rotate-1' : '-rotate-1')}>
                          <dd className="numeral text-xl font-black leading-none">{v}</dd>
                          <dt className="mt-1 text-[0.7rem] font-bold opacity-90">{k}</dt>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              )}
              <button type="button" onClick={start} className="btn-press h-14 w-full max-w-sm bg-tomato text-lg text-on-tomato [--press:4px]">
                {phase === 'over' ? 'Play again' : 'Start'}
              </button>
            </>
          )}
        </div>
      )}
      <ModeInfoPanel open={info} onClose={() => setInfo(false)} accent="tomato" title="Speed" steps={howToSteps('speed')} />
    </div>
  );
}
