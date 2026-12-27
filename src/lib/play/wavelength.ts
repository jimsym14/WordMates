// Dial In — Wavelength Spectrum Party Game (pure TS, safe on server & client).
// 120 unique spectrum cards (30 per category × 4 categories).

export const WAVELENGTH_MIN_PLAYERS = 2;
export const WAVELENGTH_MAX_PLAYERS = 10;
export const WAVELENGTH_CLUE_MAX = 60;

export const WAVELENGTH_CATEGORIES = [
  'All mixed',
  'Everyday Vibes',
  'Pop & Culture',
  'Spicy & Hot Takes',
  'Weird & Deep',
] as const;

export type WavelengthCategory = (typeof WAVELENGTH_CATEGORIES)[number];
export type WavelengthContentCategory = Exclude<WavelengthCategory, 'All mixed'>;
export type WavelengthRoundCount = 4 | 6 | 8 | 10;

export const WAVELENGTH_ROUNDS: readonly WavelengthRoundCount[] = [4, 6, 8, 10];

export const WAVELENGTH_RULES: string[] = [
  'One player is the Psychic each round and sees a hidden target wedge on the 0–100 dial.',
  'The Psychic drops one short clue fitting that exact spot between the two opposite extremes.',
  'Everyone else drags the dial needle and locks in where they think the wedge sits.',
  'Reveal opens the shutter: bullseye ±4 = +4 pts, close ±10 = +3 pts, near ±16 = +2 pts.',
  'The Psychic earns a sync bonus matching how closely the table read their mind!',
];

export interface WavelengthCard {
  id: string;
  category: WavelengthContentCategory;
  left: string;
  right: string;
}

export type WavelengthPhase = 'lobby' | 'clue' | 'dial' | 'reveal' | 'podium';

export interface WavelengthConfig {
  category: WavelengthCategory;
  totalRounds: WavelengthRoundCount;
  maxPlayers: number;
  visibility: 'public' | 'private';
}

export interface WavelengthRoundResult {
  round: number;
  card: WavelengthCard;
  psychicUid: string;
  clue: string;
  target: number;
  guesses: Record<string, number>;
  pointsAwarded: Record<string, number>;
}

export interface WavelengthServerState {
  phase: WavelengthPhase;
  gameNum: number;
  round: number;
  config: WavelengthConfig;
  passcodeHash: string | null;
  psychicOrder: string[];
  psychicIndex: number;
  psychicUid: string | null;
  currentCardId: string | null;
  usedCardIds: string[];
  target: number;
  clue: string;
  redrewThisTurn: boolean;
  guesses: Record<string, number>;
  scores: Record<string, number>;
  lastRound: WavelengthRoundResult | null;
  history: WavelengthRoundResult[];
}

export interface WavelengthClientState {
  phase: WavelengthPhase;
  gameNum: number;
  round: number;
  config: WavelengthConfig;
  hasPasscode: boolean;
  psychicUid: string | null;
  card: WavelengthCard | null;
  /** Anti-cheat: null for non-Psychics during 'clue' and 'dial'. */
  target: number | null;
  clue: string;
  redrewThisTurn: boolean;
  lockedUids: string[];
  myGuess: number | null;
  /** Full guesses revealed only during 'reveal' or 'podium'. */
  guesses: Record<string, number> | null;
  scores: Record<string, number>;
  lastRound: WavelengthRoundResult | null;
  history: WavelengthRoundResult[];
}

export const WAVELENGTH_DECK: WavelengthCard[] = [
  // ================= Everyday Vibes (30) =================
  { id: 'ev01', category: 'Everyday Vibes', left: 'Cold', right: 'Hot' },
  { id: 'ev02', category: 'Everyday Vibes', left: 'Morning person', right: 'Night owl' },
  { id: 'ev03', category: 'Everyday Vibes', left: 'Messy snack', right: 'Clean snack' },
  { id: 'ev04', category: 'Everyday Vibes', left: 'Cheap', right: 'Overpriced' },
  { id: 'ev05', category: 'Everyday Vibes', left: 'Boring chore', right: 'Satisfying chore' },
  { id: 'ev06', category: 'Everyday Vibes', left: 'Terrible gift', right: 'Unforgettable gift' },
  { id: 'ev07', category: 'Everyday Vibes', left: 'Short errand', right: 'All-day quest' },
  { id: 'ev08', category: 'Everyday Vibes', left: 'Quiet spot', right: 'Loud spot' },
  { id: 'ev09', category: 'Everyday Vibes', left: 'Awkward greeting', right: 'Iconic greeting' },
  { id: 'ev10', category: 'Everyday Vibes', left: 'Forgettable smell', right: 'Instant nostalgia smell' },
  { id: 'ev11', category: 'Everyday Vibes', left: 'Hard to spell', right: 'Easy to spell' },
  { id: 'ev12', category: 'Everyday Vibes', left: 'Bad habit', right: 'Superpower' },
  { id: 'ev13', category: 'Everyday Vibes', left: 'Emergency purchase', right: 'Impulse purchase' },
  { id: 'ev14', category: 'Everyday Vibes', left: 'Worst seat', right: 'Best seat' },
  { id: 'ev15', category: 'Everyday Vibes', left: 'Needs ketchup', right: 'Ruined by ketchup' },
  { id: 'ev16', category: 'Everyday Vibes', left: 'Rough Monday', right: 'Peak Friday' },
  { id: 'ev17', category: 'Everyday Vibes', left: 'Tiny nuisance', right: 'Day-ruining event' },
  { id: 'ev18', category: 'Everyday Vibes', left: 'Low-maintenance pet', right: 'Chaotic pet' },
  { id: 'ev19', category: 'Everyday Vibes', left: 'Looks hard, is easy', right: 'Looks easy, is brutal' },
  { id: 'ev20', category: 'Everyday Vibes', left: 'Plain', right: 'Fancy' },
  { id: 'ev21', category: 'Everyday Vibes', left: 'Bad weather', right: 'Main-character weather' },
  { id: 'ev22', category: 'Everyday Vibes', left: 'Always lost', right: 'Never lost' },
  { id: 'ev23', category: 'Everyday Vibes', left: 'Awful roommate trait', right: 'Dream roommate trait' },
  { id: 'ev24', category: 'Everyday Vibes', left: 'Better cold', right: 'Better hot' },
  { id: 'ev25', category: 'Everyday Vibes', left: 'Forgotten instantly', right: 'Remembered forever' },
  { id: 'ev26', category: 'Everyday Vibes', left: 'Underpacked', right: 'Way overpacked' },
  { id: 'ev27', category: 'Everyday Vibes', left: 'Boring hobby', right: 'Impresses everyone' },
  { id: 'ev28', category: 'Everyday Vibes', left: 'Weak excuse', right: 'Airtight excuse' },
  { id: 'ev29', category: 'Everyday Vibes', left: 'Harmless lie', right: 'Huge betrayal' },
  { id: 'ev30', category: 'Everyday Vibes', left: 'Outdated tech', right: 'Futuristic tech' },

  // ================= Pop & Culture (30) =================
  { id: 'pc01', category: 'Pop & Culture', left: 'Overrated movie', right: 'Underrated masterpiece' },
  { id: 'pc02', category: 'Pop & Culture', left: 'Main character', right: 'Sidekick energy' },
  { id: 'pc03', category: 'Pop & Culture', left: 'Guilty pleasure song', right: 'Unashamed banger' },
  { id: 'pc04', category: 'Pop & Culture', left: 'Cozy game', right: 'Controller-breaking game' },
  { id: 'pc05', category: 'Pop & Culture', left: 'Villain you hate', right: 'Villain who had a point' },
  { id: 'pc06', category: 'Pop & Culture', left: 'Worst sequel', right: 'Better than the original' },
  { id: 'pc07', category: 'Pop & Culture', left: 'Niche internet lore', right: 'Everyone’s grandma knows' },
  { id: 'pc08', category: 'Pop & Culture', left: 'Aged terribly', right: 'Aged like fine wine' },
  { id: 'pc09', category: 'Pop & Culture', left: 'Boring superhero power', right: 'Game-breaking power' },
  { id: 'pc10', category: 'Pop & Culture', left: 'Background TV show', right: 'Phone-down prestige TV' },
  { id: 'pc11', category: 'Pop & Culture', left: 'Cringe meme', right: 'Timeless meme' },
  { id: 'pc12', category: 'Pop & Culture', left: 'Bad karaoke choice', right: 'Crowd-pleasing karaoke' },
  { id: 'pc13', category: 'Pop & Culture', left: 'Terrible crossover', right: 'Dream crossover' },
  { id: 'pc14', category: 'Pop & Culture', left: 'Skippable intro', right: 'Never-skip intro' },
  { id: 'pc15', category: 'Pop & Culture', left: 'Easy trivia topic', right: 'PhD-level lore' },
  { id: 'pc16', category: 'Pop & Culture', left: 'Worst concert venue', right: 'Dream concert venue' },
  { id: 'pc17', category: 'Pop & Culture', left: 'Sad movie', right: 'Feel-good movie' },
  { id: 'pc18', category: 'Pop & Culture', left: 'Fictional place to avoid', right: 'Fictional place to move' },
  { id: 'pc19', category: 'Pop & Culture', left: 'Overused trope', right: 'Always works trope' },
  { id: 'pc20', category: 'Pop & Culture', left: 'Low-budget charm', right: 'Big-budget spectacle' },
  { id: 'pc21', category: 'Pop & Culture', left: 'One-hit wonder', right: 'Hall of Fame legend' },
  { id: 'pc22', category: 'Pop & Culture', left: 'Forgettable mascot', right: 'Global icon' },
  { id: 'pc23', category: 'Pop & Culture', left: 'Hard to explain plot', right: 'Explained in 3 words' },
  { id: 'pc24', category: 'Pop & Culture', left: 'Unlikely comeback', right: 'Guaranteed revival' },
  { id: 'pc25', category: 'Pop & Culture', left: 'Underrated band', right: 'Stadium juggernaut' },
  { id: 'pc26', category: 'Pop & Culture', left: 'Boring sport to watch', right: 'Edge-of-seat drama' },
  { id: 'pc27', category: 'Pop & Culture', left: 'Bad costume idea', right: 'Instant contest winner' },
  { id: 'pc28', category: 'Pop & Culture', left: 'Too many remakes', right: 'Deserves a remake' },
  { id: 'pc29', category: 'Pop & Culture', left: 'Quiet soundtrack', right: 'Iconic needle drop' },
  { id: 'pc30', category: 'Pop & Culture', left: 'Slow burn', right: 'Non-stop chaos' },

  // ================= Spicy & Hot Takes (30) =================
  { id: 'sh01', category: 'Spicy & Hot Takes', left: 'Red flag', right: 'Green flag' },
  { id: 'sh02', category: 'Spicy & Hot Takes', left: 'Unforgivable crime', right: 'Completely justified' },
  { id: 'sh03', category: 'Spicy & Hot Takes', left: 'Totally normal', right: 'Deeply unhinged' },
  { id: 'sh04', category: 'Spicy & Hot Takes', left: 'Fake luxury', right: 'Real luxury' },
  { id: 'sh05', category: 'Spicy & Hot Takes', left: 'Mildly annoying text', right: 'Friendship-ending text' },
  { id: 'sh06', category: 'Spicy & Hot Takes', left: 'Bad first-date spot', right: 'Elite first-date spot' },
  { id: 'sh07', category: 'Spicy & Hot Takes', left: 'Overhyped city', right: 'Actually lives up' },
  { id: 'sh08', category: 'Spicy & Hot Takes', left: 'Worst pizza topping', right: 'Essential pizza topping' },
  { id: 'sh09', category: 'Spicy & Hot Takes', left: 'Silly flex', right: 'Genuinely cool flex' },
  { id: 'sh10', category: 'Spicy & Hot Takes', left: 'Not a sport', right: 'Pure athleticism' },
  { id: 'sh11', category: 'Spicy & Hot Takes', left: 'Overpaid job', right: 'Severely underpaid job' },
  { id: 'sh12', category: 'Spicy & Hot Takes', left: 'Terrible advice', right: 'Life-changing advice' },
  { id: 'sh13', category: 'Spicy & Hot Takes', left: 'Weakest superpower', right: 'Secretly terrifying' },
  { id: 'sh14', category: 'Spicy & Hot Takes', left: 'Weird to eat alone', right: 'Better eaten alone' },
  { id: 'sh15', category: 'Spicy & Hot Takes', left: 'Hard truth', right: 'Hot garbage take' },
  { id: 'sh16', category: 'Spicy & Hot Takes', left: 'Tourist trap', right: 'Worth every minute' },
  { id: 'sh17', category: 'Spicy & Hot Takes', left: 'Pretentious', right: 'Effortlessly cool' },
  { id: 'sh18', category: 'Spicy & Hot Takes', left: 'Worst small talk topic', right: 'Instant best-friend topic' },
  { id: 'sh19', category: 'Spicy & Hot Takes', left: 'Waste of money', right: 'Best money ever spent' },
  { id: 'sh20', category: 'Spicy & Hot Takes', left: 'Strictly for kids', right: 'Better as an adult' },
  { id: 'sh21', category: 'Spicy & Hot Takes', left: 'Chaotic evil', right: 'Lawful good' },
  { id: 'sh22', category: 'Spicy & Hot Takes', left: 'Too spicy', right: 'Needs more spice' },
  { id: 'sh23', category: 'Spicy & Hot Takes', left: 'Out of fashion', right: 'Timeless classic' },
  { id: 'sh24', category: 'Spicy & Hot Takes', left: 'Not worth waking up for', right: 'Cancel everything for' },
  { id: 'sh25', category: 'Spicy & Hot Takes', left: 'Awkward in silence', right: 'Better in silence' },
  { id: 'sh26', category: 'Spicy & Hot Takes', left: 'Corporate buzzword', right: 'Actually useful phrase' },
  { id: 'sh27', category: 'Spicy & Hot Takes', left: 'Overly dramatic', right: 'Totally underreacting' },
  { id: 'sh28', category: 'Spicy & Hot Takes', left: 'Questionable trend', right: 'Peak culture' },
  { id: 'sh29', category: 'Spicy & Hot Takes', left: 'Annoying sound', right: 'Instant ASMR bliss' },
  { id: 'sh30', category: 'Spicy & Hot Takes', left: 'Scammy vibe', right: 'Too good to miss' },

  // ================= Weird & Deep (30) =================
  { id: 'wd01', category: 'Weird & Deep', left: 'Definitely real', right: 'Definitely a simulation' },
  { id: 'wd02', category: 'Weird & Deep', left: 'Useless in an apocalypse', right: 'Essential in an apocalypse' },
  { id: 'wd03', category: 'Weird & Deep', left: 'Easily fightable animal', right: 'Zero chance of survival' },
  { id: 'wd04', category: 'Weird & Deep', left: 'Soup', right: 'Salad' },
  { id: 'wd05', category: 'Weird & Deep', left: 'Sandwich', right: 'Not a sandwich' },
  { id: 'wd06', category: 'Weird & Deep', left: 'Temporary', right: 'Eternal' },
  { id: 'wd07', category: 'Weird & Deep', left: 'Round energy', right: 'Pointy energy' },
  { id: 'wd08', category: 'Weird & Deep', left: 'Ancient', right: 'Brand new' },
  { id: 'wd09', category: 'Weird & Deep', left: 'Mystery', right: 'Solved science' },
  { id: 'wd10', category: 'Weird & Deep', left: 'Tiny', right: 'Unfathomably huge' },
  { id: 'wd11', category: 'Weird & Deep', left: 'Art', right: 'Not art' },
  { id: 'wd12', category: 'Weird & Deep', left: 'Nature', right: 'Nurture' },
  { id: 'wd13', category: 'Weird & Deep', left: 'Pure luck', right: 'Pure skill' },
  { id: 'wd14', category: 'Weird & Deep', left: 'Feels like Tuesday', right: 'Feels like Saturday' },
  { id: 'wd15', category: 'Weird & Deep', left: 'Good band name', right: 'Good pet name' },
  { id: 'wd16', category: 'Weird & Deep', left: 'Harmless robot', right: 'Starts uprising' },
  { id: 'wd17', category: 'Weird & Deep', left: 'Spooky at 2 a.m.', right: 'Cozy at 2 a.m.' },
  { id: 'wd18', category: 'Weird & Deep', left: 'Easy to forget', right: 'Haunts your brain' },
  { id: 'wd19', category: 'Weird & Deep', left: 'Smells blue', right: 'Smells yellow' },
  { id: 'wd20', category: 'Weird & Deep', left: 'Could be an alien', right: '100% Earthling' },
  { id: 'wd21', category: 'Weird & Deep', left: 'Fragile', right: 'Indestructible' },
  { id: 'wd22', category: 'Weird & Deep', left: 'Predictable', right: 'Complete wildcard' },
  { id: 'wd23', category: 'Weird & Deep', left: 'Calm ocean', right: 'Uncharted deep sea' },
  { id: 'wd24', category: 'Weird & Deep', left: 'Practical invention', right: 'Glorious nonsense' },
  { id: 'wd25', category: 'Weird & Deep', left: 'Slow time', right: 'Time flies' },
  { id: 'wd26', category: 'Weird & Deep', left: 'Local legend', right: 'World history' },
  { id: 'wd27', category: 'Weird & Deep', left: 'Safe to touch', right: 'Pressing ends civilization' },
  { id: 'wd28', category: 'Weird & Deep', left: 'Soft texture', right: 'Crunchy texture' },
  { id: 'wd29', category: 'Weird & Deep', left: 'Ordinary dream', right: 'Fever dream' },
  { id: 'wd30', category: 'Weird & Deep', left: 'Unspoken rule', right: 'Written law' },
];

export const WAVELENGTH_CARD_MAP = new Map<string, WavelengthCard>(
  WAVELENGTH_DECK.map((c) => [c.id, c]),
);

export function wavelengthCardById(id: string | null | undefined): WavelengthCard | null {
  if (!id) return null;
  return WAVELENGTH_CARD_MAP.get(id) ?? null;
}

export function cleanWavelengthConfig(raw: unknown): WavelengthConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const catRaw = typeof obj.category === 'string' ? obj.category : 'All mixed';
  const category: WavelengthCategory = (WAVELENGTH_CATEGORIES as readonly string[]).includes(catRaw)
    ? (catRaw as WavelengthCategory)
    : 'All mixed';
  const rRaw = Number(obj.totalRounds);
  const totalRounds: WavelengthRoundCount =
    rRaw === 4 || rRaw === 8 || rRaw === 10 ? rRaw : 6;
  const maxRaw = Number(obj.maxPlayers);
  const maxPlayers = Number.isFinite(maxRaw)
    ? Math.max(WAVELENGTH_MIN_PLAYERS, Math.min(WAVELENGTH_MAX_PLAYERS, Math.round(maxRaw)))
    : WAVELENGTH_MAX_PLAYERS;
  const visibility: 'public' | 'private' = obj.visibility === 'private' ? 'private' : 'public';
  return { category, totalRounds, maxPlayers, visibility };
}

export function newWavelengthServerState(
  hostUid: string,
  cfg: WavelengthConfig,
  passcodeHash: string | null = null,
): WavelengthServerState {
  const clean = cleanWavelengthConfig(cfg);
  return {
    phase: 'lobby',
    gameNum: 0,
    round: 0,
    config: clean,
    passcodeHash,
    psychicOrder: [hostUid],
    psychicIndex: 0,
    psychicUid: null,
    currentCardId: null,
    usedCardIds: [],
    target: 50,
    clue: '',
    redrewThisTurn: false,
    guesses: {},
    scores: { [hostUid]: 0 },
    lastRound: null,
    history: [],
  };
}

export function drawWavelengthCard(
  category: WavelengthCategory,
  usedIds: readonly string[],
  randInt: (max: number) => number,
): { card: WavelengthCard; usedCardIds: string[] } {
  const pool =
    category === 'All mixed'
      ? WAVELENGTH_DECK
      : WAVELENGTH_DECK.filter((c) => c.category === category);
  const used = new Set(usedIds);
  const fresh = pool.filter((c) => !used.has(c.id));
  if (fresh.length === 0) {
    const card = pool[randInt(pool.length)];
    return { card, usedCardIds: [card.id] };
  }
  const card = fresh[randInt(fresh.length)];
  return { card, usedCardIds: [...usedIds, card.id] };
}

/**
 * Score a single guesser's dial placement against the hidden target (0..100).
 * - ±4  -> 4 pts ('bullseye')
 * - ±10 -> 3 pts ('close')
 * - ±16 -> 2 pts ('near')
 * - >16 -> 0 pts ('miss')
 */
export function wavelengthTargetScore(
  guess: number,
  target: number,
): { points: 0 | 2 | 3 | 4; zone: 'bullseye' | 'close' | 'near' | 'miss'; diff: number } {
  const g = Math.max(0, Math.min(100, Math.round(guess)));
  const t = Math.max(0, Math.min(100, Math.round(target)));
  const diff = Math.abs(g - t);
  if (diff <= 4) return { points: 4, zone: 'bullseye', diff };
  if (diff <= 10) return { points: 3, zone: 'close', diff };
  if (diff <= 16) return { points: 2, zone: 'near', diff };
  return { points: 0, zone: 'miss', diff };
}

/**
 * Psychic sync bonus based on all locked guessers' scores:
 * - No guesses -> 0
 * - Mean >= 2 and at least one bullseye (4) -> 4
 * - Otherwise min(3, Math.round(mean))
 */
export function wavelengthPsychicScore(guessScores: readonly number[]): number {
  if (guessScores.length === 0) return 0;
  const sum = guessScores.reduce((acc, s) => acc + s, 0);
  const mean = sum / guessScores.length;
  if (mean >= 2 && guessScores.some((s) => s >= 4)) return 4;
  return Math.min(3, Math.round(mean));
}
