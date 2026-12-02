/**
 * The word games beyond the classic guessing grid. Shared by client and server.
 *
 * Every game can be played four ways:
 *   solo  – just you, for a personal best
 *   bot   – you against a computer player on the same board
 *   pvp   – you against a friend on the same board; each plays in their own time
 *   coop  – you and a friend share one score (and, in Twenty-One, one question budget)
 */

export type WordGameId = 'rack' | 'trail' | 'splice' | 'asks';
export type PlayStyle = 'solo' | 'bot' | 'pvp' | 'coop';
export type BotLevel = 'easy' | 'steady' | 'sharp';

export interface WordGameDef {
  id: WordGameId;
  name: string;
  blurb: string;
  rules: string[];
  accent: 'sun' | 'kelly' | 'cobalt' | 'pink';
  /** Seconds on the clock; null for untimed games. */
  seconds: number | null;
}

export const WORD_GAMES: WordGameDef[] = [
  {
    id: 'rack',
    name: 'Rack',
    blurb: 'Words from six letters',
    rules: ['Use the six letters to make words of 3 to 6 letters.', 'Longer words score far more.', 'You have 60 seconds.'],
    accent: 'sun',
    seconds: 60,
  },
  {
    id: 'trail',
    name: 'Trail',
    blurb: 'Trace words on a 4×4 grid',
    rules: ['Drag through touching letters, diagonals included.', 'A letter can’t be used twice in one word.', 'You have 80 seconds.'],
    accent: 'kelly',
    seconds: 80,
  },
  {
    id: 'splice',
    name: 'Splice',
    blurb: 'Join letter blocks into words',
    rules: [
      'Move blocks so they spell words across or down.',
      'Two-letter blocks keep their direction.',
      'Each word scores once. You have 90 seconds.',
    ],
    accent: 'cobalt',
    seconds: 90,
  },
  {
    id: 'asks',
    name: 'Twenty-One',
    blurb: 'Find it in 21 questions',
    rules: [
      'Letters: find a five-letter word by asking about its letters.',
      'Anything: a friend picks a person, place or thing, and answers your questions.',
      'A guess counts as a question. Fewer questions is better.',
    ],
    accent: 'pink',
    seconds: null,
  },
];

export const WORD_GAME_BY_ID = new Map(WORD_GAMES.map((g) => [g.id, g]));

export const isWordGameId = (v: unknown): v is WordGameId => typeof v === 'string' && WORD_GAME_BY_ID.has(v as WordGameId);

export const STYLE_LABEL: Record<PlayStyle, string> = {
  solo: 'Solo',
  bot: 'Vs bot',
  pvp: 'Vs friend',
  coop: 'Co-op',
};

export const BOT_LEVELS: { id: BotLevel; name: string }[] = [
  { id: 'easy', name: 'Easy' },
  { id: 'steady', name: 'Steady' },
  { id: 'sharp', name: 'Sharp' },
];

/** Points for a word by length (Rack, Trail, Splice). */
export function wordPoints(len: number) {
  return [0, 0, 0, 100, 400, 800, 1400, 1800, 2200, 2600][Math.min(len, 9)] ?? 2600;
}

/** Twenty-One: fewer questions is better. */
export const ASK_BUDGET = 21;

/**
 * Twenty-One has two kinds of round:
 *   letters – a five-letter word; questions are about its letters, answered by the game.
 *   open    – anything at all; ask in your own words, and your friend answers.
 */
export type AsksVariant = 'letters' | 'open';

export const ASKS_VARIANTS: { id: AsksVariant; name: string; blurb: string; rules: string[] }[] = [
  {
    id: 'letters',
    name: 'Letters',
    blurb: 'A five-letter word. Ask about its letters.',
    rules: ['Ask about letters, positions and alphabetical order.', 'A guess counts as a question.'],
  },
  {
    id: 'open',
    name: 'Anything',
    blurb: 'A person, place or thing. Ask in your own words.',
    rules: [
      'You each write something for the other to find: a person, place, thing, anything.',
      'Ask in your own words. Your friend answers yes, no, or something in between, with a note if they like.',
      'Fewest questions to get it wins. A guess counts as a question.',
    ],
  },
];

/** How someone can answer an open question. Guesses only take the last two. */
export type OpenAnswer = 'yes' | 'no' | 'sometimes' | 'partly' | 'depends' | 'unsure' | 'got' | 'miss';

export const OPEN_ANSWERS: { id: OpenAnswer; label: string; tone: 'yes' | 'no' | 'mid' }[] = [
  { id: 'yes', label: 'Yes', tone: 'yes' },
  { id: 'no', label: 'No', tone: 'no' },
  { id: 'sometimes', label: 'Sometimes', tone: 'mid' },
  { id: 'partly', label: 'Partly', tone: 'mid' },
  { id: 'depends', label: 'It depends', tone: 'mid' },
  { id: 'unsure', label: 'Not sure', tone: 'mid' },
];
export const GUESS_ANSWERS: { id: OpenAnswer; label: string; tone: 'yes' | 'no' }[] = [
  { id: 'got', label: 'That’s it', tone: 'yes' },
  { id: 'miss', label: 'No', tone: 'no' },
];
export const OPEN_ANSWER_LABEL = Object.fromEntries([...OPEN_ANSWERS, ...GUESS_ANSWERS].map((a) => [a.id, a.label])) as Record<OpenAnswer, string>;

export interface OpenQ {
  q: string;
  guess: boolean;
  at: number;
  a?: OpenAnswer;
  note?: string;
}

export const openSolved = (log: OpenQ[]) => log.some((l) => l.guess && l.a === 'got');
export const openScore = (log: OpenQ[]) => (openSolved(log) ? 22 - log.length : 0);
/** Free text for a secret or a question: trimmed, single spaces. */
export const cleanText = (s: unknown, max: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
