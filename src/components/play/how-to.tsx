'use client';

import { Flame, Trophy } from 'lucide-react';

import {
  DemoBubbles,
  DemoClock,
  DemoCounter,
  DemoGuess,
  DemoMarks,
  DemoPlayers,
  DemoPoints,
  DemoRack,
  DemoSplice,
  DemoTrail,
  DemoTrophy,
  MiniTile,
  TileRow,
  type HowStep,
} from './mode-kit';

export type HowToId = 'solo' | 'multiplayer' | 'speed' | 'rack' | 'trail' | 'splice' | 'asks-letters' | 'asks-open';

/** Three short steps per mode, each shown next to a moving piece of the game. */
export function howToSteps(id: HowToId): HowStep[] {
  switch (id) {
    case 'solo':
      return [
        { visual: <DemoGuess />, text: 'Type any real word and press Enter.' },
        { visual: <DemoMarks />, text: 'Green is in the right spot, yellow is in the word, grey is out.' },
        { visual: <TileRow word="TRACE" marks={['correct', 'correct', 'correct', 'correct', 'correct']} />, text: 'Find it in six tries.' },
      ];
    case 'multiplayer':
      return [
        { visual: <DemoPlayers />, text: 'Same secret word for everyone at the table.' },
        { visual: <DemoMarks />, text: 'Green is in the right spot, yellow is in the word, grey is out.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Versus: first to solve wins the round. Co-op: solve it together.' },
      ];
    case 'speed':
      return [
        { visual: <DemoClock label="5:00" />, text: 'Pick a word length and difficulty — 1 min per letter on Normal. Six tries per word.' },
        { visual: <DemoClock label="+8s" />, text: 'Every solve adds time. Fewer tries add more.' },
        { visual: <span className="flex items-center gap-1 font-black text-tomato"><Flame className="h-6 w-6" />×4</span>, text: 'Solve in a row to build a streak. A miss resets it.' },
      ];
    case 'rack':
      return [
        { visual: <DemoRack />, text: 'Tap letters from the rack to build a word, then Enter.' },
        { visual: <DemoPoints />, text: 'Three letters or more. Longer words score far more.' },
        { visual: <DemoClock label="60s" />, text: 'Find as many as you can in 60 seconds.' },
      ];
    case 'trail':
      return [
        { visual: <DemoTrail />, text: 'Slide your finger through touching letters. Diagonals count.' },
        { visual: <span className="flex gap-[3px]"><MiniTile ch="C" state="correct" /><MiniTile ch="A" state="correct" /><MiniTile ch="R" state="correct" /><MiniTile ch="E" state="correct" /></span>, text: 'Let go to score. Each letter once per word.' },
        { visual: <DemoClock label="80s" />, text: '80 seconds. Longer trails score more.' },
      ];
    case 'splice':
      return [
        { visual: <DemoSplice />, text: 'Hold a block to lift it, slide it, let go to drop it.' },
        { visual: <span className="flex gap-[3px]"><MiniTile ch="P" state="correct" /><MiniTile ch="L" state="correct" /><MiniTile ch="A" state="correct" /><MiniTile ch="Y" state="correct" /></span>, text: 'Any row or column that spells a word turns green and scores.' },
        { visual: <DemoPoints />, text: 'Several words at once all count. Longer is better.' },
      ];
    case 'asks-letters':
      return [
        { visual: <span className="flex gap-[3px]">{'?????'.split('').map((c, i) => <MiniTile key={i} ch={c} />)}</span>, text: 'There’s a hidden five-letter word.' },
        { visual: <DemoBubbles q="Has an E?" a="Yes, 1" />, text: 'Ask about letters, positions and order.' },
        { visual: <DemoCounter />, text: '21 questions. A guess costs one too.' },
      ];
    case 'asks-open':
      return [
        { visual: <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-sun text-xl font-black text-on-sun">?</span>, text: 'Your friend picks a person, place or thing.' },
        { visual: <DemoBubbles q="Is it alive?" a="No" />, text: 'Ask anything in your own words. They answer.' },
        { visual: <DemoCounter />, text: 'Name it within 21 questions to win.' },
      ];
  }
}
