/**
 * Redacted — WordMates' Taboo party game (Pass & Play + Online).
 *
 * Pure TypeScript (no 'use client', no React/Firebase imports) so both client
 * components and server handlers share the exact deck, matcher, and types.
 */

export const TABOO_MIN_COOP = 2;
export const TABOO_MIN_TEAMS = 4;
export const TABOO_MAX_PLAYERS = 10;
export const TABOO_CLUE_MAX = 90;
export const TABOO_GUESS_MAX = 48;

export const TABOO_CATEGORIES = [
  'All mixed',
  'Pop Culture & Media',
  'Internet & Tech',
  'Food & Nightlife',
  'Places & Travel',
  'Everyday Chaos',
  'Sports & Games',
] as const;

export type TabooCategory = (typeof TABOO_CATEGORIES)[number];
export type TabooDeckCategory = Exclude<TabooCategory, 'All mixed'>;
export type TabooDifficulty = 'easy' | 'medium' | 'spicy';
export type TabooFormat = 'teams' | 'coop';
export type TabooTeamId = 'cobalt' | 'pink';
export type TabooPhase = 'lobby' | 'handoff' | 'live' | 'turn_summary' | 'match_over';

export interface TabooCard {
  id: string;
  word: string;
  forbidden: [string, string, string, string, string];
  category: TabooDeckCategory;
  difficulty: TabooDifficulty;
}

export interface TabooConfig {
  format: TabooFormat;
  category: TabooCategory;
  turnSeconds: number;
  roundsPerTeam: number;
  skipLimit: number;
  maxPlayers: number;
  visibility: 'public' | 'private';
}

export interface TabooTurnCardLog {
  cardId: string;
  word: string;
  category: string;
  outcome: 'got' | 'buzzed' | 'skipped';
  byUid?: string | null;
  reason?: 'auto' | 'watcher' | null;
  offendingWord?: string | null;
  at: number;
}

export interface TabooStreamEntry {
  id: string;
  uid: string;
  kind: 'clue' | 'guess' | 'buzz' | 'hit' | 'skip' | 'system';
  text: string;
  at: number;
}

export interface TabooServerState {
  phase: TabooPhase;
  config: TabooConfig;
  passcodeHash: string | null;
  gameNum: number;
  round: number;
  totalTurns: number;
  turnNumber: number;
  activeTeam: TabooTeamId;
  activeGiverUid: string | null;
  teamOrder: Record<TabooTeamId, string[]>;
  teamCursors: Record<TabooTeamId, number>;
  teams: Record<TabooTeamId, string[]>;
  scores: Record<TabooTeamId, number>;
  usedCardIds: string[];
  currentCardId: string | null;
  skipsUsedThisTurn: number;
  turnEndsAt: number | null;
  turnLog: TabooTurnCardLog[];
  stream: TabooStreamEntry[];
  overtime: boolean;
}

export interface TabooClientState {
  phase: TabooPhase;
  config: TabooConfig;
  hasPasscode: boolean;
  gameNum: number;
  round: number;
  totalTurns: number;
  turnNumber: number;
  activeTeam: TabooTeamId;
  activeGiverUid: string | null;
  teams: Record<TabooTeamId, string[]>;
  scores: Record<TabooTeamId, number>;
  myTeam: TabooTeamId | null;
  myRole: 'giver' | 'guesser' | 'watcher' | null;
  /** Only populated for clue-giver & opposing watchers (or outside live turns). NEVER sent to guessers during 'live'. */
  currentCard: TabooCard | null;
  /** Safe metadata visible to guessers during 'live'. */
  currentCardMeta: { category: TabooDeckCategory; difficulty: TabooDifficulty } | null;
  skipsUsedThisTurn: number;
  turnEndsAt: number | null;
  turnLog: TabooTurnCardLog[];
  stream: TabooStreamEntry[];
  overtime: boolean;
}

export const TABOO_RULES = [
  'Get your team to guess the secret word — without saying it or any of the 5 redacted words.',
  'Pass & Play turns one phone into a loud living-room buzzer; Online enforces clues automatically and lets rivals hit Buzz.',
  'Score +1 for every hit, −1 on a buzz. Ties trigger Sudden Death overtime.',
];

type RawCard = [string, [string, string, string, string, string], TabooDifficulty];

function buildCategory(prefix: string, category: TabooDeckCategory, rows: RawCard[]): TabooCard[] {
  return rows.map(([word, forbidden, difficulty], i) => ({
    id: `${prefix}-${String(i + 1).padStart(2, '0')}`,
    word,
    forbidden,
    category,
    difficulty,
  }));
}

const POP_CULTURE_CARDS: RawCard[] = [
  ['Plot Twist', ['ending', 'surprise', 'movie', 'shock', 'story'], 'easy'],
  ['Binge Watch', ['netflix', 'episodes', 'series', 'couch', 'marathon'], 'easy'],
  ['Cliffhanger', ['ending', 'episode', 'wait', 'next', 'season'], 'medium'],
  ['Cameo', ['actor', 'brief', 'surprise', 'appearance', 'movie'], 'medium'],
  ['Soundtrack', ['music', 'movie', 'songs', 'score', 'background'], 'easy'],
  ['Red Carpet', ['celebrity', 'oscars', 'dress', 'walk', 'photos'], 'easy'],
  ['Spoiler', ['ruin', 'ending', 'secret', 'reveal', 'tell'], 'easy'],
  ['Prequel', ['before', 'movie', 'sequel', 'story', 'first'], 'medium'],
  ['Fandom', ['fans', 'obsessed', 'group', 'community', 'love'], 'medium'],
  ['Encore', ['concert', 'again', 'song', 'crowd', 'stage'], 'easy'],
  ['Autotune', ['sing', 'voice', 'pitch', 'robot', 'fix'], 'medium'],
  ['Box Office', ['tickets', 'money', 'cinema', 'movie', 'sales'], 'medium'],
  ['Reality TV', ['drama', 'show', 'cast', 'camera', 'scripted'], 'easy'],
  ['Jump Scare', ['horror', 'scream', 'loud', 'sudden', 'movie'], 'medium'],
  ['Villain', ['bad', 'evil', 'hero', 'enemy', 'story'], 'easy'],
  ['Karaoke', ['sing', 'lyrics', 'mic', 'bar', 'screen'], 'easy'],
  ['Vinyl', ['record', 'music', 'spin', 'album', 'needle'], 'medium'],
  ['Sitcom', ['comedy', 'laugh', 'episodes', 'show', 'funny'], 'medium'],
  ['Podcast', ['audio', 'listen', 'episode', 'host', 'mic'], 'easy'],
  ['Easter Egg', ['hidden', 'secret', 'clue', 'movie', 'reference'], 'spicy'],
  ['Lip Sync', ['mouth', 'pretend', 'sing', 'music', 'battle'], 'medium'],
  ['Stunt Double', ['actor', 'dangerous', 'jump', 'replace', 'scene'], 'medium'],
  ['Stan', ['obsessed', 'fan', 'super', 'eminem', 'celebrity'], 'spicy'],
  ['Trailer', ['preview', 'movie', 'watch', 'coming', 'teaser'], 'easy'],
  ['Paparazzi', ['camera', 'photos', 'celebrity', 'chase', 'famous'], 'medium'],
  ['Award Show', ['trophy', 'winner', 'stage', 'speech', 'nominate'], 'easy'],
  ['Reboot', ['remake', 'new', 'old', 'movie', 'again'], 'medium'],
  ['Spin Off', ['show', 'character', 'separate', 'new', 'original'], 'spicy'],
  ['Opening Night', ['premiere', 'first', 'tickets', 'crowd', 'debut'], 'medium'],
  ['Green Screen', ['cgi', 'background', 'edit', 'movie', 'effects'], 'easy'],
];

const INTERNET_TECH_CARDS: RawCard[] = [
  ['Algorithm', ['feed', 'code', 'tiktok', 'recommend', 'math'], 'medium'],
  ['Meme', ['funny', 'image', 'internet', 'joke', 'viral'], 'easy'],
  ['Podcast Mic', ['usb', 'talk', 'record', 'voice', 'audio'], 'medium'],
  ['Airplane Mode', ['phone', 'fly', 'signal', 'wifi', 'off'], 'easy'],
  ['Dark Mode', ['black', 'screen', 'night', 'light', 'theme'], 'easy'],
  ['Group Chat', ['text', 'friends', 'messages', 'mute', 'phone'], 'easy'],
  ['Wi-Fi', ['internet', 'router', 'wireless', 'signal', 'password'], 'easy'],
  ['Spam', ['junk', 'email', 'scam', 'inbox', 'unwanted'], 'easy'],
  ['Hashtag', ['pound', 'symbol', 'trend', 'post', 'tag'], 'easy'],
  ['Incognito', ['private', 'browser', 'history', 'secret', 'tab'], 'medium'],
  ['Doomscroll', ['bed', 'feed', 'phone', 'night', 'bad'], 'spicy'],
  ['Vibe Check', ['mood', 'energy', 'test', 'feel', 'pass'], 'spicy'],
  ['Screenshot', ['capture', 'screen', 'save', 'image', 'phone'], 'easy'],
  ['Bluetooth', ['wireless', 'pair', 'speaker', 'connect', 'headphones'], 'easy'],
  ['QR Code', ['scan', 'square', 'menu', 'camera', 'link'], 'easy'],
  ['Captcha', ['robot', 'traffic', 'verify', 'human', 'click'], 'medium'],
  ['Podcast Ad', ['sponsor', 'skip', 'promo', 'code', 'host'], 'medium'],
  ['Auto Correct', ['typing', 'wrong', 'change', 'spell', 'phone'], 'easy'],
  ['Livestream', ['live', 'watch', 'chat', 'broadcast', 'twitch'], 'easy'],
  ['Clickbait', ['title', 'shock', 'fake', 'headline', 'tap'], 'medium'],
  ['Ghosting', ['ignore', 'reply', 'disappear', 'text', 'dating'], 'medium'],
  ['Ratio', ['likes', 'replies', 'twitter', 'lose', 'comments'], 'spicy'],
  ['Thread', ['replies', 'post', 'chain', 'long', 'connect'], 'medium'],
  ['Firewall', ['security', 'block', 'hack', 'protect', 'network'], 'medium'],
  ['Cloud Storage', ['backup', 'files', 'drive', 'online', 'upload'], 'medium'],
  ['Emoji', ['face', 'icon', 'smile', 'text', 'yellow'], 'easy'],
  ['Podcast Host', ['speaker', 'interview', 'voice', 'episode', 'talk'], 'easy'],
  ['Keyboard Shortcut', ['ctrl', 'keys', 'copy', 'paste', 'fast'], 'medium'],
  ['Lag', ['slow', 'delay', 'ping', 'freeze', 'internet'], 'easy'],
  ['Two Factor', ['code', 'login', 'verify', 'sms', 'security'], 'spicy'],
];

const FOOD_NIGHTLIFE_CARDS: RawCard[] = [
  ['Espresso Martini', ['coffee', 'vodka', 'cocktail', 'drink', 'foam'], 'medium'],
  ['Happy Hour', ['cheap', 'drinks', 'bar', 'discount', 'afternoon'], 'easy'],
  ['Food Truck', ['van', 'street', 'wheels', 'tacos', 'window'], 'easy'],
  ['Charcuterie', ['cheese', 'board', 'meat', 'crackers', 'grapes'], 'medium'],
  ['Sourdough', ['bread', 'starter', 'crust', 'bakery', 'bake'], 'medium'],
  ['Ramen', ['noodles', 'broth', 'japan', 'egg', 'bowl'], 'easy'],
  ['Tasting Menu', ['courses', 'chef', 'fancy', 'plates', 'restaurant'], 'medium'],
  ['Speakeasy', ['secret', 'bar', 'hidden', 'door', 'password'], 'spicy'],
  ['Boba Tea', ['pearls', 'tapioca', 'straw', 'milk', 'sweet'], 'easy'],
  ['Brunch', ['breakfast', 'lunch', 'mimosa', 'sunday', 'eggs'], 'easy'],
  ['Wood Fired', ['pizza', 'oven', 'smoke', 'brick', 'crust'], 'medium'],
  ['Hot Sauce', ['spicy', 'pepper', 'burn', 'bottle', 'heat'], 'easy'],
  ['Tapas', ['small', 'plates', 'spain', 'share', 'bar'], 'medium'],
  ['Croissant', ['french', 'butter', 'flaky', 'pastry', 'crescent'], 'easy'],
  ['Matcha', ['green', 'tea', 'powder', 'latte', 'japan'], 'easy'],
  ['Dim Sum', ['dumplings', 'cart', 'chinese', 'small', 'steam'], 'medium'],
  ['Mocktail', ['alcohol', 'zero', 'drink', 'virgin', 'juice'], 'easy'],
  ['Leftovers', ['fridge', 'tomorrow', 'reheat', 'box', 'dinner'], 'easy'],
  ['Bouncer', ['club', 'door', 'check', 'velvet', 'guard'], 'easy'],
  ['Rooftop Bar', ['view', 'skyline', 'drinks', 'top', 'sunset'], 'easy'],
  ['Street Taco', ['tortilla', 'lime', 'cilantro', 'mexico', 'stand'], 'easy'],
  ['Gelato', ['italy', 'cream', 'scoop', 'cold', 'sweet'], 'easy'],
  ['Bottomless', ['refill', 'unlimited', 'drink', 'brunch', 'glass'], 'medium'],
  ['Pho', ['vietnam', 'noodle', 'soup', 'broth', 'basil'], 'medium'],
  ['Night Market', ['stalls', 'street', 'evening', 'snacks', 'lights'], 'medium'],
  ['Sommelier', ['wine', 'expert', 'taste', 'pair', 'bottle'], 'spicy'],
  ['Truffle', ['mushroom', 'expensive', 'fries', 'oil', 'earthy'], 'medium'],
  ['Dive Bar', ['cheap', 'neon', 'jukebox', 'cash', 'local'], 'spicy'],
  ['Kimchi', ['korean', 'cabbage', 'spicy', 'jar', 'sour'], 'medium'],
  ['Air Fryer', ['crispy', 'cook', 'basket', 'hot', 'oven'], 'easy'],
];

const PLACES_TRAVEL_CARDS: RawCard[] = [
  ['Jet Lag', ['sleep', 'tired', 'flight', 'zone', 'time'], 'easy'],
  ['Carry On', ['bag', 'overhead', 'plane', 'suitcase', 'cabin'], 'easy'],
  ['Boarding Pass', ['ticket', 'gate', 'scan', 'flight', 'seat'], 'easy'],
  ['Layover', ['wait', 'airport', 'connect', 'stop', 'hours'], 'easy'],
  ['Road Trip', ['car', 'drive', 'highway', 'music', 'snacks'], 'easy'],
  ['Hostel', ['bunk', 'cheap', 'backpack', 'sleep', 'room'], 'medium'],
  ['Passport', ['stamp', 'border', 'photo', 'book', 'country'], 'easy'],
  ['Sauna', ['steam', 'hot', 'sweat', 'wood', 'towel'], 'easy'],
  ['Window Seat', ['plane', 'view', 'wing', 'clouds', 'aisle'], 'easy'],
  ['Duty Free', ['airport', 'tax', 'perfume', 'shop', 'chocolate'], 'medium'],
  ['Boutique Hotel', ['stylish', 'small', 'room', 'lobby', 'stay'], 'medium'],
  ['Flea Market', ['vintage', 'stalls', 'used', 'bargain', 'weekend'], 'medium'],
  ['Observation Deck', ['view', 'city', 'tall', 'tower', 'sky'], 'medium'],
  ['Tourist Trap', ['overpriced', 'crowd', 'souvenir', 'fake', 'busy'], 'spicy'],
  ['Campfire', ['wood', 'smoke', 'tent', 'flames', 'marshmallows'], 'easy'],
  ['Subway', ['train', 'underground', 'metro', 'station', 'tunnel'], 'easy'],
  ['Lighthouse', ['ocean', 'beam', 'coast', 'tower', 'ships'], 'easy'],
  ['Cable Car', ['hill', 'wire', 'mountain', 'ride', 'view'], 'medium'],
  ['Beach Towel', ['sand', 'sun', 'dry', 'swim', 'blanket'], 'easy'],
  ['Souvenir', ['gift', 'magnet', 'trip', 'buy', 'remember'], 'easy'],
  ['Streetcar', ['tram', 'rails', 'city', 'bell', 'ride'], 'medium'],
  ['Check Out', ['hotel', 'key', 'leave', 'noon', 'bill'], 'easy'],
  ['Lost Luggage', ['missing', 'bag', 'claim', 'belt', 'airline'], 'medium'],
  ['Fjord', ['norway', 'water', 'cliff', 'glacier', 'bay'], 'spicy'],
  ['Boardwalk', ['beach', 'wood', 'ocean', 'pier', 'games'], 'medium'],
  ['Glamping', ['tent', 'luxury', 'camp', 'bed', 'outdoors'], 'spicy'],
  ['Jet Ski', ['water', 'ride', 'fast', 'waves', 'boat'], 'easy'],
  ['Botanical Garden', ['plants', 'flowers', 'green', 'walk', 'trees'], 'medium'],
  ['All Inclusive', ['resort', 'free', 'buffet', 'drinks', 'bracelet'], 'medium'],
  ['Round Trip', ['return', 'flight', 'back', 'ticket', 'two'], 'easy'],
];

const EVERYDAY_CHAOS_CARDS: RawCard[] = [
  ['Parallel Park', ['car', 'curb', 'reverse', 'tight', 'space'], 'easy'],
  ['IKEA Manual', ['build', 'furniture', 'screws', 'diagram', 'allen'], 'medium'],
  ['Snooze Button', ['alarm', 'morning', 'sleep', 'nine', 'wake'], 'easy'],
  ['Awkward Silence', ['quiet', 'pause', 'room', 'weird', 'nobody'], 'easy'],
  ['Paper Cut', ['finger', 'sharp', 'hurt', 'sting', 'sheet'], 'easy'],
  ['Small Talk', ['weather', 'chat', 'elevator', 'polite', 'boring'], 'easy'],
  ['Haircut Regret', ['barber', 'short', 'mirror', 'salon', 'cry'], 'spicy'],
  ['Tupperware', ['plastic', 'lid', 'container', 'missing', 'kitchen'], 'medium'],
  ['Dead Battery', ['charge', 'percent', 'cable', 'power', 'phone'], 'easy'],
  ['Lost Keys', ['pocket', 'door', 'lock', 'search', 'house'], 'easy'],
  ['Stubbed Toe', ['hurt', 'foot', 'corner', 'furniture', 'table'], 'easy'],
  ['Deja Vu', ['again', 'before', 'memory', 'weird', 'moment'], 'medium'],
  ['Rush Hour', ['traffic', 'commute', 'jam', 'cars', 'work'], 'easy'],
  ['Procrastinate', ['later', 'delay', 'deadline', 'avoid', 'put'], 'medium'],
  ['First Date', ['dinner', 'nervous', 'coffee', 'meet', 'romantic'], 'easy'],
  ['Elevator Music', ['background', 'lobby', 'quiet', 'ride', 'jazz'], 'medium'],
  ['Double Text', ['send', 'reply', 'message', 'wait', 'phone'], 'medium'],
  ['Brain Freeze', ['cold', 'ice', 'headache', 'slushie', 'fast'], 'easy'],
  ['Sneeze', ['nose', 'tissue', 'bless', 'allergy', 'loud'], 'easy'],
  ['Laundry Day', ['wash', 'fold', 'socks', 'dryer', 'basket'], 'easy'],
  ['Mismatched Sock', ['pair', 'lost', 'dryer', 'foot', 'two'], 'easy'],
  ['Pocket Dial', ['call', 'accident', 'pants', 'phone', 'ring'], 'medium'],
  ['Buyer Remorse', ['regret', 'spend', 'return', 'money', 'purchase'], 'spicy'],
  ['Reply All', ['email', 'everyone', 'oops', 'office', 'send'], 'medium'],
  ['Icebreaker', ['intro', 'meeting', 'game', 'name', 'fun'], 'medium'],
  ['Slow Walker', ['sidewalk', 'behind', 'block', 'pace', 'street'], 'easy'],
  ['Fitted Sheet', ['bed', 'fold', 'corner', 'elastic', 'mattress'], 'medium'],
  ['Jury Duty', ['court', 'summons', 'mail', 'trial', 'serve'], 'spicy'],
  ['Password Reset', ['forgot', 'email', 'link', 'login', 'change'], 'easy'],
  ['Sunday Scaries', ['monday', 'work', 'dread', 'evening', 'weekend'], 'spicy'],
];

const SPORTS_GAMES_CARDS: RawCard[] = [
  ['Sudden Death', ['overtime', 'tie', 'next', 'win', 'score'], 'medium'],
  ['Hat Trick', ['three', 'goals', 'soccer', 'hockey', 'player'], 'medium'],
  ['Benchwarmer', ['sit', 'substitute', 'coach', 'sideline', 'play'], 'medium'],
  ['Penalty Box', ['hockey', 'foul', 'minutes', 'sit', 'ice'], 'medium'],
  ['Speedrun', ['fast', 'video', 'record', 'beat', 'timer'], 'medium'],
  ['Boss Fight', ['level', 'final', 'health', 'enemy', 'video'], 'easy'],
  ['Cheat Code', ['secret', 'buttons', 'hack', 'unlock', 'game'], 'easy'],
  ['Photo Finish', ['close', 'race', 'line', 'camera', 'win'], 'medium'],
  ['Slam Dunk', ['basketball', 'hoop', 'rim', 'jump', 'score'], 'easy'],
  ['Checkmate', ['chess', 'king', 'trap', 'over', 'win'], 'easy'],
  ['Side Quest', ['mission', 'extra', 'rpg', 'story', 'main'], 'medium'],
  ['Trash Talk', ['tease', 'rival', 'brag', 'mouth', 'game'], 'easy'],
  ['Home Run', ['baseball', 'fence', 'swing', 'bases', 'four'], 'easy'],
  ['Respawn', ['die', 'back', 'again', 'video', 'point'], 'medium'],
  ['Hail Mary', ['football', 'throw', 'long', 'desperate', 'pass'], 'spicy'],
  ['Monopoly', ['board', 'money', 'rent', 'hotel', 'jail'], 'easy'],
  ['Buzzer Beater', ['clock', 'shot', 'second', 'basketball', 'last'], 'medium'],
  ['Rage Quit', ['angry', 'leave', 'controller', 'lose', 'disconnect'], 'medium'],
  ['Penalty Kick', ['soccer', 'goalie', 'spot', 'shoot', 'foul'], 'easy'],
  ['Underdog', ['unlikely', 'upset', 'win', 'small', 'team'], 'medium'],
  ['Clutch', ['pressure', 'moment', 'win', 'last', 'save'], 'spicy'],
  ['Pinball', ['flipper', 'ball', 'arcade', 'tilt', 'silver'], 'medium'],
  ['Escape Room', ['puzzle', 'locked', 'clues', 'hour', 'door'], 'easy'],
  ['Wild Card', ['uno', 'any', 'color', 'surprise', 'play'], 'easy'],
  ['Table Tennis', ['paddle', 'ping', 'pong', 'net', 'spin'], 'easy'],
  ['Power Up', ['boost', 'mario', 'mushroom', 'star', 'collect'], 'easy'],
  ['Co-Op', ['together', 'team', 'two', 'players', 'partner'], 'easy'],
  ['Overtime', ['extra', 'tie', 'period', 'clock', 'continue'], 'easy'],
  ['High Score', ['record', 'arcade', 'top', 'points', 'number'], 'easy'],
  ['Draft Pick', ['team', 'choose', 'rookie', 'league', 'round'], 'spicy'],
];

export const TABOO_DECK: TabooCard[] = [
  ...buildCategory('pop', 'Pop Culture & Media', POP_CULTURE_CARDS),
  ...buildCategory('tech', 'Internet & Tech', INTERNET_TECH_CARDS),
  ...buildCategory('food', 'Food & Nightlife', FOOD_NIGHTLIFE_CARDS),
  ...buildCategory('travel', 'Places & Travel', PLACES_TRAVEL_CARDS),
  ...buildCategory('chaos', 'Everyday Chaos', EVERYDAY_CHAOS_CARDS),
  ...buildCategory('sports', 'Sports & Games', SPORTS_GAMES_CARDS),
];

export const TABOO_CARD_MAP = new Map<string, TabooCard>(TABOO_DECK.map((c) => [c.id, c]));

export function cardById(id: string | null | undefined): TabooCard | null {
  if (!id) return null;
  return TABOO_CARD_MAP.get(id) ?? null;
}

const VALID_TURN_SECONDS = [45, 60, 75, 90];

export function cleanTabooConfig(raw: unknown): TabooConfig {
  const o = raw && typeof raw === 'object' ? (raw as Partial<TabooConfig>) : {};
  const format: TabooFormat = o.format === 'coop' ? 'coop' : 'teams';
  const category: TabooCategory = (TABOO_CATEGORIES as readonly string[]).includes(o.category ?? '')
    ? (o.category as TabooCategory)
    : 'All mixed';
  const ts = Math.round(Number(o.turnSeconds ?? 60));
  const turnSeconds = VALID_TURN_SECONDS.includes(ts) ? ts : 60;
  const rpt = Math.round(Number(o.roundsPerTeam ?? 2));
  const roundsPerTeam = Number.isFinite(rpt) ? Math.max(1, Math.min(4, rpt)) : 2;
  const sl = Math.round(Number(o.skipLimit ?? 3));
  const skipLimit = Number.isFinite(sl) ? Math.max(0, Math.min(99, sl)) : 3;
  const mp = Math.round(Number(o.maxPlayers ?? 8));
  const maxPlayers = Number.isFinite(mp) ? Math.max(format === 'coop' ? TABOO_MIN_COOP : TABOO_MIN_TEAMS, Math.min(TABOO_MAX_PLAYERS, mp)) : 8;
  const visibility: 'public' | 'private' = o.visibility === 'private' ? 'private' : 'public';
  return { format, category, turnSeconds, roundsPerTeam, skipLimit, maxPlayers, visibility };
}

export function newTabooServerState(config: TabooConfig, passcodeHash?: string | null): TabooServerState {
  return {
    phase: 'lobby',
    config,
    passcodeHash: passcodeHash ?? null,
    gameNum: 0,
    round: 1,
    totalTurns: config.format === 'coop' ? config.roundsPerTeam : config.roundsPerTeam * 2,
    turnNumber: 1,
    activeTeam: 'cobalt',
    activeGiverUid: null,
    teamOrder: { cobalt: [], pink: [] },
    teamCursors: { cobalt: 0, pink: 0 },
    teams: { cobalt: [], pink: [] },
    scores: { cobalt: 0, pink: 0 },
    usedCardIds: [],
    currentCardId: null,
    skipsUsedThisTurn: 0,
    turnEndsAt: null,
    turnLog: [],
    stream: [],
    overtime: false,
  };
}

/** Lowercase, fold diacritics, and collapse punctuation/hyphens into single spaces. */
export function normalizeTabooText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Light English stemmer so plurals & gerunds are caught without matching unrelated short roots. */
export function stemWord(raw: string): string {
  const w = raw.toLowerCase().trim();
  if (w.length <= 3) return w;
  if (w.length >= 5 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length >= 5 && w.endsWith('ing')) {
    const base = w.slice(0, -3);
    // swimming -> swim (collapse trailing doubled consonant)
    if (base.length >= 4 && base[base.length - 1] === base[base.length - 2]) {
      return base.slice(0, -1);
    }
    return base;
  }
  if (w.length >= 5 && w.endsWith('ed')) {
    const base = w.slice(0, -2);
    if (base.length >= 4 && base[base.length - 1] === base[base.length - 2]) {
      return base.slice(0, -1);
    }
    return base;
  }
  if (w.length >= 5 && (w.endsWith('es') || w.endsWith('er'))) {
    const suffixLen = 2;
    const base = w.slice(0, -suffixLen);
    if (base.length >= 3) {
      if (w.endsWith('es') && !/(sh|ch|ss|x|z|o)$/.test(base) && w.endsWith('s')) {
        return w.slice(0, -1);
      }
      return base;
    }
  }
  if (w.length >= 4 && w.endsWith('s') && !w.endsWith('ss')) {
    return w.slice(0, -1);
  }
  return w;
}

/**
 * Checks if a clue violates any word in the target card title (len >= 2) or
 * any of the 5 forbidden words, without false-positives on short substrings
 * like "ice" inside "nice", "app" inside "happy", or "art" inside "party".
 * Returns the exact offending word/phrase from the card, or null if clean.
 */
export function detectTabooViolation(clue: string, card: TabooCard): string | null {
  const normClue = normalizeTabooText(clue);
  if (!normClue) return null;
  const paddedClue = ` ${normClue} `;
  const clueTokens = normClue.split(' ').filter(Boolean);
  const compactClue = normClue.replace(/ /g, '');

  // Guard against spaced-out target cheats like "p i z z a" or "wi fi".
  const normCardWord = normalizeTabooText(card.word);
  const compactCardWord = normCardWord.replace(/ /g, '');
  if (compactCardWord.length >= 5 && compactClue.includes(compactCardWord)) {
    return card.word;
  }

  const targets: { display: string; norm: string }[] = [];
  for (const part of normCardWord.split(' ')) {
    if (part.length >= 2) targets.push({ display: card.word, norm: part });
  }
  for (const f of card.forbidden) {
    const normF = normalizeTabooText(f);
    if (normF) targets.push({ display: f, norm: normF });
  }

  for (const { display, norm } of targets) {
    if (norm.includes(' ')) {
      if (paddedClue.includes(` ${norm} `)) return display;
      const compactTarget = norm.replace(/ /g, '');
      if (compactTarget.length >= 5 && compactClue.includes(compactTarget)) return display;
      continue;
    }

    const targetStem = stemWord(norm);
    for (const token of clueTokens) {
      if (token === norm) return display;
      if (stemWord(token) === targetStem && targetStem.length >= 2) return display;
      if (norm.length >= 5 && token.startsWith(norm)) return display;
      if (token.length >= 5 && norm.startsWith(token)) return display;
    }
  }

  return null;
}

/** Loose answer match for guesses (strips leading a/an/the, punctuation, spacing, simple plurals). */
export function matchesTabooAnswer(guess: string, word: string): boolean {
  const clean = (s: string) =>
    normalizeTabooText(s)
      .replace(/^(a|an|the)\s+/, '')
      .replace(/ /g, '');
  const g = clean(guess);
  const w = clean(word);
  if (!g || !w) return false;
  if (g === w) return true;
  if (`${g}s` === w || `${w}s` === g) return true;
  if (`${g}es` === w || `${w}es` === g) return true;
  if (g.endsWith('ies') && `${g.slice(0, -3)}y` === w) return true;
  if (w.endsWith('ies') && `${w.slice(0, -3)}y` === g) return true;
  return false;
}

/** Draw a fresh card from the chosen category, recycling automatically once exhausted. */
export function drawTabooCard(
  category: TabooCategory,
  usedIds: string[],
  randInt: (max: number) => number = (max) => Math.floor(Math.random() * max)
): { card: TabooCard; usedCardIds: string[] } {
  const pool =
    category === 'All mixed'
      ? TABOO_DECK
      : TABOO_DECK.filter((c) => c.category === category);
  const safePool = pool.length > 0 ? pool : TABOO_DECK;
  const usedSet = new Set(usedIds);
  let fresh = safePool.filter((c) => !usedSet.has(c.id));
  let nextUsed = [...usedIds];
  if (fresh.length === 0) {
    fresh = safePool;
    const poolIds = new Set(safePool.map((c) => c.id));
    nextUsed = nextUsed.filter((id) => !poolIds.has(id));
  }
  const card = fresh[Math.max(0, Math.min(fresh.length - 1, randInt(fresh.length)))];
  nextUsed.push(card.id);
  return { card, usedCardIds: nextUsed };
}

/** Picks which team gets a newly joining player. */
export function balanceTeamForPlayer(
  teams: Record<TabooTeamId, string[]>,
  format: TabooFormat
): TabooTeamId {
  if (format === 'coop') return 'cobalt';
  return teams.cobalt.length <= teams.pink.length ? 'cobalt' : 'pink';
}
