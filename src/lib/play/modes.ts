/**
 * The word games beyond the classic guessing grid. Shared by client and server.
 *
 * Every game can be played four ways:
 *   solo  – just you, for a personal best
 *   bot   – you against a computer player on the same board
 *   pvp   – you against a friend on the same board; each plays in their own time
 *   coop  – you and a friend share one score (and, in Twenty-One, one question budget)
 */

export type WordGameId = 'rack' | 'trail' | 'splice' | 'asks' | 'crossword';
/** Everything a play document can hold: word games, Speed, Imposter, Redacted, Flag Dash, Borderline, Pop Press, Hot Type, Headlines, Dial In, Press Desk, Atlas Spin, Rootline, and Foreign Press. */
export type PlayGameId = WordGameId | 'speed' | 'imposter' | 'taboo' | 'flags' | 'outline' | 'quiz' | 'bomb' | 'connections' | 'wavelength' | 'spymaster' | 'atlas' | 'etymology' | 'language' | 'wordsearch' | 'phrasebook';
export type PlayStyle = 'solo' | 'bot' | 'pvp' | 'coop' | 'party';
export type BotLevel = 'easy' | 'steady' | 'sharp';

export interface WordGameDef {
  id: WordGameId;
  name: string;
  blurb: string;
  rules: string[];
  accent: 'sun' | 'kelly' | 'cobalt' | 'pink' | 'tomato';
  /** Seconds on the clock; null for untimed games. */
  seconds: number | null;
}

export const WORD_GAMES: WordGameDef[] = [
  {
    id: 'rack',
    name: 'Rack',
    blurb: 'Six letters, go',
    rules: ['Use the six letters to make words of 3 to 6 letters.', 'Longer words score far more.', 'You have 60 seconds.'],
    accent: 'sun',
    seconds: 60,
  },
  {
    id: 'trail',
    name: 'Trail',
    blurb: 'Draw some words',
    rules: ['Drag through touching letters, diagonals included.', 'A letter can’t be used twice in one word.', 'You have 80 seconds.'],
    accent: 'kelly',
    seconds: 80,
  },
  {
    id: 'splice',
    name: 'Splice',
    blurb: 'Word surgery',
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
    blurb: 'Be very nosy',
    rules: [
      'Letters: find a five-letter word by asking about its letters.',
      'Anything: a friend picks a person, place or thing, and answers your questions.',
      'A guess counts as a question. Fewer questions is better.',
    ],
    accent: 'pink',
    seconds: null,
  },
  {
    id: 'crossword',
    name: 'Crossword',
    blurb: 'Endless little grids',
    rules: [
      'Dictionary: solve crossing words from real definitions. Unlock extra definitions as you go.',
      'Codeword: zero clues. Same number means same letter across the whole grid.',
      'Fresh seeded puzzle every round. Clear the grid cleanly for a bonus.',
    ],
    accent: 'cobalt',
    seconds: null,
  },
];

export const WORD_GAME_BY_ID = new Map<string, WordGameDef>(WORD_GAMES.map((g) => [g.id, g]));

/** Display name for any play game id ('speed', 'imposter', 'taboo', 'flags', 'outline', 'quiz', 'bomb', 'connections', 'wavelength', and 'spymaster' included). */
export const playGameName = (id: string) =>
  id === 'speed' ? 'Speed' : id === 'imposter' ? 'Imposter' : id === 'taboo' ? 'Redacted' : id === 'flags' ? 'Flag Dash' : id === 'outline' ? 'Borderline' : id === 'quiz' ? 'Pop Press' : id === 'bomb' ? 'Hot Type' : id === 'connections' ? 'Headlines' : id === 'wavelength' ? 'Dial In' : id === 'spymaster' ? 'Press Desk' : id === 'atlas' ? 'Atlas Spin' : id === 'etymology' ? 'Rootline' : id === 'language' ? 'Foreign Press' : id === 'wordsearch' ? 'Word Search' : id === 'phrasebook' ? 'Phrasebook' : (WORD_GAME_BY_ID.get(id)?.name ?? id);

export const isWordGameId = (v: unknown): v is WordGameId => typeof v === 'string' && WORD_GAME_BY_ID.has(v as WordGameId);

export const STYLE_LABEL: Record<PlayStyle, string> = {
  solo: 'Solo',
  bot: 'Vs bot',
  pvp: 'Vs friend',
  coop: 'Co-op',
  party: 'Table',
};

/**
 * Crossword has two ways to play the same infinite seeded grid:
 *   clues  – dictionary definitions, unlocking 2nd & 3rd definitions as you progress
 *   cipher – no clues at all: matching numbers share the same letter (codeword)
 */
export type CrosswordVariant = 'clues' | 'cipher';

export const CROSSWORD_VARIANTS: { id: CrosswordVariant; name: string; blurb: string; rules: string[] }[] = [
  {
    id: 'clues',
    name: 'Dictionary',
    blurb: 'Real clues, extra defs on tap',
    rules: [
      'Type across or down to fill the grid from dictionary clues.',
      'Stuck? Flip to a 2nd or 3rd definition when the dictionary has more.',
      'Correct words snap green and lock their crossing letters.',
    ],
  },
  {
    id: 'cipher',
    name: 'Codeword',
    blurb: 'No clues. Crack the numbers.',
    rules: [
      'Every number stands for one letter across the entire grid.',
      'A few letters start decoded to give you a foothold.',
      'Fill one square and every matching number updates live.',
    ],
  },
];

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

/** How someone can answer an open question. Guesses only take 'got' and 'miss'. */
export type OpenAnswer =
  | 'yes'
  | 'no'
  | 'sometimes'
  | 'partly'
  | 'depends'
  | 'unsure'
  | 'maybe'
  | 'notreally'
  | 'mostly'
  | 'fifty'
  | 'prettymuch'
  | 'rarely'
  | 'usually'
  | 'kindof'
  | 'irrelevant'
  | 'got'
  | 'miss';

type Tone = 'yes' | 'no' | 'mid';

/** The three big buttons. */
export const OPEN_ANSWERS: { id: OpenAnswer; label: string; tone: Tone }[] = [
  { id: 'yes', label: 'Yes', tone: 'yes' },
  { id: 'no', label: 'No', tone: 'no' },
  { id: 'sometimes', label: 'Sometimes', tone: 'mid' },
];
/** Behind the arrow on Sometimes: the shades in between, leaning yes to leaning no. */
export const NUANCED_ANSWERS: { id: OpenAnswer; label: string; tone: Tone; lean: number }[] = [
  { id: 'prettymuch', label: 'Pretty much', tone: 'mid', lean: 0.85 },
  { id: 'mostly', label: 'Mostly', tone: 'mid', lean: 0.75 },
  { id: 'usually', label: 'Usually', tone: 'mid', lean: 0.7 },
  { id: 'kindof', label: 'Kind of', tone: 'mid', lean: 0.6 },
  { id: 'partly', label: 'Partially', tone: 'mid', lean: 0.55 },
  { id: 'fifty', label: '50/50', tone: 'mid', lean: 0.5 },
  { id: 'maybe', label: 'Maybe', tone: 'mid', lean: 0.5 },
  { id: 'depends', label: 'It depends', tone: 'mid', lean: 0.5 },
  { id: 'unsure', label: 'Not sure', tone: 'mid', lean: 0.5 },
  { id: 'irrelevant', label: 'Doesn’t matter', tone: 'mid', lean: 0.5 },
  { id: 'rarely', label: 'Rarely', tone: 'mid', lean: 0.3 },
  { id: 'notreally', label: 'Not really', tone: 'mid', lean: 0.2 },
];
export const GUESS_ANSWERS: { id: OpenAnswer; label: string; tone: 'yes' | 'no' }[] = [
  { id: 'got', label: 'That’s it', tone: 'yes' },
  { id: 'miss', label: 'Nope', tone: 'no' },
];
export const OPEN_ANSWER_LABEL = Object.fromEntries([...OPEN_ANSWERS, ...NUANCED_ANSWERS, ...GUESS_ANSWERS].map((a) => [a.id, a.label])) as Record<OpenAnswer, string>;
export const OPEN_ANSWER_TONE = Object.fromEntries([...OPEN_ANSWERS, ...NUANCED_ANSWERS, ...GUESS_ANSWERS].map((a) => [a.id, a.tone])) as Record<OpenAnswer, Tone>;
export const QUESTION_ANSWER_IDS: OpenAnswer[] = [...OPEN_ANSWERS, ...NUANCED_ANSWERS].map((a) => a.id);

/**
 * Anything, the duel version. Two players, one asker and one answerer:
 *   decide – roll dice (first to two round wins picks the secret), or both vote
 *            to agree and name who asks until the two names match
 *   pick   – the chooser writes the secret
 *   play   – the asker asks; the chooser answers
 */
export type DuelPhase = 'decide' | 'pick' | 'play';
export type DuelMethod = 'dice' | 'agree';
export interface DuelState {
  phase: DuelPhase;
  /** Each player's vote for how to decide. Missing means dice. */
  method: Record<string, DuelMethod>;
  /** Dice rounds in order; each maps a player to their two dice. */
  rolls: Record<string, [number, number]>[];
  wins: Record<string, number>;
  /** Agree: who each player says should ask, and how many tries it has taken. */
  agree: { round: number; picks: Record<string, string>; last?: Record<string, string> | null };
  asker: string | null;
  chooser: string | null;
  decidedBy: DuelMethod | null;
  /** Who walked away, if anyone did. */
  quitter?: string | null;
  /** A follow-on round settled by the swap vote rather than dice or agreeing. */
  carried?: 'swap' | 'keep';
}
export const DUEL_WINS = 2;
export const newDuel = (): DuelState => ({ phase: 'decide', method: {}, rolls: [], wins: {}, agree: { round: 1, picks: {}, last: null }, asker: null, chooser: null, decidedBy: null });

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
