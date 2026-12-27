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

export type CatalogCategory = 'wordle' | 'arcade' | 'party';
export type CatalogFilterMode = 'solo' | '1v1' | 'party' | 'timed';
export type CatalogAccent = 'pink' | 'cobalt' | 'kelly' | 'sun' | 'tomato';

export interface CatalogGameEntry {
  id: CatalogGameId;
  title: string;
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
    tagline: 'Classic guessing grid, you vs. yourself',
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
    tagline: 'Head-to-head, co-op, or ranked showdown',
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
    tagline: 'Solve words back-to-back before time runs out',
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
    id: 'crossword',
    title: 'Crossword',
    tagline: 'Dictionary clues or clue-free Codeword grids',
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
    tagline: 'Six shuffled letters — spell as many as you can',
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
    tagline: 'Trace words through touching letters & diagonals',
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
    tagline: 'Slide letter blocks into crisp crossing words',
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
    tagline: 'Deduce a 5-letter word or hide anything for a friend',
    category: 'party',
    accent: 'pink',
    artKey: 'asks',
    players: '1–2 players',
    pace: 'Untimed',
    tags: ['21 questions', 'anything', 'deduction', 'dice', 'chat', 'social', 'party'],
    badge: 'Duel',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'imposter',
    title: 'Imposter',
    tagline: 'Blend in with clever clues, spot the bluffer & vote',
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
    id: 'taboo',
    title: 'Redacted',
    tagline: 'Taboo clues without the 5 forbidden words — pass & play or online',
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
    id: 'flags',
    title: 'Flag Dash',
    tagline: '120 crisp world flags — sprint, duel, or Endless 3-Hearts',
    category: 'arcade',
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
    tagline: 'Real country outlines with distance, compass arrow & proximity hints',
    category: 'arcade',
    accent: 'kelly',
    artKey: 'outline',
    players: '1–2 players',
    pace: '6 tries',
    tags: ['outline', 'map', 'worldle', 'geography', 'countries', 'compass', 'daily', 'endless', 'duel'],
    badge: 'New',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'quiz',
    title: 'Pop Press',
    tagline: '180 modern trivia Qs — Solo, Vs Bot, 1v1 Duel & 2–8 Party Rooms',
    category: 'party',
    accent: 'pink',
    artKey: 'quiz',
    players: '1–8 players',
    pace: '12–20s / Q',
    tags: ['quiz', 'trivia', 'pop culture', 'music', 'gaming', 'movies', 'tech', 'science', 'party', 'duel', '50/50'],
    badge: 'New',
    filterModes: ['solo', '1v1', 'party', 'timed'],
  },
  {
    id: 'bomb',
    title: 'Hot Type',
    tagline: 'Word bomb elimination — type a word with the sizzling slug before the fuse pops',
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
    tagline: 'Sort 16 leads into 4 clever categories — Daily, 40-Edition Archive & 1v1 Duel',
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
    id: 'wavelength',
    title: 'Dial In',
    tagline: 'Read the spectrum, drop a one-line clue & nail the hidden wedge together',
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
    tagline: '5×5 team deduction — one-word clues, Desk Chiefs & the deadly Retraction card',
    category: 'party',
    accent: 'kelly',
    artKey: 'spymaster',
    players: '2–10 / Pass & Play',
    pace: 'Teams / Co-op',
    tags: ['spymaster', 'codenames', 'press desk', 'party', 'teams', 'co-op', 'clues', 'deduction', 'pass and play'],
    badge: 'New',
    filterModes: ['party'],
  },
];

export const CATALOG_BY_ID = new Map<CatalogGameId, CatalogGameEntry>(
  GAME_CATALOG.map((g) => [g.id, g])
);

export const ARCADE_AND_PARTY_IDS: CatalogGameId[] = [
  'crossword',
  'rack',
  'trail',
  'splice',
  'asks',
  'imposter',
  'taboo',
  'flags',
  'outline',
  'quiz',
  'bomb',
  'connections',
  'wavelength',
  'spymaster',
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
