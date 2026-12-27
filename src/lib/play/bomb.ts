// Hot Type — Word Bomb Elimination & Survival (pure TS, safe on server & client).
// Every syllable pool is verified against public/words/play.txt (167k words).

import type { BotLevel } from './modes';

export const BOMB_MIN_PARTY = 2;
export const BOMB_MAX_PLAYERS = 8;
export const BOMB_BOT_UID = 'bot';

/** 20-letter bonus rack: hitting every letter grants +1 Heart (up to maxHearts) and +300 bonus. */
export const BOMB_ALPHABET = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'L',
  'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'W', 'Y',
] as const;

export const BOMB_PACES = {
  fast: { label: 'Fast', seconds: 8 },
  standard: { label: 'Standard', seconds: 10 },
  chill: { label: 'Chill', seconds: 13 },
} as const;

export type BombPace = keyof typeof BOMB_PACES;
export type BombTier = 'common' | 'spicy' | 'hot';
export type BombPhase = 'lobby' | 'live' | 'over';

export const BOMB_RULES: string[] = [
  'When the hot syllable slug lands on you, type any valid English word containing it before the fuse burns out.',
  'No repeating words already played this match. Invalid words shake — they never cost a heart until time hits zero.',
  'Every full pass around the table speeds up the fuse (down to a 5s floor) and escalates syllable tiers.',
  'Clear all 20 letters on your Alphabet Rack to score +300 and earn +1 Heart (up to your starting cap).',
  'Last press operator standing wins the edition.',
];

export const BOMB_SYLLABLES_COMMON: readonly string[] = [
  'AN', 'AR', 'AT', 'EN', 'ER', 'ES', 'IN', 'ON', 'OR', 'AL',
  'EL', 'IL', 'OL', 'UL', 'ST', 'CH', 'SH', 'TH', 'TR', 'PR',
  'GR', 'PL', 'CL', 'BR', 'CR', 'DR', 'FL', 'FR', 'SL', 'SP',
  'BL', 'GL', 'SC', 'SK', 'SM', 'SN', 'SW', 'WH', 'CK', 'ND',
  'NT', 'NG', 'MP', 'LD', 'LK', 'LT', 'RM', 'RN', 'RT', 'CT',
  'PT', 'EA', 'EE', 'OO', 'OU', 'AI', 'OA', 'IE', 'LE', 'RE',
];

export const BOMB_SYLLABLES_SPICY: readonly string[] = [
  'ING', 'ION', 'ENT', 'ATE', 'TER', 'ERS', 'EST', 'STR', 'THR', 'SCR',
  'SPR', 'ACK', 'ICK', 'OCK', 'UCK', 'AND', 'END', 'IND', 'OND', 'UND',
  'ARK', 'ORK', 'ARM', 'ART', 'ORT', 'AST', 'IST', 'OST', 'UST', 'ALL',
  'ELL', 'ILL', 'OLL', 'ASH', 'ISH', 'USH', 'TCH', 'DGE', 'GHT', 'NCE',
  'RCH', 'RGE', 'BLE', 'PLE', 'TLE', 'GLE', 'DLE', 'OUT', 'OUR', 'EAR',
  'AIR', 'OWN',
];

export const BOMB_SYLLABLES_HOT: readonly string[] = [
  'QU', 'PH', 'WR', 'KN', 'EX', 'OX', 'AX', 'IX', 'ZE', 'ZA',
  'ZI', 'ZO', 'JU', 'JA', 'JO', 'JE', 'VA', 'VE', 'VI', 'VO',
  'GY', 'HY', 'LY', 'MY', 'NY', 'PY', 'RY', 'SY', 'TY', 'CY',
  'AW', 'EW', 'OW',
];

export interface BombConfig {
  pace: BombPace;
  startingHearts: 2 | 3;
  maxPlayers: number;
  visibility: 'public' | 'private';
}

export interface BombPlayerState {
  hearts: number;
  maxHearts: number;
  alive: boolean;
  wordsPlayed: number;
  score: number;
  streak: number;
  bestStreak: number;
  lettersHit: string[];
  racksCleared: number;
  longestWord: string;
}

export interface BombFeedEntry {
  id: string;
  uid: string;
  kind: 'word' | 'boom' | 'heart' | 'system';
  text: string;
  syllable?: string;
  points?: number;
  at: number;
}

export interface BombServerState {
  phase: BombPhase;
  round: number;
  config: BombConfig;
  passcodeHash: string | null;
  turnOrder: string[];
  activeUid: string | null;
  turnNumber: number;
  syllable: string;
  tier: BombTier;
  fuseMs: number;
  turnEndsAt: number;
  consecutiveFails: number;
  usedWords: string[];
  players: Record<string, BombPlayerState>;
  winnerUid: string | null;
  feed: BombFeedEntry[];
  startedAt: number | null;
  finishedAt: number | null;
}

export interface BombClientState {
  phase: BombPhase;
  round: number;
  config: BombConfig;
  hasPasscode: boolean;
  turnOrder: string[];
  activeUid: string | null;
  turnNumber: number;
  syllable: string;
  tier: BombTier;
  fuseMs: number;
  turnEndsAt: number;
  consecutiveFails: number;
  usedWordsCount: number;
  recentWords: string[];
  players: Record<string, BombPlayerState>;
  winnerUid: string | null;
  feed: BombFeedEntry[];
  startedAt: number | null;
  finishedAt: number | null;
}

export function cleanBombConfig(raw: unknown): BombConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const paceRaw = String(obj.pace ?? 'standard');
  const pace: BombPace = paceRaw === 'fast' || paceRaw === 'chill' ? paceRaw : 'standard';
  const heartsRaw = Number(obj.startingHearts);
  const startingHearts: 2 | 3 = heartsRaw === 2 ? 2 : 3;
  const maxRaw = Number(obj.maxPlayers);
  const maxPlayers = Number.isFinite(maxRaw)
    ? Math.max(BOMB_MIN_PARTY, Math.min(BOMB_MAX_PLAYERS, Math.round(maxRaw)))
    : BOMB_MAX_PLAYERS;
  const visibility: 'public' | 'private' = obj.visibility === 'private' ? 'private' : 'public';
  return { pace, startingHearts, maxPlayers, visibility };
}

export function defaultBombPlayer(hearts: number): BombPlayerState {
  const h = hearts === 2 ? 2 : 3;
  return {
    hearts: h,
    maxHearts: h,
    alive: true,
    wordsPlayed: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lettersHit: [],
    racksCleared: 0,
    longestWord: '',
  };
}

export function newBombServerState(
  hostUid: string,
  cfg: BombConfig,
  passcodeHash: string | null = null,
): BombServerState {
  const clean = cleanBombConfig(cfg);
  return {
    phase: 'lobby',
    round: 1,
    config: clean,
    passcodeHash,
    turnOrder: [hostUid],
    activeUid: null,
    turnNumber: 0,
    syllable: '',
    tier: 'common',
    fuseMs: BOMB_PACES[clean.pace].seconds * 1000,
    turnEndsAt: 0,
    consecutiveFails: 0,
    usedWords: [],
    players: {
      [hostUid]: defaultBombPlayer(clean.startingHearts),
    },
    winnerUid: null,
    feed: [],
    startedAt: null,
    finishedAt: null,
  };
}

/**
 * Escalating turn timer: starts at pace seconds (8s/10s/13s) and tightens by 450ms
 * per full table lap down to a 5000ms floor.
 */
export function bombFuseMs(pace: BombPace, turnNumber: number, aliveCount: number): number {
  const base = BOMB_PACES[pace].seconds * 1000;
  const laps = Math.floor(Math.max(0, turnNumber) / Math.max(2, aliveCount));
  return Math.max(5000, base - laps * 450);
}

/**
 * Picks a syllable scaled by turn progression:
 * - turns 0–4: common
 * - turns 5–11: mix common & spicy
 * - turns 12+: mix spicy & hot
 */
export function pickBombSyllable(
  turnNumber: number,
  lastSyllable: string,
  randInt: (max: number) => number,
): { syllable: string; tier: BombTier } {
  const prev = lastSyllable.toUpperCase();
  let tier: BombTier;
  if (turnNumber < 5) {
    tier = 'common';
  } else if (turnNumber < 12) {
    tier = randInt(100) < 55 ? 'common' : 'spicy';
  } else {
    tier = randInt(100) < 55 ? 'spicy' : 'hot';
  }

  const pool =
    tier === 'common'
      ? BOMB_SYLLABLES_COMMON
      : tier === 'spicy'
        ? BOMB_SYLLABLES_SPICY
        : BOMB_SYLLABLES_HOT;

  for (let tries = 0; tries < 8; tries++) {
    const pick = pool[randInt(pool.length)];
    if (pick !== prev) return { syllable: pick, tier };
  }
  return { syllable: pool[0] === prev ? pool[1] : pool[0], tier };
}

export function normalizeBombWord(raw: unknown): string {
  return String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .slice(0, 24);
}

export function validateBombWord(
  rawWord: string,
  syllable: string,
  usedWords: readonly string[],
  dict: Set<string>,
): { ok: true; word: string } | { ok: false; reason: 'short' | 'missing_syllable' | 'used' | 'not_word'; message: string } {
  const word = normalizeBombWord(rawWord);
  const syl = syllable.toLowerCase().trim();
  if (word.length < Math.max(3, syl.length)) {
    return { ok: false, reason: 'short', message: 'Type at least 3 letters.' };
  }
  if (!word.includes(syl)) {
    return { ok: false, reason: 'missing_syllable', message: `Must contain “${syl.toUpperCase()}”.` };
  }
  if (usedWords.includes(word)) {
    return { ok: false, reason: 'used', message: `“${word.toUpperCase()}” was already used.` };
  }
  if (!dict.has(word)) {
    return { ok: false, reason: 'not_word', message: `“${word.toUpperCase()}” isn’t in the dictionary.` };
  }
  return { ok: true, word };
}

export function scoreBombWord(
  word: string,
  tier: BombTier,
  remainingMs: number,
  fuseMs: number,
  streakBefore: number,
): number {
  const lenBonus = Math.min(140, Math.max(0, word.length - 3) * 20);
  const tierBonus = tier === 'hot' ? 75 : tier === 'spicy' ? 35 : 0;
  const safeFuse = Math.max(1000, fuseMs);
  const clampedRem = Math.max(0, Math.min(safeFuse, remainingMs));
  const speedBonus = Math.round((clampedRem / safeFuse) * 80);
  const streakBonus = Math.min(5, Math.max(0, streakBefore)) * 15;
  return 80 + lenBonus + tierBonus + speedBonus + streakBonus;
}

const ALPHABET_SET = new Set<string>(BOMB_ALPHABET);

export function applyAlphabetProgress(
  prevLetters: readonly string[],
  word: string,
): { nextLetters: string[]; cleared: boolean } {
  const seen = new Set(prevLetters.map((c) => c.toUpperCase()));
  for (const ch of word.toUpperCase()) {
    if (ALPHABET_SET.has(ch)) seen.add(ch);
  }
  if (seen.size >= BOMB_ALPHABET.length) {
    return { nextLetters: [], cleared: true };
  }
  return { nextLetters: [...seen].sort(), cleared: false };
}

export function nextAliveUid(
  turnOrder: readonly string[],
  players: Record<string, BombPlayerState>,
  currentUid: string | null,
): string | null {
  const alive = turnOrder.filter((uid) => players[uid]?.alive);
  if (alive.length === 0) return null;
  if (!currentUid) return alive[0];
  const idx = turnOrder.indexOf(currentUid);
  if (idx === -1) return alive[0];
  for (let step = 1; step <= turnOrder.length; step++) {
    const candidate = turnOrder[(idx + step) % turnOrder.length];
    if (players[candidate]?.alive) return candidate;
  }
  return alive[0];
}

/**
 * Picks a valid dictionary word for the bot, tuned by BotLevel.
 * Returns null when the bot "panics" and lets the bomb explode.
 */
export function pickBotBombWord(
  syllable: string,
  usedWords: readonly string[],
  dict: Set<string>,
  level: BotLevel,
  tier: BombTier,
  rand: () => number = Math.random,
): string | null {
  const failChance =
    level === 'easy'
      ? tier === 'hot' ? 0.42 : tier === 'spicy' ? 0.28 : 0.14
      : level === 'sharp'
        ? tier === 'hot' ? 0.1 : tier === 'spicy' ? 0.05 : 0.02
        : tier === 'hot' ? 0.24 : tier === 'spicy' ? 0.14 : 0.06;

  if (rand() < failChance) return null;

  const syl = syllable.toLowerCase();
  const used = new Set(usedWords);
  const maxLen = level === 'easy' ? 6 : level === 'steady' ? 8 : 14;
  const candidates: string[] = [];

  for (const w of dict) {
    if (w.length < Math.max(3, syl.length) || w.length > maxLen) continue;
    if (used.has(w)) continue;
    if (w.includes(syl)) {
      candidates.push(w);
      if (candidates.length >= 160) break;
    }
  }

  if (candidates.length === 0) return null;
  if (level === 'sharp') {
    candidates.sort((a, b) => b.length - a.length);
    const pool = candidates.slice(0, Math.min(20, candidates.length));
    return pool[Math.floor(rand() * pool.length)];
  }
  return candidates[Math.floor(rand() * candidates.length)];
}
