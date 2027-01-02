'use client';

import { Flame, Trophy } from 'lucide-react';

import {
  DemoAtlas,
  DemoBomb,
  DemoBubbles,
  DemoConnections,
  DemoCipher,
  DemoClock,
  DemoCounter,
  DemoCrossword,
  DemoEtymology,
  DemoFlags,
  DemoGreek,
  DemoGuess,
  DemoImposter,
  DemoLanguage,
  DemoMarks,
  DemoOutline,
  DemoPhrasebook,
  DemoPlayers,
  DemoPoints,
  DemoQuiz,
  DemoRack,
  DemoSpanish,
  DemoSplice,
  DemoTaboo,
  DemoTrail,
  DemoTrophy,
  DemoWavelength,
  DemoSpymaster,
  MiniTile,
  TileRow,
  type HowStep,
} from './mode-kit';

export type HowToId =
  | 'solo'
  | 'multiplayer'
  | 'speed'
  | 'rack'
  | 'trail'
  | 'splice'
  | 'asks-letters'
  | 'asks-open'
  | 'crossword-clues'
  | 'crossword-cipher'
  | 'imposter'
  | 'taboo'
  | 'flags'
  | 'outline'
  | 'quiz'
  | 'bomb'
  | 'connections'
  | 'wavelength'
  | 'spymaster'
  | 'atlas'
  | 'etymology'
  | 'language'
  | 'phrasebook'
  | 'greek'
  | 'spanish'
  | 'wordsearch';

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
    case 'crossword-clues':
      return [
        { visual: <DemoCrossword />, text: 'Every seed builds a fresh interlocking crossword grid.' },
        { visual: <DemoBubbles q="1 Across" a="2nd def →" />, text: 'Read the dictionary clue. Flip to a 2nd or 3rd definition whenever more exist.' },
        { visual: <DemoPoints />, text: 'Correct words snap green and lock their crossing letters.' },
      ];
    case 'crossword-cipher':
      return [
        { visual: <DemoCipher />, text: 'Zero clues. Every number stands for the same letter across the grid.' },
        { visual: <DemoCrossword />, text: 'Three starter letters open the door. Fill one square to fill every match.' },
        { visual: <DemoPoints />, text: 'Crack every word cleanly for a sweep bonus.' },
      ];
    case 'imposter':
      return [
        { visual: <DemoImposter />, text: 'Everyone at the table gets the same secret word — except the Imposter.' },
        { visual: <DemoBubbles q="Clue #1" a="Warm" />, text: 'Take turns dropping short clues. Too vague looks shady; too obvious hands it over.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Vote out the bluffer. Caught imposters get one last shot to guess the word.' },
      ];
    case 'taboo':
      return [
        { visual: <DemoTaboo />, text: 'Describe the secret word without saying it or any of the 5 redacted words.' },
        { visual: <DemoBubbles q="Sunday eggs" a="Brunch!" />, text: 'Pass & Play turns one phone into a living-room buzzer; Online enforces clues live.' },
        { visual: <DemoClock label="60s" />, text: 'Score +1 per hit, −1 on a buzz. Ties spark Sudden Death overtime.' },
      ];
    case 'flags':
      return [
        { visual: <DemoFlags />, text: 'Identify crisp national flags fast — 4 Choices or Type It mode.' },
        { visual: <DemoClock label="+100" />, text: 'Speed bonuses and streaks multiply every correct flag.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Race friends in a 10-flag sprint, battle bots, or survive Endless 3-Hearts.' },
      ];
    case 'outline':
      return [
        { visual: <DemoOutline />, text: 'Study the 10m silhouette and free letter-count blanks to guess in 6 tries.' },
        { visual: <DemoBubbles q="Hint ladder" a="Region → Capital → Neighbor" />, text: 'Need help? Unlock Region (−60), Capital (−80), then one Neighbor (−100).' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Tough border? Tap Skip (0 pts) to reveal it and keep the game moving!' },
      ];
    case 'quiz':
      return [
        { visual: <DemoQuiz />, text: 'Lock answers fast before the clock runs out — use your single 50/50 Ink Blot wisely.' },
        { visual: <DemoBubbles q="Final Edition" a="2× Double" />, text: 'Double down on the last question for huge swings (or −150 on a miss).' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Play Solo, Vs Bot, 1v1 Friend Duel, or host a live 2–8 player Party Room.' },
      ];
    case 'bomb':
      return [
        { visual: <DemoBomb />, text: 'Type any valid word containing the sizzling syllable slug before the fuse runs out.' },
        { visual: <DemoClock label="−450ms" />, text: 'Every pass tightens the fuse and heats up the syllable tier. Repeats don’t count.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Clear all 20 Alphabet Rack letters for +1 Heart and +300. Last press standing wins!' },
      ];
    case 'connections':
      return [
        { visual: <DemoConnections />, text: 'Pick 4 tiles that share a hidden headline link — watch for clever red herrings.' },
        { visual: <DemoBubbles q="3 of 4 right" a="One away…" />, text: 'Four mistakes max. Hint highlights 2 tiles from the easiest unsolved tier (−150).' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Play Daily & 40-Edition Archive, Vs Bot, or race a friend 1v1 on the exact same grid.' },
      ];
    case 'wavelength':
      return [
        { visual: <DemoWavelength />, text: 'The Psychic sees a hidden wedge between two extremes and gives one short clue.' },
        { visual: <DemoBubbles q="Cozy at 2 a.m." a="Dial → 82" />, text: 'Drag the 180° press dial to hit the bullseye (±4 = +4 pts, ±10 = +3, ±16 = +2).' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Play online with 2–10 friends or pass one phone in the living room with Left/Right steals!' },
      ];
    case 'spymaster':
      return [
        { visual: <DemoSpymaster />, text: 'Each Desk Chief sees the color keycard showing Cobalt, Pink, neutral, and Retraction leads.' },
        { visual: <DemoBubbles q="OCEAN · 3" a="HARBOR → C" />, text: 'Drop a one-word clue plus a count. Reporters tap up to clue + 1 leads.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Clear all your desk’s leads first — never tap the Retraction card!' },
      ];
    case 'atlas':
      return [
        { visual: <DemoAtlas />, text: 'Spin the plain 2-color blank globe (no country borders drawn!) and drop your pin.' },
        { visual: <DemoBubbles q="Inside border" a="1,000 + ★150" />, text: 'Land inside the country for 1,000 pts — hit near the capital for ★ +150 bonus!' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Switch to Capitals mode to name the highlighted country’s capital.' },
      ];
    case 'etymology':
      return [
        { visual: <DemoEtymology />, text: 'Combine ancient root tiles (like 🐐 GOAT + 🎵 SONG) to deduce the English word.' },
        { visual: <DemoBubbles q="Imposter" a="3 cousins link" />, text: 'Or decode surprising original meanings and catch false root cousins.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: '75 Greek roots plus Latin, Arabic, Nahuatl & myth word stories.' },
      ];
    case 'language':
      return [
        { visual: <DemoLanguage />, text: 'Hear native radio dispatches across 54 languages — from World Scripts to Indian & rare Deep Cuts.' },
        { visual: <DemoBubbles q="Hint 1 → 2" a="Transcribe → 4 Pick" />, text: 'Type with autocomplete for +100 Pure Ear, or unlock text & 4 sound-alike picks.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Every reveal stamps the transcript, translation, and an ear or script tell to remember.' },
      ];
    case 'phrasebook':
      return [
        { visual: <DemoPhrasebook />, text: 'Practice Greek & Spanish across 5 curated drills: Fill-in, Word Meaning, Sentences, Synonyms, and Typing.' },
        { visual: <DemoBubbles q="A1 → C1" a="Greeklish & accents OK" />, text: 'Pick First Steps, Everyday, or Wordsmith — native audio & 0.8× slow replay on every card.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Every completed drill stamps new vocabulary into your Wordbook with 3-star mastery tracking.' },
      ];
    case 'greek':
      return [
        { visual: <DemoGreek />, text: '75 curated Modern Greek drills across Fill-in, Word Meaning, Sentences, Synonyms, and Typing.' },
        { visual: <DemoBubbles q="A1 → C1" a="Greek or Greeklish OK" />, text: 'Every card includes tonos accents, sound guides, native Greek audio & 0.8× slow replay.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Collect stamped Greek words in your personal Wordbook with 3-star mastery.' },
      ];
    case 'spanish':
      return [
        { visual: <DemoSpanish />, text: '75 curated Spanish drills across Fill-in, False Friends, Sentences, Synonyms, and Typing.' },
        { visual: <DemoBubbles q="A1 → C1" a="Accents gently coached" />, text: 'Every card includes native Spanish audio, 0.8× slow replay, and quick-accent typing chips.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Collect stamped Spanish words in your personal Wordbook with 3-star mastery.' },
      ];
    case 'wordsearch':
      return [
        { visual: <span className="flex gap-[3px]"><MiniTile ch="F" state="correct" /><MiniTile ch="I" state="correct" /><MiniTile ch="N" state="correct" /><MiniTile ch="D" state="correct" /></span>, text: 'Hunt every word from the magazine list inside the letter grid.' },
        { visual: <DemoBubbles q="Drag or 2-tap" a="Across · Down · Diag" />, text: 'Swipe straight across a word, or tap its first and last letter.' },
        { visual: <DemoTrophy><Trophy className="h-5 w-5" /></DemoTrophy>, text: 'Play Daily, Endless, Vs Bot, 1v1 Race, or Co-op with a friend!' },
      ];
  }
}
