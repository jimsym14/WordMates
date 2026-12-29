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
export type SpeedDifficulty = 'extreme' | 'hard' | 'normal' | 'easy';

export const SPEED_DIFFICULTIES: readonly { id: SpeedDifficulty; label: string; delta: number }[] = [
  { id: 'extreme', label: 'Extreme', delta: -2 },
  { id: 'hard', label: 'Hard', delta: -1 },
  { id: 'normal', label: 'Normal', delta: 0 },
  { id: 'easy', label: 'Easy', delta: 1 },
];

export interface SpeedSetup {
  /** Minutes on the clock before bonuses (may be fractional, e.g. 4.5 for mixed). */
  min: number;
  letters: SpeedLetters;
  /** Difficulty tier that produced `min` for `letters`. Optional for older saved games. */
  difficulty?: SpeedDifficulty;
  /** When true, solving a word adds NO bonus seconds (strict countdown clock). */
  noBonus?: boolean;
}

export const SPEED_TRIES = 6;
export const SPEED_SKIP_PENALTY_MS = 10_000;
export const SPEED_RULES = [
  'Same words for both of you, in the same order.',
  'Each solve adds 5 to 16 seconds to your clock (unless Strict clock is on). Fewer tries, more time.',
  'Stuck? Skip a word anytime (free on fixed letters, −10s in Mixed 3–6).',
  'Most words solved wins. A tie goes to fewer guesses.',
];

export const isSpeedLetters = (v: unknown): v is SpeedLetters => v === 3 || v === 4 || v === 5 || v === 6 || v === 'mix';
export const isSpeedDifficulty = (v: unknown): v is SpeedDifficulty =>
  v === 'extreme' || v === 'hard' || v === 'normal' || v === 'easy';

/** Base clock (Normal difficulty): 1 minute per letter, or 4:30 for the 3–6 letter mix. */
export const speedBaseMinutes = (letters: SpeedLetters): number => (letters === 'mix' ? 4.5 : letters);

/** Starting clock in minutes for a word length and difficulty. */
export const speedMinutes = (letters: SpeedLetters, difficulty: SpeedDifficulty): number => {
  const delta = SPEED_DIFFICULTIES.find((d) => d.id === difficulty)?.delta ?? 0;
  return speedBaseMinutes(letters) + delta;
};

/** Format a minute value (including halves like 4.5) as M:SS. */
export const formatSpeedClock = (min: number): string => {
  const totalSec = Math.max(0, Math.round(min * 60));
  return `${Math.floor(totalSec / 60)}:${String(totalSec % 60).padStart(2, '0')}`;
};

export const speedDifficultyLabel = (difficulty: SpeedDifficulty): string =>
  SPEED_DIFFICULTIES.find((d) => d.id === difficulty)?.label ?? 'Normal';

/** Infer the difficulty tier for a setup (handles both new and pre-scaling setups). */
export const speedDifficultyFor = (setup: Pick<SpeedSetup, 'min' | 'letters' | 'difficulty'>): SpeedDifficulty | null => {
  if (isSpeedDifficulty(setup.difficulty)) return setup.difficulty;
  const match = SPEED_DIFFICULTIES.find((d) => Math.abs(speedMinutes(setup.letters, d.id) - setup.min) < 1e-6);
  return match?.id ?? null;
};

export const cleanSpeedSetup = (v: unknown): SpeedSetup => {
  const o = (v ?? {}) as Partial<SpeedSetup>;
  const letters: SpeedLetters = isSpeedLetters(o.letters) ? o.letters : 5;
  const noBonus = Boolean(o.noBonus);
  if (isSpeedDifficulty(o.difficulty)) {
    return { min: speedMinutes(letters, o.difficulty), letters, difficulty: o.difficulty, noBonus };
  }
  const byMin = typeof o.min === 'number' ? SPEED_DIFFICULTIES.find((d) => Math.abs(speedMinutes(letters, d.id) - o.min!) < 1e-6) : undefined;
  const difficulty: SpeedDifficulty = byMin?.id ?? 'normal';
  return { min: speedMinutes(letters, difficulty), letters, difficulty, noBonus };
};

/** Seconds added for solving in `tries`: 16 for one, down to 5. */
export const speedBonusMs = (tries: number) => Math.max(5, 16 - (tries - 1) * 2) * 1000;

/**
 * When a player's clock runs out, given their start and their log so far.
 * Log entry values: 1..6 = solved in N tries, 0 = missed, -1 = skipped.
 */
export const speedDeadline = (
  startedAt: number,
  min: number,
  log: number[],
  opts?: { noBonus?: boolean; letters?: SpeedLetters }
) =>
  startedAt +
  Math.round(min * 60_000) +
  log.reduce((s, t) => {
    if (t > 0) return s + (opts?.noBonus ? 0 : speedBonusMs(t));
    if (t === -1) return s - (opts?.letters === 'mix' ? SPEED_SKIP_PENALTY_MS : 0);
    return s;
  }, 0);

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
