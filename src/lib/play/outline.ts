/**
 * Borderline — Guess the Country Outline pure engine.
 * Uses real Natural Earth 10m cartographic silhouettes generated into country-outlines.json
 * and shares distance/compass/matching helpers from ./geo.
 *
 * Pure TypeScript (no 'use client', no React/Firebase imports).
 */
import outlinesJson from './country-outlines.json';
import { rng } from './engine';
import {
  bearingCompass,
  COUNTRIES,
  haversineKm,
  matchesCountryName,
  type CountryEntry,
} from './geo';
import type { BotLevel } from './modes';

export const COUNTRY_OUTLINES: Record<string, string> = outlinesJson as Record<string, string>;

import {
  OUTLINE_DIFFICULTIES,
  OUTLINE_EXCLUDED_CODES,
  OUTLINE_REGIONS,
  OUTLINE_RULES,
  type OutlineDifficulty,
  type OutlineRegionFilter,
} from './options';
export {
  OUTLINE_DIFFICULTIES,
  OUTLINE_EXCLUDED_CODES,
  OUTLINE_REGIONS,
  OUTLINE_RULES,
  type OutlineDifficulty,
  type OutlineRegionFilter,
};

export const OUTLINE_COUNTRIES: CountryEntry[] = COUNTRIES.filter(
  (c) => Boolean(COUNTRY_OUTLINES[c.code]) && !OUTLINE_EXCLUDED_CODES.has(c.code)
);

export const OUTLINE_MAX_TRIES = 6;

export interface OutlineSetup {
  region: OutlineRegionFilter;
  count: number;
  difficulty?: OutlineDifficulty;
}

export interface OutlineGuess {
  guess: string;
  code: string | null;
  correct: boolean;
  km: number;
  arrow: string;
  bearing: string;
  proximity: number;
}

export interface OutlineRoundLog {
  code: string;
  guesses: OutlineGuess[];
  hintsUsed: number;
  solved: boolean;
  skipped?: boolean;
  points: number;
}

export function cleanOutlineDifficulty(raw: unknown): OutlineDifficulty {
  return raw === 'iconic' || raw === 'all' ? raw : 'standard';
}

export function cleanOutlineSetup(raw: unknown): OutlineSetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<OutlineSetup>) : {};
  const region: OutlineRegionFilter = (OUTLINE_REGIONS as readonly string[]).includes(o.region ?? '')
    ? (o.region as OutlineRegionFilter)
    : 'World';
  const cnt = Math.round(Number(o.count ?? 5));
  const count = Math.min(cnt === 3 || cnt === 8 ? cnt : 5, poolForOutlineRegion(region, 'all').length);
  const difficulty = cleanOutlineDifficulty(o.difficulty);
  return { region, count, difficulty };
}

export function poolForOutlineRegion(
  region: OutlineRegionFilter,
  difficulty: OutlineDifficulty = 'standard'
): CountryEntry[] {
  const base = region === 'World' ? OUTLINE_COUNTRIES : OUTLINE_COUNTRIES.filter((c) => c.region === region);
  if (difficulty === 'all') return base;
  const maxTier = difficulty === 'iconic' ? 1 : 2;
  const filtered = base.filter((c) => c.tier <= maxTier);
  return filtered.length >= 3 ? filtered : base;
}

function seededShuffle<T>(items: T[], r: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildOutlineDeck(
  seed: string,
  region: OutlineRegionFilter,
  count: number,
  difficulty: OutlineDifficulty = 'standard'
): CountryEntry[] {
  let pool = poolForOutlineRegion(region, difficulty);
  if (pool.length < count) {
    // Fall back to full region pool so small region+difficulty slices still fill the requested run length.
    pool = region === 'World' ? OUTLINE_COUNTRIES : OUTLINE_COUNTRIES.filter((c) => c.region === region);
  }
  const r = rng(`outline:${seed}:${region}:${difficulty}`);
  const tier1 = seededShuffle(pool.filter((c) => c.tier === 1), r);
  const tier2 = seededShuffle(pool.filter((c) => c.tier === 2), r);
  const tier3 = seededShuffle(pool.filter((c) => c.tier === 3), r);

  const ordered: CountryEntry[] = [];
  const take = (arr: CountryEntry[], n: number) => {
    for (let i = 0; i < n && arr.length; i++) ordered.push(arr.shift()!);
  };
  take(tier1, Math.ceil(count * (difficulty === 'iconic' ? 1 : 0.45)));
  take(tier2, Math.ceil(count * 0.35));
  ordered.push(...seededShuffle([...tier1, ...tier2, ...tier3], r));

  return ordered.slice(0, Math.min(count, pool.length));
}

export function dailyOutlineCountry(dateStr: string): CountryEntry {
  const r = rng(`borderline-daily:${dateStr}`);
  const pool = poolForOutlineRegion('World', 'standard');
  const list = pool.length > 0 ? pool : OUTLINE_COUNTRIES;
  return list[Math.floor(r() * list.length)];
}

/**
 * Default free WordMates clue: letter counts & word spaces of the country name.
 * Preserves readable word grouping (e.g. "Sri Lanka" -> [3, 5], totalLetters: 8).
 */
export function outlineLetterPattern(name: string): {
  words: number[];
  rawWords: string[];
  totalLetters: number;
} {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const words = parts.map((w) => w.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, '').length).filter((n) => n > 0);
  const totalLetters = words.reduce((s, n) => s + n, 0);
  return { words, rawWords: parts, totalLetters };
}

/** Friendly capital label for Borderline Hint #2 (e.g. "Colombo" for Sri Lanka instead of a tongue-twister). */
export function outlineDisplayCapital(country: CountryEntry): string {
  return country.commonCapital ?? country.capital;
}

/** Hint #3: one land neighbor if defined, or the nearest country by distance for islands. */
export function outlineNeighborHint(country: CountryEntry): string {
  if (country.neighbors && country.neighbors.length > 0) {
    return `Borders ${country.neighbors[0]}`;
  }
  let best: CountryEntry | null = null;
  let bestKm = Infinity;
  for (const other of OUTLINE_COUNTRIES) {
    if (other.code === country.code) continue;
    const km = haversineKm(country.lat, country.lon, other.lat, other.lon);
    if (km < bestKm) {
      bestKm = km;
      best = other;
    }
  }
  return best ? `Near ${best.name}` : `In ${country.region}`;
}

export function evaluateOutlineGuess(guessInput: string, target: CountryEntry): OutlineGuess {
  const trimmed = guessInput.trim();
  if (!trimmed) {
    return { guess: '', code: null, correct: false, km: -1, arrow: '?', bearing: '—', proximity: 0 };
  }
  if (matchesCountryName(trimmed, target)) {
    return {
      guess: target.name,
      code: target.code,
      correct: true,
      km: 0,
      arrow: '🎯',
      bearing: 'HERE',
      proximity: 100,
    };
  }
  const guessed = COUNTRIES.find((c) => matchesCountryName(trimmed, c)) ?? null;
  if (!guessed) {
    return { guess: trimmed, code: null, correct: false, km: -1, arrow: '?', bearing: '—', proximity: 0 };
  }
  const km = haversineKm(guessed.lat, guessed.lon, target.lat, target.lon);
  const compass = bearingCompass(guessed.lat, guessed.lon, target.lat, target.lon);
  const proximity = Math.max(0, Math.min(99, Math.round(100 - (km / 15_000) * 100)));
  return {
    guess: guessed.name,
    code: guessed.code,
    correct: false,
    km,
    arrow: compass.arrow,
    bearing: compass.label,
    proximity,
  };
}

export function outlineRoundPoints(solved: boolean, tries: number, hintsUsed: number): number {
  if (!solved) return 0;
  const baseTable = [500, 420, 340, 260, 180, 120];
  const base = baseTable[Math.max(0, Math.min(baseTable.length - 1, tries - 1))] ?? 120;
  const hintTable = [0, 60, 140, 240];
  const penalty = hintTable[Math.max(0, Math.min(hintTable.length - 1, hintsUsed))] ?? 240;
  return Math.max(60, base - penalty);
}

export function botOutlineRun(
  seed: string,
  setup: OutlineSetup,
  level: BotLevel
): { score: number; solvedCount: number; totalTries: number; steps: { at: number; code: string; solved: boolean; tries: number; points: number }[] } {
  const deck = buildOutlineDeck(seed, setup.region, setup.count, setup.difficulty ?? 'standard');
  const r = rng(`outline-bot:${seed}:${level}`);
  const solveProb = level === 'easy' ? 0.55 : level === 'steady' ? 0.78 : 0.94;
  const baseMs = level === 'easy' ? 14_000 : level === 'steady' ? 9500 : 6200;

  let score = 0;
  let solvedCount = 0;
  let totalTries = 0;
  let at = 0;
  const steps: { at: number; code: string; solved: boolean; tries: number; points: number }[] = [];

  for (const c of deck) {
    const dt = Math.round(baseMs * (0.7 + r() * 0.7));
    at += dt;
    const tierAdj = c.tier === 3 ? 0.15 : c.tier === 2 ? 0.05 : 0;
    const solved = r() < Math.max(0.25, solveProb - tierAdj);
    const tries = solved
      ? Math.max(1, Math.min(OUTLINE_MAX_TRIES, 1 + Math.floor(r() * (level === 'sharp' ? 3 : 5))))
      : OUTLINE_MAX_TRIES;
    const hints = solved && r() < (level === 'easy' ? 0.5 : 0.2) ? 1 : 0;
    const points = outlineRoundPoints(solved, tries, hints);
    if (solved) solvedCount++;
    totalTries += tries;
    score += points;
    steps.push({ at, code: c.code, solved, tries, points });
  }

  return { score, solvedCount, totalTries, steps };
}
