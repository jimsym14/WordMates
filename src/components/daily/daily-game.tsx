'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays, Newspaper } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useDailyStats } from '@/hooks/use-daily-stats';
import { scoreGuess, type GuessResult } from '@/lib/wordle';
import { isValidGuess } from '@/lib/words/lexicon';
import { getDailyEditionNumber } from '@/lib/daily-word';
import { DailyNewspaperModal } from '@/components/daily/daily-newspaper-modal';
import { PlayArea, type SubmitResult } from '@/components/game/play-area';
import { GameBanner } from '@/components/game/game-banner';
import { useGameDock } from '@/components/dock/corner-dock';
import { revealDuration } from '@/components/game/game-grid';
import { useFx } from '@/components/fx/fx-provider';
import { useSound } from '@/components/sound-provider';
import { useRewards } from '@/components/rewards-provider';
import { useScrollLock } from '@/hooks/use-scroll-lock';

const WORD_LENGTH = 5;
const MAX_GUESSES = 6;

export function DailyGame() {
  useScrollLock();
  const router = useRouter();
  const { user, profile } = useFirebase();
  const { dailyWord, dailyDate, recordWin, recordLoss, savedGuesses, saveProgress } = useDailyStats(profile);
  const fx = useFx();
  const rewards = useRewards();
  const recordRef = useRef<Promise<unknown> | null>(null);
  const { playSound } = useSound();

  const [guesses, setGuesses] = useState<GuessResult[]>([]);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [showPaper, setShowPaper] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const restoredRef = useRef(false);
  const guessesRef = useRef(guesses);
  guessesRef.current = guesses;

  // Restore today's progress once.
  useEffect(() => {
    if (user === undefined) return;
    if (!user || !profile) {
      setInitializing(false);
      return;
    }
    if (!restoredRef.current) {
      restoredRef.current = true;
      if (savedGuesses?.length) setGuesses(savedGuesses as GuessResult[]);
      const today = profile.daily?.history?.[dailyDate];
      if (today) {
        setStatus(today.result);
        setShowPaper(true);
      }
    }
    setInitializing(false);
  }, [user, profile, savedGuesses, dailyDate]);

  const handleSubmit = useCallback(
    async (word: string): Promise<SubmitResult> => {
      if (status !== 'playing') return { ok: false, message: "Today's puzzle is done" };
      if (!(await isValidGuess(word, WORD_LENGTH))) return { ok: false, message: 'Not in our dictionary' };

      const evaluations = scoreGuess(word, dailyWord);
      const entry: GuessResult = {
        word,
        evaluations,
        playerId: profile?.uid || 'guest',
        submittedAt: new Date().toISOString(),
      };
      const next = [...guessesRef.current, entry];
      setGuesses(next);
      void saveProgress(next).catch(() => {});

      const won = word === dailyWord;
      const lost = !won && next.length >= MAX_GUESSES;
      if (won || lost) {
        setStatus(won ? 'won' : 'lost');
        window.setTimeout(() => {
          void fx
            .fire({
              kind: 'game',
              outcome: won ? 'win' : 'loss',
              mode: 'daily',
              title: won ? 'Solved' : dailyWord.toUpperCase(),
              detail: won ? `${next.length}/${MAX_GUESSES}` : 'The word',
            })
            .then(async () => {
              await recordRef.current;
              await rewards.claim({ source: 'daily', id: dailyDate });
              setShowPaper(true);
            });
        }, revealDuration(WORD_LENGTH) + (won ? 650 : 250));
        recordRef.current = (won ? recordWin(next.length) : recordLoss()).catch((e) => console.error('Failed to record daily result', e));
      }
      return { ok: true };
    },
    [dailyDate, dailyWord, fx, profile?.uid, recordLoss, recordWin, rewards, saveProgress, status]
  );

  const winRow = useMemo(() => {
    const i = guesses.findIndex((g) => g.word === dailyWord);
    return i >= 0 ? i : null;
  }, [guesses, dailyWord]);

  const edition = getDailyEditionNumber();
  const dateline = new Date(`${dailyDate}T12:00:00Z`).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const dock = useMemo(
    () => ({
      title: `The Daily Word · No. ${edition}`,
      helpId: 'solo' as const,
      rules: [
        'Find today’s 5-letter word in 6 tries.',
        'Green = exact spot, yellow = in the word elsewhere, grey = not in the word.',
      ],
      leaveLabel: 'Front page',
      onLeave: () => router.push('/'),
    }),
    [edition, router]
  );
  useGameDock(dock);

  if (initializing) {
    return (
      <div className="grid min-h-[100dvh] place-items-center">
        <p className="kicker">Loading…</p>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto flex w-full max-w-[34rem] flex-col" style={{ height: 'var(--app-h, 100dvh)' }}>
        <GameBanner
          title="The Daily Word"
          onBack={() => {
            playSound('quick_pop');
            router.push('/');
          }}
          mode={{ icon: CalendarDays, label: `No. ${edition}`, detail: dateline }}
          extra={
            status !== 'playing' ? (
              <button type="button" onClick={() => setShowPaper(true)} className="inline-flex items-center gap-1 font-semibold text-pink">
                <Newspaper className="h-3.5 w-3.5" /> Results
              </button>
            ) : null
          }
        />

        <PlayArea
          fxMode="daily"
          wordLength={WORD_LENGTH}
          maxAttempts={MAX_GUESSES}
          guesses={guesses}
          canType={status === 'playing' && Boolean(user)}
          roundKey={dailyDate}
          winRow={winRow}
          onSubmit={handleSubmit}
          status={
            status === 'playing' ? (
              <span className="numeral text-base">
                {MAX_GUESSES - guesses.length}{' '}
                <span className="font-body text-sm font-medium text-ink-soft">{MAX_GUESSES - guesses.length === 1 ? 'try left' : 'tries left'}</span>
              </span>
            ) : (
              <span className={status === 'won' ? 'text-kelly' : 'text-tomato'}>{status === 'won' ? 'Solved' : 'Missed it'}</span>
            )
          }
        />
      </div>

      <DailyNewspaperModal
        manualOpen={showPaper && status !== 'playing'}
        preventAutoOpen
        resultState={status === 'playing' ? null : status}
        onClose={() => setShowPaper(false)}
      />
    </>
  );
}
