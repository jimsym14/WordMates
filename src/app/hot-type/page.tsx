'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Flame, Home, Pause, Play, RotateCcw } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { useSound } from '@/components/sound-provider';
import { BombStage } from '@/components/play/bomb-stage';
import { GamePanel } from '@/components/play/game-surface';
import { LeaveMatchDialog } from '@/components/play/leave-match-dialog';
import { loadPlayDictionary } from '@/lib/play/dictionary';
import {
  applyAlphabetProgress,
  BOMB_PACES,
  BOMB_RULES,
  bombFuseMs,
  pickBombSyllable,
  scoreBombWord,
  validateBombWord,
  type BombPace,
  type BombTier,
} from '@/lib/play/bomb';
import { cn } from '@/lib/utils';

const BEST_KEY = 'wm:hot-type-best:v1';

interface BestRecord {
  score: number;
  words: number;
}

function readBest(pace: BombPace): BestRecord {
  if (typeof window === 'undefined') return { score: 0, words: 0 };
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return { score: 0, words: 0 };
    const map = JSON.parse(raw) as Record<string, BestRecord>;
    return map[pace] ?? { score: 0, words: 0 };
  } catch {
    return { score: 0, words: 0 };
  }
}

function saveBest(pace: BombPace, rec: BestRecord) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, BestRecord>) : {};
    const prev = map[pace] ?? { score: 0, words: 0 };
    if (rec.score > prev.score || rec.words > prev.words) {
      map[pace] = {
        score: Math.max(prev.score, rec.score),
        words: Math.max(prev.words, rec.words),
      };
      window.localStorage.setItem(BEST_KEY, JSON.stringify(map));
    }
  } catch {
    /* ignore */
  }
}

export default function HotTypeSoloPage() {
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();

  const [dict, setDict] = useState<Set<string> | null>(null);
  const [dictError, setDictError] = useState(false);
  const [pace, setPace] = useState<BombPace>('standard');
  const [phase, setPhase] = useState<'ready' | 'live' | 'over'>('ready');
  const [paused, setPaused] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const [hearts, setHearts] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [turnNumber, setTurnNumber] = useState(0);
  const [syllable, setSyllable] = useState('');
  const [tier, setTier] = useState<BombTier>('common');
  const [fuseMs, setFuseMs] = useState(BOMB_PACES.standard.seconds * 1000);
  const [remainingMs, setRemainingMs] = useState(BOMB_PACES.standard.seconds * 1000);
  const [usedWords, setUsedWords] = useState<string[]>([]);
  const [lettersHit, setLettersHit] = useState<string[]>([]);
  const [racksCleared, setRacksCleared] = useState(0);
  const [longestWord, setLongestWord] = useState('');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [rackFlash, setRackFlash] = useState(false);
  const [best, setBest] = useState<BestRecord>({ score: 0, words: 0 });
  const lastTickRef = useRef<number>(Date.now());

  useEffect(() => {
    setBest(readBest(pace));
  }, [pace]);

  useEffect(() => {
    let alive = true;
    loadPlayDictionary()
      .then((d) => {
        if (alive) setDict(d);
      })
      .catch(() => {
        if (alive) setDictError(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Auto-pause on tab hide / blur so solo runs stay calm & fair.
  useEffect(() => {
    if (phase !== 'live') return;
    const pause = () => setPaused(true);
    const onVis = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', pause);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', pause);
    };
  }, [phase]);

  const dock = useMemo(
    () => ({
      title: 'Hot Type · Solo Survival',
      helpId: 'bomb' as const,
      rules: BOMB_RULES,
      leaveLabel: 'Leave',
      onLeave: () => router.push('/games?tab=party'),
    }),
    [router],
  );
  useGameDock(dock);

  const startRun = useCallback(() => {
    const picked = pickBombSyllable(0, '', (m) => Math.floor(Math.random() * m));
    const initialFuse = bombFuseMs(pace, 0, 2);
    setHearts(3);
    setScore(0);
    setStreak(0);
    setTurnNumber(0);
    setSyllable(picked.syllable);
    setTier(picked.tier);
    setFuseMs(initialFuse);
    setRemainingMs(initialFuse);
    setUsedWords([]);
    setLettersHit([]);
    setRacksCleared(0);
    setLongestWord('');
    setDraft('');
    setError(null);
    setPaused(false);
    lastTickRef.current = Date.now();
    setPhase('live');
    playSound('ready');
  }, [pace, playSound]);

  // Smooth local timer respecting pause.
  useEffect(() => {
    if (phase !== 'live' || paused) return;
    lastTickRef.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.min(250, now - lastTickRef.current);
      lastTickRef.current = now;
      setRemainingMs((prev) => Math.max(0, prev - dt));
    }, 60);
    return () => window.clearInterval(id);
  }, [phase, paused]);

  // Handle fuse explosion when remainingMs hits 0.
  useEffect(() => {
    if (phase !== 'live' || paused || remainingMs > 0) return;
    playSound('cancel');
    triggerHaptic('warning');
    const nextHearts = hearts - 1;
    setStreak(0);
    if (nextHearts <= 0) {
      setHearts(0);
      setPhase('over');
      const rec = { score, words: usedWords.length };
      saveBest(pace, rec);
      setBest(readBest(pace));
      return;
    }
    setHearts(nextHearts);
    const nextTurn = turnNumber + 1;
    const picked = pickBombSyllable(nextTurn, syllable, (m) => Math.floor(Math.random() * m));
    const nextFuse = bombFuseMs(pace, nextTurn, 2);
    setTurnNumber(nextTurn);
    setSyllable(picked.syllable);
    setTier(picked.tier);
    setFuseMs(nextFuse);
    setRemainingMs(nextFuse);
    setDraft('');
    setError('BOOM! Lost a heart — fresh slug!');
    lastTickRef.current = Date.now();
  }, [phase, paused, remainingMs, hearts, score, usedWords.length, pace, turnNumber, syllable, playSound, triggerHaptic]);

  const handleSubmit = useCallback(() => {
    if (phase !== 'live' || paused || !dict) return;
    const check = validateBombWord(draft, syllable, usedWords, dict);
    if (!check.ok) {
      playSound('cancel');
      triggerHaptic('warning');
      setError(check.message);
      setShake(true);
      window.setTimeout(() => setShake(false), 320);
      return;
    }
    const basePts = scoreBombWord(check.word, tier, remainingMs, fuseMs, streak);
    const alpha = applyAlphabetProgress(lettersHit, check.word);
    const bonusPts = alpha.cleared ? 300 : 0;
    const nextHearts = alpha.cleared && hearts < 3 ? hearts + 1 : hearts;
    if (alpha.cleared) {
      setRackFlash(true);
      setRacksCleared((r) => r + 1);
      window.setTimeout(() => setRackFlash(false), 1300);
      playSound('ready');
    } else {
      playSound('success_green');
    }
    triggerHaptic('success');

    const nextTurn = turnNumber + 1;
    const picked = pickBombSyllable(nextTurn, syllable, (m) => Math.floor(Math.random() * m));
    const nextFuse = bombFuseMs(pace, nextTurn, 2);

    setScore((s) => s + basePts + bonusPts);
    setStreak((st) => st + 1);
    setHearts(nextHearts);
    setLettersHit(alpha.nextLetters);
    setUsedWords((u) => [...u, check.word]);
    setLongestWord((w) => (check.word.length > w.length ? check.word : w));
    setTurnNumber(nextTurn);
    setSyllable(picked.syllable);
    setTier(picked.tier);
    setFuseMs(nextFuse);
    setRemainingMs(nextFuse);
    setDraft('');
    setError(null);
    lastTickRef.current = Date.now();
  }, [phase, paused, dict, draft, syllable, usedWords, tier, remainingMs, fuseMs, streak, lettersHit, hearts, turnNumber, pace, playSound, triggerHaptic]);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Hot Type"
        onBack={() => (phase === 'live' ? setLeaveOpen(true) : router.push('/games?tab=party'))}
        mode={{ icon: Flame, label: 'Solo Survival', detail: BOMB_PACES[pace].label }}
        extra={
          phase === 'live' ? (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="game-pill h-8 px-2.5"
              aria-label={paused ? 'Resume' : 'Pause'}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          ) : null
        }
      />

      {phase === 'ready' && (
        <section className="mx-auto mt-6 w-full max-w-md space-y-4">
          <div className="sheet board-paper game-stage p-5 text-center">
            <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-tomato text-on-tomato shadow-print-sm">
              <Flame className="h-7 w-7" />
            </div>
            <h1 className="mt-3 font-display text-3xl font-black leading-none">Hot Type</h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              Keep the press running before the fuse burns out. Clear all 20 Alphabet Rack letters for +1 ♥!
            </p>

            <div className="mt-4">
              <p className="text-xs font-extrabold text-ink-soft">Fuse pace</p>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {(['fast', 'standard', 'chill'] as BombPace[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setPace(p);
                    }}
                    className={cn(
                      'game-tile flex h-12 flex-col items-center justify-center text-xs font-black',
                      pace === p && 'bg-tomato text-on-tomato',
                    )}
                    data-selected={pace === p ? 'true' : undefined}
                  >
                    <span>{BOMB_PACES[p].label}</span>
                    <span className="numeral opacity-85">{BOMB_PACES[p].seconds}s</span>
                  </button>
                ))}
              </div>
            </div>

            {best.score > 0 && (
              <p className="game-pill mt-4 bg-sun/30">
                Best ({BOMB_PACES[pace].label}): {best.score.toLocaleString()} pts · {best.words} words
              </p>
            )}

            {dictError ? (
              <p className="mt-4 text-xs font-bold text-tomato">Couldn’t load the dictionary. Check your connection.</p>
            ) : (
              <button
                type="button"
                disabled={!dict}
                onClick={startRun}
                className="btn-press mt-5 h-13 w-full bg-tomato text-base text-on-tomato [--press:4px]"
              >
                {dict ? 'Start survival' : 'Loading dictionary…'}
              </button>
            )}
          </div>
        </section>
      )}

      {phase === 'live' && (
        <div className="relative mt-2">
          <BombStage
            syllable={syllable}
            tier={tier}
            remainingMs={remainingMs}
            totalMs={fuseMs}
            paused={paused}
            isMyTurn
            activeName="You"
            draft={draft}
            onDraftChange={(v) => {
              setDraft(v);
              if (error) setError(null);
            }}
            onSubmit={handleSubmit}
            error={error}
            shake={shake}
            hearts={hearts}
            maxHearts={3}
            score={score}
            streak={streak}
            lettersHit={lettersHit}
            rackFlash={rackFlash}
            recentWords={usedWords}
          />

          {paused && (
            <div className="fixed inset-0 z-40 grid place-items-center bg-ink/55 p-4 backdrop-blur-[2px]">
              <GamePanel className="w-full max-w-xs p-5 text-center shadow-print">
                <p className="font-display text-2xl font-black">Paused</p>
                <p className="mt-1 text-xs font-semibold text-ink-soft">
                  The fuse pauses cleanly whenever you switch tabs.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    lastTickRef.current = Date.now();
                    setPaused(false);
                  }}
                  className="btn-press mt-4 h-11 w-full bg-tomato text-on-tomato [--press:3px]"
                >
                  <Play className="h-4 w-4" /> Resume
                </button>
              </GamePanel>
            </div>
          )}
        </div>
      )}

      {phase === 'over' && (
        <section className="mx-auto mt-6 w-full max-w-md space-y-4">
          <div className="sheet board-paper game-stage p-5 text-center">
            <span className="stamp text-2xl text-tomato">Fuse out</span>
            <p className="numeral mt-3 text-5xl font-black">{score.toLocaleString()}</p>
            <p className="mt-1 text-sm font-bold text-ink-soft">
              {usedWords.length} words stamped · {racksCleared} rack{racksCleared === 1 ? '' : 's'} cleared
              {longestWord ? ` · best: ${longestWord.toUpperCase()}` : ''}
            </p>
            <p className="game-pill mt-3 bg-sun/35">
              Personal best: {best.score.toLocaleString()} pts ({best.words} words)
            </p>
            <div className="mt-5 space-y-2">
              <button type="button" onClick={startRun} className="btn-press h-12 w-full bg-tomato text-on-tomato [--press:4px]">
                <RotateCcw className="h-4 w-4" /> Run it back
              </button>
              <button type="button" onClick={() => router.push('/games?tab=party')} className="btn-press h-11 w-full bg-card [--press:3px]">
                <Home className="h-4 w-4" /> Back to Arcade
              </button>
            </div>
          </div>
        </section>
      )}

      <LeaveMatchDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        mode="end-solo"
        title="Leave Hot Type?"
        description="Your current survival run will end."
        onForfeit={() => router.push('/games?tab=party')}
      />
    </div>
  );
}
