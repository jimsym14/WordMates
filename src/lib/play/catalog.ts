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
  | 'spymaster'
  | 'atlas'
  | 'etymology'
  | 'language'
  | 'wordsearch'
  | 'greek'
  | 'spanish';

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
    preview: 'Word Search · Headlines · Rack · Trail · Splice',
    accent: 'cobalt',
    blurb: 'Classic newsstand word searches, headline connections, and rapid-fire sprints.',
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
    label: 'Knowledge & Quizzes',
    shortLabel: 'Knowledge',
    subtitle: 'Crossword, origins & maps',
    preview: 'Crossword · Greek · Spanish · Foreign Press · Rootline · Flags',
    accent: 'sun',
    blurb: 'Crosswords, language & etymology puzzles, pop-culture trivia, flags, and borderless globe hunts.',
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
  /** Permanent semantic sticker (e.g. Timed, Party, Duel). "New" is computed automatically from `addedAt`. */
  badge?: string;
  /** ISO calendar date (YYYY-MM-DD) when the game was added; powers the automatic 30-day "New" badge. */
  addedAt?: string;
  filterModes: CatalogFilterMode[];
}

export const NEW_GAME_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

/** Floors a Date or timestamp to UTC midnight so SSR and client calendar-day math always match. */
export function utcDayStartMs(now: Date | number = Date.now()): number {
  const d = typeof now === 'number' ? new Date(now) : now;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** True when a game was added within the last 30 UTC calendar days. */
export function isGameNew(
  entry: Pick<CatalogGameEntry, 'addedAt'>,
  now: Date | number = Date.now()
): boolean {
  if (!entry.addedAt) return false;
  const addedMs = Date.parse(`${entry.addedAt}T00:00:00Z`);
  if (!Number.isFinite(addedMs)) return false;
  const ageMs = utcDayStartMs(now) - addedMs;
  return ageMs >= 0 && ageMs < NEW_GAME_WINDOW_DAYS * DAY_MS;
}

/** Computes the sticker label for a catalog card, auto-expiring "New" after 30 days. */
export function catalogGameBadge(
  entry: Pick<CatalogGameEntry, 'badge' | 'addedAt'>,
  now: Date | number = Date.now()
): string | undefined {
  if (entry.badge && entry.badge.trim().toLowerCase() !== 'new') {
    return entry.badge;
  }
  return isGameNew(entry, now) ? 'New' : undefined;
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
    addedAt: '2025-11-17',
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
    addedAt: '2025-11-17',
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
    addedAt: '2025-11-17',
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
    addedAt: '2026-12-27',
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
    addedAt: '2026-12-27',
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
    addedAt: '2026-12-27',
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
    addedAt: '2026-12-27',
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
    addedAt: '2026-12-27',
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
    addedAt: '2026-12-27',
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
    addedAt: '2026-12-27',
    filterModes: ['solo', '1v1', 'timed'],
  },
  {
    id: 'outline',
    title: 'Borderline',
    hook: 'Country Silhouette Compass',
    tagline: 'Crack crisp country outlines with free letter-count blanks, Region → Capital → Neighbor hints, and a Skip button.',
    category: 'world',
    accent: 'kelly',
    artKey: 'outline',
    players: '1–2 players',
    pace: '6 tries',
    tags: ['outline', 'map', 'worldle', 'geography', 'countries', 'compass', 'daily', 'endless', 'duel'],
    addedAt: '2026-12-27',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'atlas',
    title: 'Atlas Spin',
    hook: 'Borderless 2-Color Globe',
    tagline: 'Spin a blank cartoony globe with zero borders — spot countries (+150 Capital bonus!) or name highlighted capitals.',
    category: 'world',
    accent: 'cobalt',
    artKey: 'atlas',
    players: '1–2 players',
    pace: '5–10 rds',
    tags: ['atlas', 'globe', 'geography', 'world', 'countries', 'capitals', 'pin', 'daily', 'duel', 'map'],
    addedAt: '2026-12-30',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'etymology',
    title: 'Rootline',
    hook: 'Greek & World Etymology',
    tagline: 'Crack Ancient Greek and world word origins across Root Alchemy, Original Meaning shifts, and False-Cousin imposters.',
    category: 'world',
    accent: 'sun',
    artKey: 'etymology',
    players: '1–2 players',
    pace: '5–10 rds',
    tags: ['etymology', 'rootline', 'roots', 'greek', 'latin', 'origin', 'words', 'quiz', 'daily', 'duel'],
    addedAt: '2026-12-30',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'language',
    title: 'Foreign Press',
    hook: 'Hear & Spot 54 Real Languages',
    tagline: 'Tune into native radio dispatches across 54 world & rare regional languages — including Deep Cuts from India, the Arctic & beyond.',
    category: 'world',
    accent: 'pink',
    artKey: 'language',
    players: '1–2 players',
    pace: 'Fast',
    tags: ['language', 'foreign press', 'radio', 'audio', 'deep cuts', 'india', 'scripts', 'translation', 'words', 'sentences', 'quiz', 'daily', 'endless', 'duel'],
    addedAt: '2026-12-30',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'greek',
    title: 'Greek',
    hook: 'Ελληνικά · Word & Phrase Studio',
    tagline: '75 curated Modern Greek drills — fill-in blanks, word meanings, sentence builders, synonym pairs, and forgiving Greek/Greeklish typing with native audio.',
    category: 'world',
    accent: 'cobalt',
    artKey: 'greek',
    players: '1–2 players',
    pace: '6–10 drills',
    tags: ['greek', 'hellenic', 'ελληνικά', 'phrasebook', 'learn', 'duolingo', 'language', 'vocabulary', 'synonyms', 'translation', 'audio', 'daily', 'duel'],
    addedAt: '2027-01-02',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'spanish',
    title: 'Spanish',
    hook: 'Español · Word & Phrase Studio',
    tagline: '75 curated Spanish drills — fill-in blanks, false friends, sentence builders, synonym pairs, and forgiving accent-friendly typing with native audio.',
    category: 'world',
    accent: 'tomato',
    artKey: 'spanish',
    players: '1–2 players',
    pace: '6–10 drills',
    tags: ['spanish', 'español', 'phrasebook', 'learn', 'duolingo', 'language', 'vocabulary', 'synonyms', 'translation', 'audio', 'daily', 'duel'],
    addedAt: '2027-01-02',
    filterModes: ['solo', '1v1'],
  },
  {
    id: 'wordsearch',
    title: 'Word Search',
    hook: 'Classic Newsstand Word Grid',
    tagline: 'The beloved magazine word find — hunt crossing words across 40 curated themes with Riso highlighter drags, solo or co-op.',
    category: 'arcade',
    accent: 'pink',
    artKey: 'wordsearch',
    players: '1–2 players',
    pace: 'Chill / Race',
    tags: ['word search', 'sopa de letras', 'magazine', 'find', 'grid', 'classic', 'daily', 'endless', 'co-op', '1v1'],
    addedAt: '2026-12-30',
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
    addedAt: '2026-12-04',
    filterModes: ['party'],
  },
  {
    id: 'crossword',
    title: 'Crossword',
    hook: 'Dictionary Clues or Codeword',
    tagline: 'Fresh interlocking grids every round — solve with dictionary definitions or crack clue-free number ciphers.',
    category: 'world',
    accent: 'cobalt',
    artKey: 'crossword',
    players: '1–2 players',
    pace: 'Untimed',
    tags: ['clues', 'dictionary', 'codeword', 'cipher', 'grid', 'bot', 'co-op', 'pvp'],
    addedAt: '2026-12-04',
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
    addedAt: '2025-11-17',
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
    addedAt: '2025-11-17',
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
    addedAt: '2025-11-17',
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
    addedAt: '2025-11-17',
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
  'wordsearch',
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
  'atlas',
  'etymology',
  'language',
  'greek',
  'spanish',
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
