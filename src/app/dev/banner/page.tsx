'use client';

/** Dev-only: every game-header shape side by side, plus a board with a bonus letter. */

import { useCallback, useState } from 'react';
import { notFound } from 'next/navigation';
import { Crown, Swords, User } from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { PlayArea, type SubmitResult } from '@/components/game/play-area';
import { isValidGuess } from '@/lib/words/lexicon';
import { scoreGuess, type GuessScore } from '@/lib/wordle';

const noop = () => undefined;

export default function BannerProof() {
  if (process.env.NODE_ENV === 'production') notFound();
  const [guesses, setGuesses] = useState<{ word: string; evaluations: GuessScore[] }[]>([]);
  const onSubmit = useCallback(async (w: string): Promise<SubmitResult> => {
    if (!(await isValidGuess(w, 5))) return { ok: false, message: 'Not in our dictionary' };
    setGuesses((g) => [...g, { word: w, evaluations: scoreGuess(w, 'crane') }]);
    return { ok: true };
  }, []);
  return (
    <div className="mx-auto w-full max-w-[34rem] space-y-6 pb-10">
      <GameBanner
        title="Twenty-One"
        onBack={noop}
        mode={{ icon: Swords, label: 'Vs friend', detail: 'Anything goes' }}
        players={[
          { id: 'a', name: 'licisucksatwordle', label: 'licisucksatwordle', here: true },
          { id: 'b', name: 'gatitos', label: 'gatitos', here: false },
        ]}
      />
      <GameBanner
        title="WordMates"
        onBack={noop}
        mode={{ icon: Swords, label: 'Versus', detail: '5 letters' }}
        round={{ current: 2, total: 3 }}
        clock="0:42"
        players={[
          { id: 'a', name: 'dimitri', label: 'dimitri', here: true, active: true, score: 1, clock: '0:31' },
          { id: 'b', name: 'gatitos', label: 'gatitos', here: true, score: 0, clock: '1:02' },
        ]}
        watching={2}
      />
      <GameBanner title="Rack" onBack={noop} mode={{ icon: User, label: 'Co-op', detail: '1 min' }} together players={[
        { id: 'a', name: 'dimitri', label: 'dimitri', here: true, clock: '12 words' },
        { id: 'b', name: 'Waiting for a friend', pending: true },
      ]} />
      <GameBanner title="Trail" onBack={noop} mode={{ icon: User, label: 'Vs bot', detail: '80s' }} players={[
        { id: 'a', name: 'dimitri', label: 'dimitri', here: true },
        { id: 'bot', name: 'Steady bot', bot: true, here: true },
      ]} />
      <div className="flex h-[640px] flex-col">
        <GameBanner title="WordMates" onBack={noop} mode={{ icon: Crown, label: 'Solo', detail: '5 letters' }} />
        <PlayArea wordLength={5} maxAttempts={6} guesses={guesses} canType roundKey="1" hint={{ index: 2, letter: 'a' }} onSubmit={onSubmit} status={<span>{6 - guesses.length} tries left</span>} />
      </div>
    </div>
  );
}
