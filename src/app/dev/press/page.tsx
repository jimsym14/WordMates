'use client';

/**
 * Dev-only proving page for the play surface: renders PlayArea against a fixed
 * word with a simulated teammate, without Firebase or sign-in. Not reachable in
 * production builds (AuthGate only opens /dev routes in development).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { notFound } from 'next/navigation';

import { PlayArea, type SubmitResult } from '@/components/game/play-area';
import { revealDuration, type PeerRow } from '@/components/game/game-grid';
import { PaperConfetti } from '@/components/game/paper-confetti';
import { DailyNewspaperModal } from '@/components/daily/daily-newspaper-modal';
import { isValidGuess } from '@/lib/words/lexicon';
import { scoreGuess, type GuessScore } from '@/lib/wordle';

const SOLUTION = 'crane';

export default function PressProofPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  const [guesses, setGuesses] = useState<{ word: string; evaluations: GuessScore[] }[]>([]);
  const [peerMode, setPeerMode] = useState<'off' | 'coop' | 'pvp'>('coop');
  const [peerText, setPeerText] = useState('');
  const [confetti, setConfetti] = useState(false);
  const [theirTurn, setTheirTurn] = useState(false);

  // Simulated teammate typing a word, letter by letter.
  useEffect(() => {
    if (peerMode === 'off') return;
    const word = 'slate';
    let i = 0;
    const id = window.setInterval(() => {
      i = (i + 1) % (word.length + 3);
      setPeerText(word.slice(0, Math.min(i, word.length)));
    }, 380);
    return () => window.clearInterval(id);
  }, [peerMode]);

  const peer: PeerRow | null = useMemo(() => {
    if (peerMode === 'off' || !peerText) return null;
    return { letters: peerText, masked: peerMode === 'pvp' };
  }, [peerMode, peerText]);

  const onSubmit = useCallback(async (word: string): Promise<SubmitResult> => {
    if (!(await isValidGuess(word, 5))) return { ok: false, message: 'Not in our dictionary' };
    setGuesses((g) => [...g, { word, evaluations: scoreGuess(word, SOLUTION) }]);
    if (word === SOLUTION) window.setTimeout(() => setConfetti(true), revealDuration(5) + 200);
    return { ok: true };
  }, []);

  const winRow = guesses.findIndex((g) => g.word === SOLUTION);

  return (
    <div className="mx-auto flex w-full max-w-[34rem] flex-col" style={{ height: 'var(--app-h, 100dvh)' }}>
      <header className="shrink-0 px-3 pt-safe">
        <div className="flex items-center justify-between py-2">
          <h1 className="masthead text-[1.9rem]">Press proof</h1>
          <div className="flex gap-1 text-xs font-semibold">
            {(['off', 'coop', 'pvp'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPeerMode(m)}
                className={`rounded-md border-2 border-ink px-2 py-1 ${peerMode === m ? 'bg-ink text-paper' : ''}`}
              >
                {m}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setTheirTurn((t) => !t)}
              className={`rounded-md border-2 border-ink px-2 py-1 ${theirTurn ? 'bg-ink text-paper' : ''}`}
            >
              turn
            </button>
            <button
              type="button"
              onClick={() => {
                setGuesses([]);
                setConfetti(false);
              }}
              className="rounded-md border-2 border-ink px-2 py-1"
            >
              reset
            </button>
          </div>
        </div>
        <div className="rule-double" />
      </header>
      <PlayArea
        wordLength={5}
        maxAttempts={6}
        guesses={guesses}
        canType={!theirTurn && winRow < 0 && guesses.length < 6}
        roundKey="proof"
        peer={peer}
        winRow={winRow >= 0 ? winRow : null}
        onSubmit={onSubmit}
        status={<span className="numeral text-base">{6 - guesses.length} tries left</span>}
      />
      {confetti && <PaperConfetti />}
      <DailyNewspaperModal manualOpen={confetti} preventAutoOpen resultState="won" onClose={() => setConfetti(false)} />
    </div>
  );
}
