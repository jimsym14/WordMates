/**
 * Rootline — Zero-slop Etymology Game pure engine.
 * Combines 3 tactile formats:
 *   - `alchemy`:  Combine 2 stamped ancient root tiles (e.g. GOAT + SONG) -> deduce the English word.
 *   - `shift`:    See the modern word + definition -> pick its surprising original literal meaning.
 *   - `imposter`: 4 words -> spot the 1 false friend that doesn't share the root family!
 */
import { rng } from './engine';
import { ETYMOLOGY_ENTRIES, type EtymologyEntry, type EtymologyOriginGroup } from './etymology-data';
import type { BotLevel } from './modes';

export type { EtymologyEntry, EtymologyOriginGroup };

import {
  ETYMOLOGY_CATEGORIES,
  ETYMOLOGY_RULES,
  type EtymologyCategory,
} from './options';
export { ETYMOLOGY_CATEGORIES, ETYMOLOGY_RULES, type EtymologyCategory };

export type EtymologyFormat = 'alchemy' | 'shift' | 'imposter';
export type EtymologyInputMode = 'choices' | 'type';

export const ETYMOLOGY_HINT_PENALTY = 50;

export interface EtymologySetup {
  category: EtymologyCategory;
  count: number;
  inputMode: EtymologyInputMode;
}

export interface EtymologyQuestion {
  entryId: string;
  format: EtymologyFormat;
  options: string[];
  answer: string;
}

export interface EtymologyAnswerLog {
  entryId: string;
  format: EtymologyFormat;
  guess: string;
  correct: boolean;
  hintUsed: boolean;
  elapsedMs: number;
  points: number;
}

export const ETYMOLOGY_BY_ID = new Map<string, EtymologyEntry>(ETYMOLOGY_ENTRIES.map((e) => [e.id, e]));

export function cleanEtymologySetup(raw: unknown): EtymologySetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<EtymologySetup>) : {};
  const category: EtymologyCategory = (ETYMOLOGY_CATEGORIES as readonly string[]).includes(o.category ?? '')
    ? (o.category as EtymologyCategory)
    : 'All Origins';
  const cnt = Math.round(Number(o.count ?? 5));
  const count = cnt === 8 ? 8 : 5;
  const inputMode: EtymologyInputMode = o.inputMode === 'type' ? 'type' : 'choices';
  return { category, count, inputMode };
}

function seededShuffle<T>(items: T[], r: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function poolForCategory(category: EtymologyCategory): EtymologyEntry[] {
  if (category === 'Greek Roots') {
    return ETYMOLOGY_ENTRIES.filter((e) => e.category === 'Greek Roots' || /greek/i.test(e.originLang));
  }
  if (category === 'Myth & Stories') {
    return ETYMOLOGY_ENTRIES.filter((e) => e.category === 'Myth & Stories');
  }
  if (category === 'Word Cousins') {
    return ETYMOLOGY_ENTRIES.filter((e) => Boolean(e.imposter));
  }
  return ETYMOLOGY_ENTRIES;
}

function buildQuestion(entry: EtymologyEntry, format: EtymologyFormat, r: () => number): EtymologyQuestion {
  if (format === 'imposter' && entry.imposter) {
    const options = seededShuffle([...entry.imposter.cousins, entry.imposter.imposterWord], r);
    return { entryId: entry.id, format: 'imposter', options, answer: entry.imposter.imposterWord };
  }
  if (format === 'alchemy' && entry.alchemy) {
    const options = seededShuffle([entry.word, ...entry.alchemy.distractors], r);
    return { entryId: entry.id, format: 'alchemy', options, answer: entry.word };
  }
  if (entry.shift) {
    const options = seededShuffle([entry.shift.original, ...entry.shift.distractors], r);
    return { entryId: entry.id, format: 'shift', options, answer: entry.shift.original };
  }
  if (entry.alchemy) {
    const options = seededShuffle([entry.word, ...entry.alchemy.distractors], r);
    return { entryId: entry.id, format: 'alchemy', options, answer: entry.word };
  }
  const options = seededShuffle([...entry.imposter!.cousins, entry.imposter!.imposterWord], r);
  return { entryId: entry.id, format: 'imposter', options, answer: entry.imposter!.imposterWord };
}

function availableFormats(entry: EtymologyEntry): EtymologyFormat[] {
  const f: EtymologyFormat[] = [];
  if (entry.alchemy) f.push('alchemy');
  if (entry.shift) f.push('shift');
  if (entry.imposter) f.push('imposter');
  return f;
}

export function buildEtymologyDeck(
  seed: string,
  category: EtymologyCategory,
  count: number
): EtymologyQuestion[] {
  const r = rng(`rootline:${seed}:${category}`);
  const pool = seededShuffle(poolForCategory(category), r);
  const picked = pool.slice(0, Math.min(count, pool.length));
  const out: EtymologyQuestion[] = [];
  const preferredCycle: EtymologyFormat[] = ['alchemy', 'shift', 'imposter'];

  for (let i = 0; i < picked.length; i++) {
    const entry = picked[i];
    const avail = availableFormats(entry);
    let chosen: EtymologyFormat;
    if (category === 'Word Cousins' && avail.includes('imposter')) {
      chosen = 'imposter';
    } else {
      const want = preferredCycle[i % preferredCycle.length];
      chosen = avail.includes(want) ? want : avail[Math.floor(r() * avail.length)];
    }
    out.push(buildQuestion(entry, chosen, r));
  }
  return out;
}

export function dailyEtymologyDeck(dateStr: string): EtymologyQuestion[] {
  return buildEtymologyDeck(`rootline-daily:${dateStr}`, 'All Origins', 5);
}

function normWord(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

export function evaluateEtymologyAnswer(
  q: EtymologyQuestion,
  rawGuess: string,
  elapsedMs: number,
  streakBefore: number,
  hintUsed: boolean,
  inputMode: EtymologyInputMode
): EtymologyAnswerLog {
  const clean = rawGuess.trim();
  const correct = normWord(clean) === normWord(q.answer);
  const base = inputMode === 'type' && q.format === 'alchemy' ? 250 : 200;
  const clamped = Math.max(0, Math.min(12_000, elapsedMs));
  const speedBonus = correct ? Math.round(((12_000 - clamped) / 12_000) * 50) : 0;
  const streakBonus = correct ? Math.min(streakBefore, 5) * 25 : 0;
  const penalty = hintUsed ? ETYMOLOGY_HINT_PENALTY : 0;
  const points = correct ? Math.max(80, base + speedBonus + streakBonus - penalty) : 0;
  return {
    entryId: q.entryId,
    format: q.format,
    guess: clean,
    correct,
    hintUsed,
    elapsedMs: Math.round(elapsedMs),
    points,
  };
}

export function botEtymologyRun(
  seed: string,
  setup: EtymologySetup,
  level: BotLevel
): { score: number; steps: { at: number; entryId: string; correct: boolean; points: number }[] } {
  const deck = buildEtymologyDeck(seed, setup.category, setup.count);
  const r = rng(`rootline-bot:${seed}:${level}`);
  const acc = level === 'easy' ? 0.52 : level === 'steady' ? 0.72 : 0.88;
  let score = 0;
  let streak = 0;
  let at = 0;
  const steps: { at: number; entryId: string; correct: boolean; points: number }[] = [];

  for (const q of deck) {
    const dt = Math.round(
      (level === 'easy' ? 7000 : level === 'steady' ? 4800 : 3000) * (0.75 + r() * 0.6)
    );
    at += dt;
    const correct = r() < acc;
    const res = evaluateEtymologyAnswer(q, correct ? q.answer : '—', dt, streak, false, setup.inputMode);
    streak = correct ? streak + 1 : 0;
    score += res.points;
    steps.push({ at, entryId: q.entryId, correct, points: res.points });
  }
  return { score, steps };
}
