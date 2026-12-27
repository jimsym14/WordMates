export type SpyTeam = 'cobalt' | 'pink';
export type SpyFormat = 'teams' | 'coop';
export type SpyCardRole = 'cobalt' | 'pink' | 'neutral' | 'retraction';
export type SpyCategory =
  | 'All mixed'
  | 'Classic Press'
  | 'Pop & Screen'
  | 'World & Science'
  | 'Food & Everyday';

export const SPY_CATEGORIES: readonly SpyCategory[] = [
  'All mixed',
  'Classic Press',
  'Pop & Screen',
  'World & Science',
  'Food & Everyday',
] as const;

export const SPY_MIN_PLAYERS_TEAMS = 4;
export const SPY_MIN_PLAYERS_COOP = 2;
export const SPY_MAX_PLAYERS = 10;
export const SPY_CLUE_MAX = 24;
export const SPY_COOP_TURNS = 7;

export const SPYMASTER_RULES: string[] = [
  'Two desks (Cobalt vs Pink) race to uncover all of their leads on a 5×5 grid — or play Co-op to clear 9 leads in 7 turns.',
  'Each Desk Chief sees the color keycard and gives a single-word clue plus a number (e.g. OCEAN · 3).',
  'Reporters tap up to clue + 1 leads. Hit a rival lead or neutral card and your turn ends immediately.',
  'Never tap the Retraction card — hitting it ends the game on the spot!',
];

export interface SpyConfig {
  format: SpyFormat;
  category: SpyCategory;
  maxPlayers: number;
  visibility: 'public' | 'private';
}

export interface SpyCardServer {
  word: string;
  role: SpyCardRole;
  revealed: boolean;
  revealedBy?: SpyTeam | null;
}

export interface SpyCardClient {
  word: string;
  role: SpyCardRole | null;
  revealed: boolean;
  revealedBy?: SpyTeam | null;
}

export interface SpyClue {
  word: string;
  /** -1 represents unlimited (∞); 0..9 are numeric counts. */
  count: number;
  team: SpyTeam;
  byUid: string;
  at: number;
}

export interface SpyLogEntry {
  id: string;
  team: SpyTeam;
  kind: 'clue' | 'guess' | 'pass' | 'system';
  text: string;
  role?: SpyCardRole | null;
  at: number;
}

export interface SpyServerState {
  phase: 'lobby' | 'clue' | 'guess' | 'over';
  gameNum: number;
  config: SpyConfig;
  passcodeHash: string | null;
  teams: { cobalt: string[]; pink: string[] };
  chiefs: { cobalt: string | null; pink: string | null };
  cards: SpyCardServer[];
  usedWords: string[];
  startingTeam: SpyTeam;
  activeTeam: SpyTeam;
  currentClue: SpyClue | null;
  guessesMade: number;
  guessesRemaining: number;
  remaining: { cobalt: number; pink: number };
  coopTurnsLeft: number;
  marks: Record<string, number[]>;
  winner: SpyTeam | 'coop' | null;
  endReason: 'cleared' | 'retraction' | 'opponent_cleared' | 'out_of_turns' | null;
  log: SpyLogEntry[];
}

export interface SpyClientState {
  phase: 'lobby' | 'clue' | 'guess' | 'over';
  gameNum: number;
  config: SpyConfig;
  hasPasscode: boolean;
  teams: { cobalt: string[]; pink: string[] };
  chiefs: { cobalt: string | null; pink: string | null };
  cards: SpyCardClient[];
  startingTeam: SpyTeam;
  activeTeam: SpyTeam;
  currentClue: SpyClue | null;
  guessesMade: number;
  guessesRemaining: number;
  remaining: { cobalt: number; pink: number };
  coopTurnsLeft: number;
  marks: Record<string, number[]>;
  winner: SpyTeam | 'coop' | null;
  endReason: 'cleared' | 'retraction' | 'opponent_cleared' | 'out_of_turns' | null;
  log: SpyLogEntry[];
  myTeam: SpyTeam | null;
  isChief: boolean;
}

type DeckCategory = Exclude<SpyCategory, 'All mixed'>;

const CLASSIC_PRESS_WORDS: readonly string[] = [
  'ANCHOR', 'ARCHIVE', 'ATLAS', 'BADGE', 'BANNER', 'BARREL', 'BEACON', 'BENCH', 'BLADE', 'BOARD',
  'BOLT', 'BOND', 'BRIDGE', 'BRIEF', 'BRUSH', 'BUNDLE', 'CABIN', 'CABLE', 'CANVAS', 'CARD',
  'CASTLE', 'CHAIN', 'CHALK', 'CHAPTER', 'CHART', 'CLOCK', 'CLOAK', 'CODE', 'COLUMN', 'COMPASS',
  'COVER', 'CRANE', 'CROWN', 'CURTAIN', 'DAGGER', 'DECK', 'DESK', 'DIAL', 'DOCK', 'DRAFT',
  'DRUM', 'EDITION', 'ENGINE', 'ENVELOPE', 'FERRY', 'FIELD', 'FILE', 'FLAG', 'FOLIO', 'FORGE',
  'FRAME', 'GAZETTE', 'GLASS', 'GLOBE', 'GRAIN', 'GUARD', 'HARBOR', 'HATCH', 'HELMET', 'HERALD',
  'HOOK', 'INDEX', 'IRON', 'JACKET', 'JOURNAL', 'KEY', 'KNIGHT', 'LADDER', 'LAMP', 'LATCH',
  'LEAD', 'LEDGER', 'LENS', 'LETTER', 'LEVER', 'LINE', 'LOCK', 'LOOM', 'MAGNET', 'MARGIN',
  'MASK', 'MAST', 'MEDAL', 'MILL', 'MIRROR', 'NEEDLE', 'NOTE', 'OFFICE', 'PAGE', 'PAPER',
  'PENNY', 'PILLAR', 'PIPE', 'PLANK', 'PLATE', 'PRESS', 'PRINT', 'PROOF', 'QUILL', 'VAULT',
];

const POP_SCREEN_WORDS: readonly string[] = [
  'ACTOR', 'ALBUM', 'ALIEN', 'ARCADE', 'ARENA', 'ARMOR', 'ARROW', 'AVATAR', 'BALLAD', 'BALLET',
  'BAND', 'BOSS', 'CAMERA', 'CAMPUS', 'CARTOON', 'CASINO', 'CAST', 'CHORUS', 'CINEMA', 'CIRCUS',
  'CLOWN', 'CLUB', 'COMEDY', 'COMIC', 'CONCERT', 'CONTROLLER', 'COSTUME', 'CRITIC', 'CROWD', 'CYBORG',
  'DANCE', 'DIRECTOR', 'DISCO', 'DRAGON', 'DRAMA', 'DREAM', 'DUET', 'ENCORE', 'EPIC', 'EPISODE',
  'FAN', 'FESTIVAL', 'FINALE', 'FLUTE', 'GALA', 'GENIE', 'GHOST', 'GIANT', 'GUITAR', 'HERO',
  'HORROR', 'IDOL', 'JAZZ', 'JOKER', 'KARAOKE', 'LEVEL', 'MAGIC', 'MARIO', 'MELODY', 'MEME',
  'MICROPHONE', 'MONSTER', 'MOVIE', 'MURAL', 'MUSEUM', 'MYSTERY', 'NINJA', 'NOVEL', 'OPERA', 'OSCAR',
  'PARADE', 'PIANO', 'PILOT', 'PIRATE', 'PIXEL', 'PLOT', 'PODCAST', 'POEM', 'PORTAL', 'POSTER',
  'PROP', 'PUPPET', 'QUEST', 'RADIO', 'REMIX', 'RIVAL', 'ROBOT', 'ROCKET', 'SCENE', 'SCORE',
  'SCREEN', 'SCRIPT', 'SEQUEL', 'SERIES', 'SHADOW', 'STAGE', 'STUDIO', 'TEMPO', 'VINYL', 'ZOMBIE',
];

const WORLD_SCIENCE_WORDS: readonly string[] = [
  'ACID', 'ALPINE', 'AMBER', 'ANTENNA', 'ARCTIC', 'ASTEROID', 'ATOM', 'AURORA', 'BAMBOO', 'BASALT',
  'BATTERY', 'BEAVER', 'BIOME', 'BISON', 'CACTUS', 'CANYON', 'CARBON', 'CELL', 'CIRCUIT', 'CLIFF',
  'CLOUD', 'COBALT', 'COMET', 'CORAL', 'CRATER', 'CRYSTAL', 'DELTA', 'DESERT', 'DIAMOND', 'DOLPHIN',
  'DUNE', 'EAGLE', 'EARTH', 'ECLIPSE', 'FALCON', 'FAULT', 'FERN', 'FJORD', 'FLINT', 'FOSSIL',
  'FROST', 'FUNGI', 'GALAXY', 'GEYSER', 'GLACIER', 'GRAVITY', 'GROVE', 'HAWK', 'HELIUM', 'HORIZON',
  'ICEBERG', 'ISLAND', 'IVORY', 'JUNGLE', 'KELP', 'LAGOON', 'LASER', 'LAVA', 'LICHEN', 'LIGHTNING',
  'LIZARD', 'LUNAR', 'MAGMA', 'MAMMOTH', 'MARBLE', 'MEADOW', 'MERCURY', 'METEOR', 'MOLECULE', 'MOON',
  'MOSS', 'NEBULA', 'NEUTRON', 'OASIS', 'OCEAN', 'ORBIT', 'OTTER', 'OZONE', 'PENGUIN', 'PLANET',
  'PLASMA', 'POLAR', 'PRISM', 'QUARTZ', 'RADAR', 'REEF', 'RIDGE', 'RIVER', 'SATURN', 'SENSOR',
  'SOLAR', 'SPARK', 'SPHINX', 'STORM', 'SUMMIT', 'TIDE', 'TUNDRA', 'TURBINE', 'VALLEY', 'VOLCANO',
];

const FOOD_EVERYDAY_WORDS: readonly string[] = [
  'ALMOND', 'APPLE', 'APRON', 'AVOCADO', 'BACON', 'BAGEL', 'BANANA', 'BARLEY', 'BASIL', 'BASKET',
  'BERRY', 'BISCUIT', 'BLANKET', 'BLENDER', 'BOTTLE', 'BREAD', 'BROTH', 'BUTTER', 'CANDLE', 'CARROT',
  'CEREAL', 'CHERRY', 'CHILI', 'CIDER', 'CINNAMON', 'CLOSET', 'COCOA', 'COFFEE', 'COOKIE', 'CORN',
  'COUCH', 'CREAM', 'CRUST', 'CUPCAKE', 'CURRY', 'DONUT', 'DOUGH', 'FAUCET', 'FLOUR', 'FORK',
  'GARLIC', 'GINGER', 'GRAPE', 'GRAVY', 'HONEY', 'JACKPOT', 'JAM', 'KETTLE', 'KITCHEN', 'LADLE',
  'LEMON', 'LETTUCE', 'LIME', 'MANGO', 'MAPLE', 'MELON', 'MINT', 'MUFFIN', 'MUG', 'MUSTARD',
  'NAPKIN', 'NOODLE', 'NUTMEG', 'OLIVE', 'ONION', 'ORANGE', 'OVEN', 'PANCAKE', 'PASTA', 'PEACH',
  'PEANUT', 'PEPPER', 'PICKLE', 'PILLOW', 'PIZZA', 'PLUM', 'POPCORN', 'PRETZEL', 'PUDDING', 'PUMPKIN',
  'RADISH', 'RAISIN', 'SALAD', 'SALSA', 'SALT', 'SAUCE', 'SPOON', 'STEAK', 'SUGAR', 'SYRUP',
  'TACO', 'TEA', 'TOAST', 'TOMATO', 'TOWEL', 'TRUFFLE', 'VANILLA', 'WAFFLE', 'WALNUT', 'YOGURT',
];

export const SPYMASTER_DECK: Record<DeckCategory, readonly string[]> = {
  'Classic Press': CLASSIC_PRESS_WORDS,
  'Pop & Screen': POP_SCREEN_WORDS,
  'World & Science': WORLD_SCIENCE_WORDS,
  'Food & Everyday': FOOD_EVERYDAY_WORDS,
};

export const ALL_SPYMASTER_WORDS: readonly string[] = [
  ...CLASSIC_PRESS_WORDS,
  ...POP_SCREEN_WORDS,
  ...WORLD_SCIENCE_WORDS,
  ...FOOD_EVERYDAY_WORDS,
];

function spyWordPool(category: SpyCategory): readonly string[] {
  if (category === 'All mixed') return ALL_SPYMASTER_WORDS;
  return SPYMASTER_DECK[category] ?? ALL_SPYMASTER_WORDS;
}

function fisherYates<T>(arr: readonly T[], randInt: (max: number) => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = randInt(i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function cleanSpyConfig(raw: unknown): SpyConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const format: SpyFormat = obj.format === 'coop' ? 'coop' : 'teams';
  const catRaw = typeof obj.category === 'string' ? obj.category : 'All mixed';
  const category: SpyCategory = (SPY_CATEGORIES as readonly string[]).includes(catRaw)
    ? (catRaw as SpyCategory)
    : 'All mixed';
  const minPlayers = format === 'coop' ? SPY_MIN_PLAYERS_COOP : SPY_MIN_PLAYERS_TEAMS;
  const maxRaw = Number(obj.maxPlayers);
  const maxPlayers = Number.isFinite(maxRaw)
    ? Math.max(minPlayers, Math.min(SPY_MAX_PLAYERS, Math.round(maxRaw)))
    : SPY_MAX_PLAYERS;
  const visibility: 'public' | 'private' = obj.visibility === 'private' ? 'private' : 'public';
  return { format, category, maxPlayers, visibility };
}

export function newSpyServerState(
  hostUid: string,
  cfg: SpyConfig,
  passcodeHash: string | null = null,
): SpyServerState {
  const clean = cleanSpyConfig(cfg);
  return {
    phase: 'lobby',
    gameNum: 0,
    config: clean,
    passcodeHash,
    teams: { cobalt: [hostUid], pink: [] },
    chiefs: { cobalt: hostUid, pink: null },
    cards: [],
    usedWords: [],
    startingTeam: 'cobalt',
    activeTeam: 'cobalt',
    currentClue: null,
    guessesMade: 0,
    guessesRemaining: 0,
    remaining: { cobalt: 0, pink: 0 },
    coopTurnsLeft: SPY_COOP_TURNS,
    marks: {},
    winner: null,
    endReason: null,
    log: [],
  };
}

export function dealSpyBoard(
  format: SpyFormat,
  category: SpyCategory,
  usedWords: readonly string[],
  randInt: (max: number) => number,
): {
  cards: SpyCardServer[];
  startingTeam: SpyTeam;
  remaining: { cobalt: number; pink: number };
  usedWords: string[];
} {
  const pool = spyWordPool(category);
  const used = new Set(usedWords);
  let fresh = pool.filter((w) => !used.has(w));
  let baseUsed: string[] = [...usedWords];
  if (fresh.length < 25) {
    fresh = [...pool];
    baseUsed = [];
  }
  const picked = fisherYates(fresh, randInt).slice(0, 25);
  const startingTeam: SpyTeam = format === 'coop' ? 'cobalt' : randInt(2) === 0 ? 'cobalt' : 'pink';
  const otherTeam: SpyTeam = startingTeam === 'cobalt' ? 'pink' : 'cobalt';

  const roles: SpyCardRole[] =
    format === 'coop'
      ? [
          ...Array<SpyCardRole>(9).fill('cobalt'),
          ...Array<SpyCardRole>(14).fill('neutral'),
          'retraction',
          'retraction',
        ]
      : [
          ...Array<SpyCardRole>(9).fill(startingTeam),
          ...Array<SpyCardRole>(8).fill(otherTeam),
          ...Array<SpyCardRole>(7).fill('neutral'),
          'retraction',
        ];

  const shuffledRoles = fisherYates(roles, randInt);
  const cards: SpyCardServer[] = picked.map((word, idx) => ({
    word,
    role: shuffledRoles[idx],
    revealed: false,
    revealedBy: null,
  }));

  const remaining =
    format === 'coop'
      ? { cobalt: 9, pink: 0 }
      : startingTeam === 'cobalt'
        ? { cobalt: 9, pink: 8 }
        : { cobalt: 8, pink: 9 };

  return {
    cards,
    startingTeam,
    remaining,
    usedWords: [...baseUsed, ...picked],
  };
}

export function validateSpyClue(
  rawWord: unknown,
  rawCount: unknown,
  unrevealedWords: readonly string[],
): { ok: true; word: string; count: number } | { ok: false; reason: string } {
  const clean = String(rawWord ?? '').trim().toUpperCase();
  if (!clean) return { ok: false, reason: 'Type a one-word clue first.' };
  if (clean.length > SPY_CLUE_MAX) return { ok: false, reason: `Keep clues under ${SPY_CLUE_MAX} characters.` };
  if (/\s/.test(clean)) return { ok: false, reason: 'Clues must be a single word (no spaces).' };
  if (!/^[A-Z0-9-]+$/.test(clean)) return { ok: false, reason: 'Use letters, numbers, or a hyphen only.' };

  const lettersOnly = clean.replace(/[^A-Z]/g, '');
  for (const wRaw of unrevealedWords) {
    const w = wRaw.toUpperCase();
    if (clean === w || (lettersOnly && lettersOnly === w)) {
      return { ok: false, reason: `“${clean}” is still on the board.` };
    }
    if (
      lettersOnly.length >= 4 &&
      w.length >= 4 &&
      (w.includes(lettersOnly) || lettersOnly.includes(w))
    ) {
      return { ok: false, reason: `Too close to a live word on the board.` };
    }
  }

  const num = Number(rawCount);
  if (!Number.isFinite(num)) return { ok: false, reason: 'Pick a count (0–9 or ∞).' };
  const rounded = Math.round(num);
  if (rounded === -1) return { ok: true, word: clean, count: -1 };
  if (rounded < 0 || rounded > 9) return { ok: false, reason: 'Count must be 0–9 or ∞.' };
  return { ok: true, word: clean, count: rounded };
}

export function makeSpyLog(
  team: SpyTeam,
  kind: SpyLogEntry['kind'],
  text: string,
  role?: SpyCardRole | null,
): SpyLogEntry {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    team,
    kind,
    text,
    role: role ?? null,
    at: Date.now(),
  };
}
