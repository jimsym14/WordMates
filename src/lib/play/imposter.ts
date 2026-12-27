/**
 * Imposter — the WordMates table party game (3–10 players).
 *
 * Everyone at the table gets the same secret word, except the Imposter(s).
 * Take turns dropping short clues without giving the word away, talk it out,
 * cast ballots, and unmask the bluffer — who still gets one desperate shot to
 * guess the word and steal the round.
 */

export const IMPOSTER_MIN_PLAYERS = 3;
export const IMPOSTER_MAX_PLAYERS = 10;
export const IMPOSTER_CLUE_MAX = 28;
export const IMPOSTER_CHAT_MAX = 140;

export type ImposterPhase = 'lobby' | 'briefing' | 'clues' | 'vote' | 'last_guess' | 'reveal';

export interface ImposterWordItem {
  word: string;
  category: string;
}

export const IMPOSTER_CATEGORIES = [
  'All mixed',
  'Food & Drink',
  'Places',
  'Animals',
  'Everyday Things',
  'Movies & TV',
  'Games & Sport',
  'Nature',
  'Jobs',
  'Music & Art',
  'Pop Culture',
  'Internet & Tech',
  'World & Travel',
] as const;

export type ImposterCategory = (typeof IMPOSTER_CATEGORIES)[number];

export const IMPOSTER_DECK: ImposterWordItem[] = [
  // Food & Drink
  { word: 'Espresso', category: 'Food & Drink' },
  { word: 'Croissant', category: 'Food & Drink' },
  { word: 'Ramen', category: 'Food & Drink' },
  { word: 'Avocado', category: 'Food & Drink' },
  { word: 'Popcorn', category: 'Food & Drink' },
  { word: 'Tiramisu', category: 'Food & Drink' },
  { word: 'Pretzel', category: 'Food & Drink' },
  { word: 'Sushi', category: 'Food & Drink' },
  { word: 'Pancake', category: 'Food & Drink' },
  { word: 'Lemonade', category: 'Food & Drink' },
  { word: 'Dumpling', category: 'Food & Drink' },
  { word: 'Churro', category: 'Food & Drink' },
  { word: 'Matcha', category: 'Food & Drink' },
  { word: 'Fondue', category: 'Food & Drink' },
  { word: 'Pistachio', category: 'Food & Drink' },
  // Places
  { word: 'Library', category: 'Places' },
  { word: 'Subway', category: 'Places' },
  { word: 'Lighthouse', category: 'Places' },
  { word: 'Sauna', category: 'Places' },
  { word: 'Laundromat', category: 'Places' },
  { word: 'Greenhouse', category: 'Places' },
  { word: 'Rooftop', category: 'Places' },
  { word: 'Aquarium', category: 'Places' },
  { word: 'Airport', category: 'Places' },
  { word: 'Bakery', category: 'Places' },
  { word: 'Treehouse', category: 'Places' },
  { word: 'Observatory', category: 'Places' },
  { word: 'Arcade', category: 'Places' },
  { word: 'Flea Market', category: 'Places' },
  { word: 'Motel', category: 'Places' },
  // Animals
  { word: 'Flamingo', category: 'Animals' },
  { word: 'Octopus', category: 'Animals' },
  { word: 'Hedgehog', category: 'Animals' },
  { word: 'Capybara', category: 'Animals' },
  { word: 'Chameleon', category: 'Animals' },
  { word: 'Penguin', category: 'Animals' },
  { word: 'Raccoon', category: 'Animals' },
  { word: 'Firefly', category: 'Animals' },
  { word: 'Meerkat', category: 'Animals' },
  { word: 'Alpaca', category: 'Animals' },
  { word: 'Pelican', category: 'Animals' },
  { word: 'Narwhal', category: 'Animals' },
  { word: 'Sloth', category: 'Animals' },
  { word: 'Peacock', category: 'Animals' },
  { word: 'Otter', category: 'Animals' },
  // Everyday Things
  { word: 'Umbrella', category: 'Everyday Things' },
  { word: 'Backpack', category: 'Everyday Things' },
  { word: 'Hammock', category: 'Everyday Things' },
  { word: 'Thermos', category: 'Everyday Things' },
  { word: 'Compass', category: 'Everyday Things' },
  { word: 'Candle', category: 'Everyday Things' },
  { word: 'Scissors', category: 'Everyday Things' },
  { word: 'Postcard', category: 'Everyday Things' },
  { word: 'Doorbell', category: 'Everyday Things' },
  { word: 'Teapot', category: 'Everyday Things' },
  { word: 'Bookmark', category: 'Everyday Things' },
  { word: 'Suitcase', category: 'Everyday Things' },
  { word: 'Keychain', category: 'Everyday Things' },
  { word: 'Telescope', category: 'Everyday Things' },
  { word: 'Polaroid', category: 'Everyday Things' },
  // Movies & TV
  { word: 'Sitcom', category: 'Movies & TV' },
  { word: 'Cliffhanger', category: 'Movies & TV' },
  { word: 'Soundtrack', category: 'Movies & TV' },
  { word: 'Plot Twist', category: 'Movies & TV' },
  { word: 'Documentary', category: 'Movies & TV' },
  { word: 'Bloopers', category: 'Movies & TV' },
  { word: 'Subtitles', category: 'Movies & TV' },
  { word: 'Stunt Double', category: 'Movies & TV' },
  { word: 'Sequel', category: 'Movies & TV' },
  { word: 'Red Carpet', category: 'Movies & TV' },
  { word: 'Spoilers', category: 'Movies & TV' },
  { word: 'Trailer', category: 'Movies & TV' },
  // Games & Sport
  { word: 'Chess', category: 'Games & Sport' },
  { word: 'Bowling', category: 'Games & Sport' },
  { word: 'Ping Pong', category: 'Games & Sport' },
  { word: 'Surfing', category: 'Games & Sport' },
  { word: 'Archery', category: 'Games & Sport' },
  { word: 'Dominoes', category: 'Games & Sport' },
  { word: 'Skateboard', category: 'Games & Sport' },
  { word: 'Jigsaw', category: 'Games & Sport' },
  { word: 'Trampoline', category: 'Games & Sport' },
  { word: 'Karaoke', category: 'Games & Sport' },
  { word: 'Hide and Seek', category: 'Games & Sport' },
  { word: 'Darts', category: 'Games & Sport' },
  // Nature
  { word: 'Volcano', category: 'Nature' },
  { word: 'Glacier', category: 'Nature' },
  { word: 'Eclipse', category: 'Nature' },
  { word: 'Waterfall', category: 'Nature' },
  { word: 'Cactus', category: 'Nature' },
  { word: 'Thunderstorm', category: 'Nature' },
  { word: 'Rainbow', category: 'Nature' },
  { word: 'Aurora', category: 'Nature' },
  { word: 'Quicksand', category: 'Nature' },
  { word: 'Tidepool', category: 'Nature' },
  { word: 'Coral Reef', category: 'Nature' },
  { word: 'Meteor', category: 'Nature' },
  // Jobs
  { word: 'Barista', category: 'Jobs' },
  { word: 'Detective', category: 'Jobs' },
  { word: 'Astronaut', category: 'Jobs' },
  { word: 'Librarian', category: 'Jobs' },
  { word: 'Florist', category: 'Jobs' },
  { word: 'Magician', category: 'Jobs' },
  { word: 'Lifeguard', category: 'Jobs' },
  { word: 'Sommelier', category: 'Jobs' },
  { word: 'Beekeeper', category: 'Jobs' },
  { word: 'Stuntman', category: 'Jobs' },
  { word: 'Tattoo Artist', category: 'Jobs' },
  { word: 'Architect', category: 'Jobs' },
  // Music & Art
  { word: 'Vinyl', category: 'Music & Art' },
  { word: 'Origami', category: 'Music & Art' },
  { word: 'Accordion', category: 'Music & Art' },
  { word: 'Graffiti', category: 'Music & Art' },
  { word: 'Watercolor', category: 'Music & Art' },
  { word: 'Metronome', category: 'Music & Art' },
  { word: 'Saxophone', category: 'Music & Art' },
  { word: 'Mosaic', category: 'Music & Art' },
  { word: 'Ukulele', category: 'Music & Art' },
  { word: 'Caricature', category: 'Music & Art' },
  { word: 'Encore', category: 'Music & Art' },
  { word: 'Pottery', category: 'Music & Art' },
  // Pop Culture
  { word: 'Cosplay', category: 'Pop Culture' },
  { word: 'Headliner', category: 'Pop Culture' },
  { word: 'Crossover', category: 'Pop Culture' },
  { word: 'Fandom', category: 'Pop Culture' },
  { word: 'Boy Band', category: 'Pop Culture' },
  { word: 'Meme', category: 'Pop Culture' },
  { word: 'Easter Egg', category: 'Pop Culture' },
  { word: 'Cameo', category: 'Pop Culture' },
  { word: 'Remake', category: 'Pop Culture' },
  { word: 'Viral', category: 'Pop Culture' },
  { word: 'Paparazzi', category: 'Pop Culture' },
  { word: 'Spin-off', category: 'Pop Culture' },
  { word: 'Throwback', category: 'Pop Culture' },
  { word: 'Autograph', category: 'Pop Culture' },
  { word: 'Talk Show', category: 'Pop Culture' },
  // Internet & Tech
  { word: 'Podcast', category: 'Internet & Tech' },
  { word: 'Algorithm', category: 'Internet & Tech' },
  { word: 'Livestream', category: 'Internet & Tech' },
  { word: 'Playlist', category: 'Internet & Tech' },
  { word: 'Hashtag', category: 'Internet & Tech' },
  { word: 'Screenshot', category: 'Internet & Tech' },
  { word: 'Bluetooth', category: 'Internet & Tech' },
  { word: 'Airplane Mode', category: 'Internet & Tech' },
  { word: 'Wi-Fi', category: 'Internet & Tech' },
  { word: 'Emoji', category: 'Internet & Tech' },
  { word: 'Captcha', category: 'Internet & Tech' },
  { word: 'Dark Mode', category: 'Internet & Tech' },
  { word: 'Group Chat', category: 'Internet & Tech' },
  { word: 'Incognito', category: 'Internet & Tech' },
  { word: 'Autocorrect', category: 'Internet & Tech' },
  // World & Travel
  { word: 'Passport', category: 'World & Travel' },
  { word: 'Gondola', category: 'World & Travel' },
  { word: 'Fjord', category: 'World & Travel' },
  { word: 'Night Market', category: 'World & Travel' },
  { word: 'Souvenir', category: 'World & Travel' },
  { word: 'Jet Lag', category: 'World & Travel' },
  { word: 'Hostel', category: 'World & Travel' },
  { word: 'Ferry', category: 'World & Travel' },
  { word: 'Pyramids', category: 'World & Travel' },
  { word: 'Safari', category: 'World & Travel' },
  { word: 'Boardwalk', category: 'World & Travel' },
  { word: 'Tram', category: 'World & Travel' },
  { word: 'Customs', category: 'World & Travel' },
  { word: 'Duty Free', category: 'World & Travel' },
  { word: 'Postbox', category: 'World & Travel' },
];

export interface ImposterConfig {
  category: ImposterCategory;
  /** Number of clue laps around the table before voting (1–3). */
  clueRounds: number;
  /** Desired number of imposters (1 or 2; capped automatically if < 6 players). */
  imposterCount: number;
  /** Whether imposters get to see the category name. */
  imposterHint: boolean;
  /** Max seats at the table (3–10). */
  maxPlayers: number;
  /** Public tables show up in /lobbies; private tables require a passcode. */
  visibility: 'public' | 'private';
}

export const DEFAULT_IMPOSTER_CONFIG: ImposterConfig = {
  category: 'All mixed',
  clueRounds: 2,
  imposterCount: 1,
  imposterHint: true,
  maxPlayers: 8,
  visibility: 'public',
};

export function cleanImposterConfig(raw: unknown): ImposterConfig {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cat = IMPOSTER_CATEGORIES.includes(o.category as ImposterCategory)
    ? (o.category as ImposterCategory)
    : DEFAULT_IMPOSTER_CONFIG.category;
  const clueRounds = Math.max(1, Math.min(3, Math.round(Number(o.clueRounds) || 2)));
  const imposterCount = Math.max(1, Math.min(2, Math.round(Number(o.imposterCount) || 1)));
  const imposterHint = typeof o.imposterHint === 'boolean' ? o.imposterHint : true;
  const maxPlayers = Math.max(IMPOSTER_MIN_PLAYERS, Math.min(IMPOSTER_MAX_PLAYERS, Math.round(Number(o.maxPlayers) || 8)));
  const visibility = o.visibility === 'private' ? 'private' : 'public';
  return { category: cat, clueRounds, imposterCount, imposterHint, maxPlayers, visibility };
}

export interface ImposterClue {
  uid: string;
  round: number;
  text: string;
  at: number;
  skipped?: boolean;
}

export interface ImposterChatMsg {
  id: string;
  uid: string;
  text: string;
  at: number;
}

export interface ImposterRoundOutcome {
  winner: 'crew' | 'imposter';
  reason: 'caught' | 'survived' | 'stolen' | 'tie' | 'forfeit';
  votedOutId: string | null;
  tally: Record<string, number>;
  lastGuess?: { uid: string; guess: string; correct: boolean } | null;
  pointsAwarded: Record<string, number>;
}

/** Stored in Firestore under PlayDoc.imposter (server-authoritative). */
export interface ImposterServerState {
  phase: ImposterPhase;
  config: ImposterConfig;
  passcodeHash?: string | null;
  round: number;
  /** Words already used in this room so rounds don't repeat. */
  usedWords: string[];
  /** Current round's secret word (NEVER leaked to imposters before reveal). */
  secretWord: string | null;
  secretCategory: string | null;
  imposterIds: string[];
  /** Players who have peeked at their card and tapped ready. */
  readyIds: string[];
  /** Turn order for clue giving. */
  turnOrder: string[];
  /** Index into `turnOrder * clueRounds`. */
  turnIndex: number;
  clues: ImposterClue[];
  /** Ballot: voterUid -> suspectUid | 'skip'. */
  votes: Record<string, string>;
  /** Who is currently taking the last-word steal shot (if an imposter was voted out). */
  caughtImposterId: string | null;
  /** Cumulative scores across rounds in this room. */
  scores: Record<string, number>;
  /** Outcome of the latest completed round. */
  outcome: ImposterRoundOutcome | null;
  /** Live table banter. */
  chat: ImposterChatMsg[];
}

/** Client-safe view returned by readPlay() — secrets stripped per viewer. */
export interface ImposterClientState {
  phase: ImposterPhase;
  config: ImposterConfig;
  hasPasscode: boolean;
  round: number;
  /** Viewer's own role ('crew' | 'imposter' | null during lobby or spectator). */
  myRole: 'crew' | 'imposter' | null;
  /** Shown to crewmates (and to everyone during reveal); null for imposters mid-round. */
  secretWord: string | null;
  /** Shown to crewmates, to imposters if imposterHint is on, and to everyone during reveal. */
  category: string | null;
  /** Shown only to imposters when there are 2 imposters. */
  fellowImposters: string[];
  /** Revealed only during 'reveal' (or caughtImposterId during 'last_guess'). */
  imposterIds: string[];
  readyIds: string[];
  turnOrder: string[];
  turnIndex: number;
  currentSpeaker: string | null;
  currentClueLap: number;
  clues: ImposterClue[];
  /** During 'vote', only keys (who has voted) are exposed; full map revealed in 'last_guess' / 'reveal'. */
  votedIds: string[];
  myVote: string | null;
  votes: Record<string, string> | null;
  caughtImposterId: string | null;
  scores: Record<string, number>;
  outcome: ImposterRoundOutcome | null;
  chat: ImposterChatMsg[];
}

export function newImposterServerState(config: ImposterConfig, passcodeHash?: string | null): ImposterServerState {
  return {
    phase: 'lobby',
    config,
    passcodeHash: passcodeHash ?? null,
    round: 0,
    usedWords: [],
    secretWord: null,
    secretCategory: null,
    imposterIds: [],
    readyIds: [],
    turnOrder: [],
    turnIndex: 0,
    clues: [],
    votes: {},
    caughtImposterId: null,
    scores: {},
    outcome: null,
    chat: [],
  };
}

/** Normalize a word/guess for loose matching (case, spaces, punctuation, simple plural). */
export function normalizeImposterGuess(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function matchesSecretWord(guess: string, secret: string): boolean {
  const g = normalizeImposterGuess(guess);
  const s = normalizeImposterGuess(secret);
  if (!g || !s) return false;
  if (g === s) return true;
  if (g + 's' === s || s + 's' === g) return true;
  if (g + 'es' === s || s + 'es' === g) return true;
  return false;
}

/** Check if a clue illegally contains the secret word itself. */
export function clueLeaksSecret(clue: string, secret: string): boolean {
  const c = normalizeImposterGuess(clue);
  const s = normalizeImposterGuess(secret);
  if (!c || !s || s.length < 3) return false;
  return c.includes(s);
}

/** Tally ballots: returns who got the strict plurality (ties -> null). */
export function tallyImposterVotes(votes: Record<string, string>): {
  tally: Record<string, number>;
  votedOutId: string | null;
  tie: boolean;
} {
  const tally: Record<string, number> = {};
  for (const target of Object.values(votes)) {
    if (!target || target === 'skip') continue;
    tally[target] = (tally[target] ?? 0) + 1;
  }
  const entries = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return { tally, votedOutId: null, tie: true };
  if (entries.length >= 2 && entries[0][1] === entries[1][1]) {
    return { tally, votedOutId: null, tie: true };
  }
  return { tally, votedOutId: entries[0][0], tie: false };
}

export const IMPOSTER_RULES = [
  'Everyone gets the same secret word — except the Imposter.',
  'Go around the table dropping short clues. Too vague looks shady; too obvious hands it away.',
  'Vote out the bluffer. If caught, they get one last shot to guess the word and steal it.',
];
