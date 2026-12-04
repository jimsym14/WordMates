/**
 * Speed, played against a friend. Shared by client and server.
 *
 * Both players get the same run of words from the game's seed, so the race is fair.
 * Each word ends as a solve (1–6 tries, which adds time to your clock) or a miss (0).
 * The server keeps that log per player and checks every entry against the clock.
 */
import { getAnswers } from '@/lib/words/answers';

import { rng } from './engine';

export type SpeedLetters = 3 | 4 | 5 | 6 | 'mix';
export interface SpeedSetup {
  /** Minutes on the clock before bonuses. */
  min: number;
  letters: SpeedLetters;
}

export const SPEED_TRIES = 6;
export const SPEED_MINUTES = [1, 2, 3, 4] as const;
export const SPEED_RULES = [
  'Same words for both of you, in the same order.',
  'Each solve adds 5 to 16 seconds to your clock. Fewer tries, more time.',
  'Most words solved wins. A tie goes to fewer guesses.',
];

export const isSpeedLetters = (v: unknown): v is SpeedLetters => v === 3 || v === 4 || v === 5 || v === 6 || v === 'mix';
export const cleanSpeedSetup = (v: unknown): SpeedSetup => {
  const o = (v ?? {}) as Partial<SpeedSetup>;
  return {
    min: SPEED_MINUTES.includes(o.min as (typeof SPEED_MINUTES)[number]) ? (o.min as number) : 3,
    letters: isSpeedLetters(o.letters) ? o.letters : 5,
  };
};

/** Seconds added for solving in `tries`: 16 for one, down to 5. */
export const speedBonusMs = (tries: number) => Math.max(5, 16 - (tries - 1) * 2) * 1000;

/** When a player's clock runs out, given their start and their log so far. */
export const speedDeadline = (startedAt: number, min: number, log: number[]) =>
  startedAt + min * 60_000 + log.reduce((s, t) => s + (t > 0 ? speedBonusMs(t) : 0), 0);

export const speedSolved = (log: number[]) => log.filter((t) => t > 0).length;
/** Guesses spent on the words you solved: the tie-break. */
export const speedTries = (log: number[]) => log.reduce((s, t) => s + (t > 0 ? t : 0), 0);

const cache = new Map<string, string[]>();

/** The first `n` words of this game's run. Deterministic, no repeats while the pool lasts. */
export function speedWords(seed: string, letters: SpeedLetters, n: number): string[] {
  const key = `${seed}:${letters}`;
  const list = cache.get(key) ?? [];
  if (list.length >= n) return list.slice(0, n);
  const used = new Set(list);
  for (let i = list.length; i < n; i++) {
    const r = rng(`speed:${seed}:${i}`);
    const len = letters === 'mix' ? 3 + Math.floor(r() * 4) : letters;
    const pool = getAnswers(len);
    let w = pool[Math.floor(r() * pool.length)];
    for (let k = 0; k < 40 && used.has(w); k++) w = pool[Math.floor(r() * pool.length)];
    used.add(w);
    list.push(w);
  }
  cache.set(key, list);
  return list.slice(0, n);
}

export const speedWord = (seed: string, letters: SpeedLetters, index: number) => speedWords(seed, letters, index + 1)[index];
