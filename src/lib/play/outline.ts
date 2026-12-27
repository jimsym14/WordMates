/**
 * Borderline — Guess the Country Outline pure engine.
 * Uses real Natural Earth cartographic silhouettes generated into country-outlines.json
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

export const OUTLINE_COUNTRIES: CountryEntry[] = COUNTRIES.filter((c) => Boolean(COUNTRY_OUTLINES[c.code]));

export const OUTLINE_REGIONS = ['World', 'Europe', 'Americas', 'Asia', 'Africa', 'Oceania'] as const;
export type OutlineRegionFilter = (typeof OUTLINE_REGIONS)[number];

export const OUTLINE_MAX_TRIES = 6;

export const OUTLINE_RULES = [
  'Study the country outline silhouette and guess its name in 6 tries.',
  'Each miss gives distance in km, a compass arrow pointing to the target, and proximity %.',
  'Stuck? Unlock Region (−60), Capital (−80), or the Flag (−100).',
];

export interface OutlineSetup {
  region: OutlineRegionFilter;
  count: number;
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
  points: number;
}

export function cleanOutlineSetup(raw: unknown): OutlineSetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<OutlineSetup>) : {};
  const region: OutlineRegionFilter = (OUTLINE_REGIONS as readonly string[]).includes(o.region ?? '')
    ? (o.region as OutlineRegionFilter)
    : 'World';
  const cnt = Math.round(Number(o.count ?? 5));
  const count = cnt === 3 || cnt === 8 ? cnt : 5;
  return { region, count };
}

export function poolForOutlineRegion(region: OutlineRegionFilter): CountryEntry[] {
  if (region === 'World') return OUTLINE_COUNTRIES;
  return OUTLINE_COUNTRIES.filter((c) => c.region === region);
}

function seededShuffle<T>(items: T[], r: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildOutlineDeck(seed: string, region: OutlineRegionFilter, count: number): CountryEntry[] {
  const pool = poolForOutlineRegion(region);
  const r = rng(`outline:${seed}:${region}`);
  const tier1 = seededShuffle(pool.filter((c) => c.tier === 1), r);
  const tier2 = seededShuffle(pool.filter((c) => c.tier === 2), r);
  const tier3 = seededShuffle(pool.filter((c) => c.tier === 3), r);

  const ordered: CountryEntry[] = [];
  const take = (arr: CountryEntry[], n: number) => {
    for (let i = 0; i < n && arr.length; i++) ordered.push(arr.shift()!);
  };
  take(tier1, Math.ceil(count * 0.45));
  take(tier2, Math.ceil(count * 0.35));
  ordered.push(...seededShuffle([...tier1, ...tier2, ...tier3], r));

  return ordered.slice(0, Math.min(count, pool.length));
}

export function dailyOutlineCountry(dateStr: string): CountryEntry {
  const r = rng(`borderline-daily:${dateStr}`);
  const pool = OUTLINE_COUNTRIES.filter((c) => c.tier <= 2);
  const list = pool.length > 0 ? pool : OUTLINE_COUNTRIES;
  return list[Math.floor(r() * list.length)];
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
  const deck = buildOutlineDeck(seed, setup.region, setup.count);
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
