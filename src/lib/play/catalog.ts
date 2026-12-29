import type { ModeKey } from '@/components/play/mode-meta';

export type CatalogGameId =
  | 'solo'
  | 'multiplayer'
  | 'speed'
  | 'crossword'
  | 'rack'
  | 'trail'
  | 'splice'
  | 'asks'
  | 'imposter'
  | 'taboo'
  | 'flags'
  | 'outline'
  | 'quiz'
  | 'bomb'
  | 'connections'
  | 'wavelength'
  | 'spymaster';

export type CatalogCategory = 'party' | 'arcade' | 'world' | 'wordle';
export type CatalogFilterMode = 'solo' | '1v1' | 'party' | 'timed';
export type CatalogAccent = 'pink' | 'cobalt' | 'kelly' | 'sun' | 'tomato';

export interface CatalogCategoryMeta {
  id: CatalogCategory;
  label: string;
  shortLabel: string;
  subtitle: string;
  preview: string;
  accent: CatalogAccent;
  blurb: string;
}

export const CATALOG_CATEGORIES: readonly CatalogCategoryMeta[] = [
  {
    id: 'arcade',
    label: 'Word Arcade',
    shortLabel: 'Arcade',
    subtitle: 'Grids & sprints',
    preview: 'Crossword · Headlines · Rack · Trail · Splice',
    accent: 'cobalt',
    blurb: 'Puzzles, interlocking grids, and rapid-fire wordplay — solo, vs bot, or 1v1.',
  },
  {
    id: 'party',
    label: 'Party Table',
    shortLabel: 'Party',
    subtitle: 'Group laughs',
    preview: 'Redacted · Dial In · Press Desk · Hot Type · Imposter',
    accent: 'pink',
    blurb: 'Loud group & couch games — pass one phone around or host a live online room.',
  },
  {
    id: 'world',
    label: 'Quizzes & Atlas',
    shortLabel: 'Quizzes',
    subtitle: 'Trivia, flags & maps',
    preview: 'Pop Press · Flag Dash · Borderline',
    accent: 'sun',
    blurb: 'Modern pop-culture trivia, crisp national flags, and country outline compass hunts.',
  },
  {
    id: 'wordle',
    label: 'Classic Wordle',
    shortLabel: 'Wordle',
    subtitle: '6-try words',
    preview: 'Solo · Multiplayer · Speed',
    accent: 'kelly',
    blurb: 'The signature guessing grid — solo, head-to-head, co-op, ranked, or timed blitz.',
  },
] as const;

export interface CatalogGameEntry {
  id: CatalogGameId;
  title: string;
  /** Short 2-5 word genre subtitle shown right under the title. */
  hook: string;
  /** Clear, punchy explanation of what you actually do in the game. */
  tagline: string;
  category: CatalogCategory;
  accent: CatalogAccent;
  artKey: ModeKey;
  players: string;
  pace: string;
  tags: string[];
  badge?: string;
  filterModes: CatalogFilterMode[];
}

export const GAME_CATALOG: CatalogGameEntry[] = [
  {
    id: 'solo',
    title: 'Solo',
    hook: 'Classic 6-Try Word Grid',
    tagline: 'Crack the hidden word in six guesses using green and yellow letter clues, at your own pace.',
    category: 'wordle',
    accent: 'pink',
    artKey: 'classic',
    players: '1 player',
    pace: 'Chill',
    tags: ['wordle', 'classic', 'daily', 'solo', 'letters'],
    filterModes: ['solo'],
  },
  {
    id: 'multiplayer',
    title: 'Multiplayer',
    hook: 'Live 1v1, Co-op & Ranked',
    tagline: 'Share one secret word with a friend — race head-to-head, climb ranked ELO, or solve it together.',
    category: 'wordle',
    accent: 'cobalt',
    artKey: 'classic',
    players: '2 players',
    pace: 'Turn-based',
    tags: ['wordle', 'pvp', 'versus', 'co-op', 'ranked', 'elo', 'friends'],
    filterModes: ['1v1'],
  },
  {
    id: 'speed',
    title: 'Speed',
    hook: 'Beat-the-Clock Word Blitz',
    tagline: 'Chain words back-to-back before the timer hits zero — every fast solve adds bonus seconds.',
    category: 'wordle',
    accent: 'tomato',
    artKey: 'speed',
    players: '1–2 players',
    pace: '3–6 min',
    tags: ['blitz', 'clock', 'timer', 'race', 'fast', 'streak', 'wordle'],
    badge: 'Timed',
    filterModes: ['solo', '1v1', 'timed'],
  },
  {
    id: 'taboo',
    title: 'Redacted',
    hook: 'Forbidden-Word Clue Party',
    tagline: 'Get your team to shout the secret word without slipping any of the 5 blacked-out words.',
    category: 'party',
    accent: 'sun',
    artKey: 'taboo',
    players: '2–10 / Pass & Play',
    pace: '60s turns',
    tags: ['taboo', 'redacted', 'party', 'pass and play', 'teams', 'buzzer', 'clues', 'friends'],
    badge: 'New',
    filterModes: ['1v1', 'party', 'timed'],
  },
  {
    id: 'wavelength',
    title: 'Dial In',
    hook: '180° Mind-Reading Dial Party',
    tagline: 'Drop one clever clue on a wild spectrum and see how close your table dials the hidden bullseye.',
    category: 'party',
    accent: 'sun',
    artKey: 'wavelength',
    players: '2–10 / Pass & Play',
    pace: '4–10 rds',
    tags: ['wavelength', 'spectrum', 'dial', 'party', 'pass and play', 'teams', 'co-op', 'clues', 'friends'],
    badge: 'New',
    filterModes: ['party'],
  },
  {
    id: 'spymaster',
    title: 'Press Desk',
    hook: '5×5 Team Spymaster Grid',
    tagline: 'Link multiple board words with one bold clue — clear your desk’s leads and never touch the Retraction.',
    category: 'party',
    accent: 'kelly',
    artKey: 'spymaster',
    players: '2–10 / Pass & Play',
    pace: 'Teams / Co-op',
    tags: ['spymaster', 'codenames', 'press desk', 'party', 'teams', 'co-op', 'clues', 'deduction', 'pass and play'],
    badge: 'New',
    filterModes: ['party'],
  },
  {
    id: 'bomb',
    title: 'Hot Type',
    hook: 'Ticking-Fuse Word Elimination',
    tagline: 'Type any real word containing the sizzling syllable before the fuse snaps — last press standing wins.',
    category: 'party',
    accent: 'tomato',
    artKey: 'bomb',
    players: '1–8 players',
    pace: '8–13s fuse',
    tags: ['word bomb', 'bomb', 'hot potato', 'syllable', 'fast', 'typing', 'elimination', 'party', 'survival'],
    badge: 'New',
    filterModes: ['solo', '1v1', 'party', 'timed'],
  },
  {
    id: 'connections',
    title: 'Headlines',
    hook: '4×4 Hidden Category Puzzle',
    tagline: 'Sort 16 tricky leads into 4 secret headlines without falling for red herrings — Daily, Archive & 1v1.',
    category: 'arcade',
    accent: 'cobalt',
    artKey: 'connections',
    players: '1–2 players',
    pace: '4 mistakes',
    tags: ['connections', 'categories', 'daily', 'groups', 'red herring', 'wordplay', 'puzzle', 'duel', 'archive'],
    badge: 'New',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'quiz',
    title: 'Pop Press',
    hook: 'Fast Modern Pop-Culture Quiz',
    tagline: '180 sharp trivia questions across music, gaming, film & tech — with 50/50 Ink Blots and 2× Final wagers.',
    category: 'world',
    accent: 'pink',
    artKey: 'quiz',
    players: '1–8 players',
    pace: '12–20s / Q',
    tags: ['quiz', 'trivia', 'pop culture', 'music', 'gaming', 'movies', 'tech', 'science', 'party', 'duel', '50/50'],
    badge: 'New',
    filterModes: ['solo', '1v1', 'party', 'timed'],
  },
  {
    id: 'flags',
    title: 'Flag Dash',
    hook: '120-Flag Geography Sprint',
    tagline: 'Name crisp national flags against the clock — 4 Choices, Type It, Endless 3-Hearts, or 1v1 Duel.',
    category: 'world',
    accent: 'cobalt',
    artKey: 'flags',
    players: '1–2 players',
    pace: 'Fast',
    tags: ['flags', 'geography', 'world', 'countries', 'quiz', 'trivia', 'endless', 'duel', 'tricky twins'],
    badge: 'New',
    filterModes: ['solo', '1v1', 'timed'],
  },
  {
    id: 'outline',
    title: 'Borderline',
    hook: 'Country Silhouette Compass',
    tagline: 'Guess real country borders in six tries using live distance, compass arrows, and proximity heat.',
    category: 'world',
    accent: 'kelly',
    artKey: 'outline',
    players: '1–2 players',
    pace: '6 tries',
    tags: ['outline', 'map', 'worldle', 'geography', 'countries', 'compass', 'daily', 'endless', 'duel'],
    badge: 'New',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'imposter',
    title: 'Imposter',
    hook: 'Bluff, Blend In & Vote',
    tagline: 'Everyone knows the secret word except the Imposter — trade subtle clues, read the table, and vote them out.',
    category: 'party',
    accent: 'tomato',
    artKey: 'imposter',
    players: '3–10 players',
    pace: 'Rounds',
    tags: ['social', 'deduction', 'bluff', 'party', 'vote', 'group', 'friends'],
    badge: 'Party',
    filterModes: ['party'],
  },
  {
    id: 'crossword',
    title: 'Crossword',
    hook: 'Dictionary Clues or Codeword',
    tagline: 'Fresh interlocking grids every round — solve with dictionary definitions or crack clue-free number ciphers.',
    category: 'arcade',
    accent: 'cobalt',
    artKey: 'crossword',
    players: '1–2 players',
    pace: 'Untimed',
    tags: ['clues', 'dictionary', 'codeword', 'cipher', 'grid', 'bot', 'co-op', 'pvp'],
    badge: 'New',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'rack',
    title: 'Rack',
    hook: '60-Second Anagram Sprint',
    tagline: 'Six shuffled tiles, one minute — spell as many 3-to-6 letter words as fast as your fingers allow.',
    category: 'arcade',
    accent: 'sun',
    artKey: 'rack',
    players: '1–2 players',
    pace: '60s',
    tags: ['anagram', 'scramble', 'letters', 'fast', 'timed', 'bot', 'co-op'],
    filterModes: ['solo', '1v1', 'timed'],
  },
  {
    id: 'trail',
    title: 'Trail',
    hook: 'Swipeable Boggle Letter Grid',
    tagline: 'Drag a continuous path through touching letters and diagonals — longer trails rack up massive points.',
    category: 'arcade',
    accent: 'kelly',
    artKey: 'trail',
    players: '1–2 players',
    pace: '80s',
    tags: ['boggle', 'drag', 'path', 'swipe', 'grid', 'timed', 'bot', 'co-op'],
    filterModes: ['solo', '1v1', 'timed'],
  },
  {
    id: 'splice',
    title: 'Splice',
    hook: 'Sliding Tile Word Surgery',
    tagline: 'Lift and slide letter blocks across the board so rows and columns snap into crisp crossing words.',
    category: 'arcade',
    accent: 'cobalt',
    artKey: 'splice',
    players: '1–2 players',
    pace: '90s',
    tags: ['blocks', 'surgery', 'tiles', 'puzzle', 'timed', 'bot', 'co-op'],
    filterModes: ['solo', '1v1', 'timed'],
  },
  {
    id: 'asks',
    title: 'Twenty-One',
    hook: '21 Questions Deduction Duel',
    tagline: 'Interrogate a hidden 5-letter word or hide any person, place, or thing for a friend to uncover.',
    category: 'party',
    accent: 'pink',
    artKey: 'asks',
    players: '1–2 players',
    pace: 'Untimed',
    tags: ['21 questions', 'anything', 'deduction', 'dice', 'chat', 'social', 'party'],
    badge: 'Duel',
    filterModes: ['solo', '1v1'],
  },
];

export const CATALOG_BY_ID = new Map<CatalogGameId, CatalogGameEntry>(
  GAME_CATALOG.map((g) => [g.id, g])
);

export const FRONT_WORDLE_IDS: readonly CatalogGameId[] = ['solo', 'multiplayer', 'speed'] as const;
export const FRONT_SPRINT_IDS: readonly CatalogGameId[] = ['rack', 'trail', 'splice'] as const;
export const FRONT_PAGE_GAME_IDS = new Set<CatalogGameId>([...FRONT_WORDLE_IDS, ...FRONT_SPRINT_IDS]);

export const ARCADE_AND_PARTY_IDS: CatalogGameId[] = [
  'crossword',
  'connections',
  'rack',
  'trail',
  'splice',
  'taboo',
  'wavelength',
  'spymaster',
  'bomb',
  'imposter',
  'asks',
  'quiz',
  'flags',
  'outline',
];

export const RECENT_GAMES_KEY = 'wm:recent-games';
export const RECENT_GAMES_EVENT = 'wm:recent-games-change';

export function readRecentGames(): CatalogGameId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_GAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is CatalogGameId => typeof id === 'string' && CATALOG_BY_ID.has(id as CatalogGameId)).slice(0, 6);
  } catch {
    return [];
  }
}

export function recordRecentGame(id: CatalogGameId): void {
  if (typeof window === 'undefined') return;
  try {
    const next = [id, ...readRecentGames().filter((x) => x !== id)].slice(0, 6);
    window.localStorage.setItem(RECENT_GAMES_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(RECENT_GAMES_EVENT));
  } catch {
    /* storage blocked */
  }
}
