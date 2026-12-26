/**
 * Deterministic infinite crossword generator & scoring.
 *
 * Every seed produces a tight, interlocking 7×7 (or trimmed 6×6–7×7) crossword
 * made exclusively of everyday 3–6 letter words from the curated answer lists.
 * Runs identically on client and server with zero external dependencies.
 */
import answers3 from '@/data/words/answers-3.json';
import answers4 from '@/data/words/answers-4.json';
import answers5 from '@/data/words/answers-5.json';
import answers6 from '@/data/words/answers-6.json';

import type { BotLevel } from './modes';

export type CrosswordDir = 'across' | 'down';

export interface CrosswordEntry {
  /** Stable id like "1-across" or "2-down". */
  id: string;
  /** Standard crossword clue number (1, 2, 3…). */
  num: number;
  dir: CrosswordDir;
  row: number;
  col: number;
  word: string;
}

export interface CrosswordBoard {
  kind: 'crossword';
  rows: number;
  cols: number;
  /** Null = black ink block; lowercase a–z = solution letter. */
  cells: (string | null)[][];
  entries: CrosswordEntry[];
  /** Clue number placed in top-left of cell "r,c" (for Dictionary mode). */
  cellNumbers: Record<string, number>;
  /** Codeword (cipher) mode: maps each distinct letter in the grid to 1..N. */
  cipherMap: Record<string, number>;
  /** Codeword (cipher) mode: 3 starter letters pre-decoded so you have real footholds. */
  starterLetters: string[];
}

const GRID_MAX = 7;

// Seeded PRNG (same Mulberry32 / Murmur3 hash as engine.ts to keep this module standalone).
function hashSeed(s: string) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function makeRng(seed: string) {
  let a = hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface WordIndex {
  anchors: string[];
  /** byLetterPos["e:2"] = words having 'e' at index 2. */
  byLetterPos: Map<string, string[]>;
}

let INDEX: WordIndex | null = null;

function getIndex(): WordIndex {
  if (INDEX) return INDEX;
  const clean = (list: unknown) =>
    (list as string[]).filter((w) => typeof w === 'string' && /^[a-z]{3,6}$/.test(w));
  const w3 = clean(answers3);
  const w4 = clean(answers4);
  const w5 = clean(answers5);
  const w6 = clean(answers6);
  // Prefer crisp 4- and 5-letter anchors, with 6-letter words mixed in.
  const anchors = [...w5, ...w6, ...w4];
  const all = [...w4, ...w5, ...w6, ...w3];
  const byLetterPos = new Map<string, string[]>();
  for (const w of all) {
    for (let i = 0; i < w.length; i++) {
      const key = `${w[i]}:${i}`;
      let arr = byLetterPos.get(key);
      if (!arr) {
        arr = [];
        byLetterPos.set(key, arr);
      }
      arr.push(w);
    }
  }
  INDEX = { anchors, byLetterPos };
  return INDEX;
}

interface Placed {
  word: string;
  row: number;
  col: number;
  dir: CrosswordDir;
}

function attemptLayout(r: () => number, idx: WordIndex): { grid: (string | null)[][]; placed: Placed[]; crosses: number } {
  const grid: (string | null)[][] = Array.from({ length: GRID_MAX }, () => Array<string | null>(GRID_MAX).fill(null));
  // Track which directions already occupy each cell so same-direction words never merge.
  const dirMask: number[][] = Array.from({ length: GRID_MAX }, () => Array<number>(GRID_MAX).fill(0)); // 1=across, 2=down
  const used = new Set<string>();
  const placed: Placed[] = [];
  let totalCrosses = 0;

  const bit = (d: CrosswordDir) => (d === 'across' ? 1 : 2);
  const inBounds = (row: number, col: number) => row >= 0 && row < GRID_MAX && col >= 0 && col < GRID_MAX;

  const canPlace = (word: string, row: number, col: number, dir: CrosswordDir, requireCross: boolean): number => {
    const dr = dir === 'down' ? 1 : 0;
    const dc = dir === 'across' ? 1 : 0;
    const pr = dir === 'across' ? 1 : 0;
    const pc = dir === 'down' ? 1 : 0;
    const endR = row + dr * (word.length - 1);
    const endC = col + dc * (word.length - 1);
    if (!inBounds(row, col) || !inBounds(endR, endC)) return -1;

    // Cells immediately before start and after end must be empty or out of bounds.
    const befR = row - dr;
    const befC = col - dc;
    if (inBounds(befR, befC) && grid[befR][befC] !== null) return -1;
    const aftR = row + dr * word.length;
    const aftC = col + dc * word.length;
    if (inBounds(aftR, aftC) && grid[aftR][aftC] !== null) return -1;

    let crosses = 0;
    const dBit = bit(dir);
    for (let i = 0; i < word.length; i++) {
      const cr = row + dr * i;
      const cc = col + dc * i;
      const existing = grid[cr][cc];
      if (existing !== null) {
        if (existing !== word[i]) return -1;
        if ((dirMask[cr][cc] & dBit) !== 0) return -1;
        crosses++;
      } else {
        // Perpendicular neighbors must be empty so we never form accidental 2-letter adjacencies.
        if (inBounds(cr - pr, cc - pc) && grid[cr - pr][cc - pc] !== null) return -1;
        if (inBounds(cr + pr, cc + pc) && grid[cr + pr][cc + pc] !== null) return -1;
      }
    }
    if (requireCross && crosses === 0) return -1;
    return crosses;
  };

  const commit = (word: string, row: number, col: number, dir: CrosswordDir, crosses: number) => {
    const dr = dir === 'down' ? 1 : 0;
    const dc = dir === 'across' ? 1 : 0;
    const dBit = bit(dir);
    for (let i = 0; i < word.length; i++) {
      const cr = row + dr * i;
      const cc = col + dc * i;
      grid[cr][cc] = word[i];
      dirMask[cr][cc] |= dBit;
    }
    used.add(word);
    placed.push({ word, row, col, dir });
    totalCrosses += crosses;
  };

  // 1. Place an anchor word horizontally near the center row.
  const anchor = idx.anchors[Math.floor(r() * idx.anchors.length)];
  const startRow = 2 + Math.floor(r() * 3); // row 2, 3, or 4
  const startCol = Math.max(0, Math.floor((GRID_MAX - anchor.length) / 2));
  commit(anchor, startRow, startCol, 'across', 0);

  // 2. Iteratively grow crossing words up to 8 words.
  const targetWords = 7 + (r() < 0.45 ? 1 : 0);
  for (let step = 0; step < 32 && placed.length < targetWords; step++) {
    // Collect all occupied cells and shuffle them.
    const occupied: { row: number; col: number; ch: string; mask: number }[] = [];
    for (let rr = 0; rr < GRID_MAX; rr++) {
      for (let cc = 0; cc < GRID_MAX; cc++) {
        if (grid[rr][cc] !== null) occupied.push({ row: rr, col: cc, ch: grid[rr][cc]!, mask: dirMask[rr][cc] });
      }
    }
    // Prefer alternating balance of across and down words.
    const acrossCount = placed.filter((p) => p.dir === 'across').length;
    const downCount = placed.length - acrossCount;
    const preferDir: CrosswordDir = downCount <= acrossCount ? 'down' : 'across';

    let best: { word: string; row: number; col: number; dir: CrosswordDir; crosses: number; score: number } | null = null;

    // Sample up to 14 anchor cells to keep generation sub-millisecond.
    for (let tries = 0; tries < 14; tries++) {
      const cell = occupied[Math.floor(r() * occupied.length)];
      // Try crossing perpendicular to what's already in this cell.
      const dirs: CrosswordDir[] =
        cell.mask === 1 ? ['down'] : cell.mask === 2 ? ['across'] : [preferDir, preferDir === 'across' ? 'down' : 'across'];

      for (const dir of dirs) {
        // Try several character offsets k in the candidate word.
        const maxPos = dir === 'across' ? cell.col : cell.row;
        for (let pos = 0; pos <= Math.min(5, maxPos); pos++) {
          const list = idx.byLetterPos.get(`${cell.ch}:${pos}`);
          if (!list || list.length === 0) continue;
          // Sample 12 candidate words from the bucket.
          for (let s = 0; s < 12; s++) {
            const w = list[Math.floor(r() * list.length)];
            if (used.has(w)) continue;
            const row = dir === 'down' ? cell.row - pos : cell.row;
            const col = dir === 'across' ? cell.col - pos : cell.col;
            const crosses = canPlace(w, row, col, dir, true);
            if (crosses > 0) {
              // Favor double-crosses, 4–5 letter words, and balanced orientation.
              const lenScore = w.length === 5 ? 3 : w.length === 4 ? 2.5 : w.length === 6 ? 2 : 1;
              const dirBonus = dir === preferDir ? 1.5 : 0;
              const score = crosses * 6 + lenScore + dirBonus + r() * 0.5;
              if (!best || score > best.score) {
                best = { word: w, row, col, dir, crosses, score };
              }
            }
          }
        }
      }
    }

    if (!best) break;
    commit(best.word, best.row, best.col, best.dir, best.crosses);
  }

  return { grid, placed, crosses: totalCrosses };
}

export function makeCrosswordBoard(seed: string): CrosswordBoard {
  const r = makeRng(`crossword:${seed}`);
  const idx = getIndex();

  // Run 4 candidate layouts and pick the richest interlocking one.
  let best = attemptLayout(r, idx);
  for (let i = 0; i < 3; i++) {
    const cand = attemptLayout(r, idx);
    const bestScore = best.placed.length * 10 + best.crosses * 8;
    const candScore = cand.placed.length * 10 + cand.crosses * 8;
    if (candScore > bestScore) best = cand;
  }

  // Trim empty border rows/columns so the grid sits tightly and looks handsome.
  let minR = GRID_MAX;
  let maxR = 0;
  let minC = GRID_MAX;
  let maxC = 0;
  for (let rr = 0; rr < GRID_MAX; rr++) {
    for (let cc = 0; cc < GRID_MAX; cc++) {
      if (best.grid[rr][cc] !== null) {
        if (rr < minR) minR = rr;
        if (rr > maxR) maxR = rr;
        if (cc < minC) minC = cc;
        if (cc > maxC) maxC = cc;
      }
    }
  }
  const rows = Math.max(1, maxR - minR + 1);
  const cols = Math.max(1, maxC - minC + 1);
  const cells: (string | null)[][] = Array.from({ length: rows }, (_, rr) =>
    Array.from({ length: cols }, (_, cc) => best.grid[minR + rr][minC + cc])
  );

  const shifted = best.placed.map((p) => ({
    ...p,
    row: p.row - minR,
    col: p.col - minC,
  }));

  // Assign classic top-to-bottom, left-to-right crossword clue numbers.
  const starts = new Map<string, Placed[]>();
  for (const p of shifted) {
    const key = `${p.row},${p.col}`;
    const arr = starts.get(key) ?? [];
    arr.push(p);
    starts.set(key, arr);
  }

  const cellNumbers: Record<string, number> = {};
  const entries: CrosswordEntry[] = [];
  let num = 0;
  for (let rr = 0; rr < rows; rr++) {
    for (let cc = 0; cc < cols; cc++) {
      const key = `${rr},${cc}`;
      const list = starts.get(key);
      if (!list) continue;
      num++;
      cellNumbers[key] = num;
      // Across before down at shared starts.
      list.sort((a, b) => (a.dir === 'across' ? -1 : b.dir === 'across' ? 1 : 0));
      for (const p of list) {
        entries.push({
          id: `${num}-${p.dir}`,
          num,
          dir: p.dir,
          row: p.row,
          col: p.col,
          word: p.word,
        });
      }
    }
  }

  // Build Codeword (cipher) mapping: shuffle distinct letters to numbers 1..K.
  const freq = new Map<string, number>();
  for (let rr = 0; rr < rows; rr++) {
    for (let cc = 0; cc < cols; cc++) {
      const ch = cells[rr][cc];
      if (ch) freq.set(ch, (freq.get(ch) ?? 0) + 1);
    }
  }
  const distinct = [...freq.keys()].sort();
  const shuffled = [...distinct];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const cipherMap: Record<string, number> = {};
  shuffled.forEach((ch, i) => {
    cipherMap[ch] = i + 1;
  });

  // Pick 3 starter letters (1 frequent vowel + 2 frequent consonants) for cipher mode
  // so every codeword puzzle opens with satisfying anchor letters.
  const vowels = distinct.filter((c) => 'aeiou'.includes(c)).sort((a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0));
  const cons = distinct.filter((c) => !'aeiou'.includes(c)).sort((a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0));
  const starterLetters: string[] = [];
  if (vowels[0]) starterLetters.push(vowels[0]);
  for (const c of cons) {
    if (starterLetters.length >= 3) break;
    starterLetters.push(c);
  }
  for (const c of vowels.slice(1)) {
    if (starterLetters.length >= 3) break;
    starterLetters.push(c);
  }

  return { kind: 'crossword', rows, cols, cells, entries, cellNumbers, cipherMap, starterLetters };
}

/** Cells covered by one crossword entry, in order. */
export function entryCells(entry: CrosswordEntry): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < entry.word.length; i++) {
    out.push([entry.dir === 'down' ? entry.row + i : entry.row, entry.dir === 'across' ? entry.col + i : entry.col]);
  }
  return out;
}

export interface CrosswordScoreBreakdown {
  wordPoints: number;
  speedBonus: number;
  clearBonus: number;
  revealPenalty: number;
  total: number;
  elapsedSec: number;
  solvedCount: number;
  totalWords: number;
  parSeconds: number;
}

/**
 * Time-weighted, fully transparent crossword score breakdown used by both client and server:
 *   - Words: +150 per letter of each solved word (e.g. 5-letter word = 750)
 *   - Speed bonus: scales smoothly with BOTH solved count and pace (~25–35% of total!)
 *       maxSpeedPool = solvedCount * 400
 *       parSeconds   = max(90, totalWords * 45)
 *       speedBonus   = round(maxSpeedPool * max(0, 1 - elapsedSec / parSeconds))
 *   - Clear bonus: +600 clean sweep (0 reveals), +250 if cleared with reveals
 *   - Reveals: -200 per revealed letter/number
 */
export function crosswordScoreBreakdown(
  board: CrosswordBoard,
  solvedEntryIds: string[],
  reveals: number,
  elapsedSec = 0
): CrosswordScoreBreakdown {
  const byId = new Map(board.entries.map((e) => [e.id, e]));
  const unique = [...new Set(solvedEntryIds)].filter((id) => byId.has(id));
  let wordPoints = 0;
  for (const id of unique) {
    wordPoints += byId.get(id)!.word.length * 150;
  }
  const solvedCount = unique.length;
  const totalWords = board.entries.length;
  const safeElapsed = Math.max(0, Math.round(elapsedSec));
  const parSeconds = Math.max(90, totalWords * 45);
  const maxSpeedPool = solvedCount * 400;
  const speedBonus = Math.round(maxSpeedPool * Math.max(0, 1 - safeElapsed / parSeconds));
  const allSolved = totalWords > 0 && solvedCount >= totalWords;
  const clearBonus = allSolved ? (reveals === 0 ? 600 : 250) : 0;
  const revealPenalty = Math.max(0, reveals) * 200;
  const total = Math.max(0, wordPoints + speedBonus + clearBonus - revealPenalty);
  return {
    wordPoints,
    speedBonus,
    clearBonus,
    revealPenalty,
    total,
    elapsedSec: safeElapsed,
    solvedCount,
    totalWords,
    parSeconds,
  };
}

/** Total score for a crossword run (delegates to `crosswordScoreBreakdown` so math always matches). */
export function crosswordScore(
  board: CrosswordBoard,
  solvedEntryIds: string[],
  reveals: number,
  elapsedSec = 0
): number {
  return crosswordScoreBreakdown(board, solvedEntryIds, reveals, elapsedSec).total;
}

export interface CrosswordBotStep {
  entryId: string;
  word: string;
  at: number; // ms after start
}

/** Deterministic bot solve timeline for Crossword vs bot (competitive 1v1 paces). */
export function botCrosswordRun(
  board: CrosswordBoard,
  seed: string,
  level: BotLevel
): { steps: CrosswordBotStep[]; reveals: number; score: number; elapsedSec: number } {
  const r = makeRng(`cw-bot:${seed}:${level}`);
  const order = [...board.entries];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const count =
    level === 'easy'
      ? Math.max(3, Math.floor(order.length * 0.7))
      : level === 'steady'
        ? Math.max(4, order.length - (r() < 0.35 ? 1 : 0))
        : order.length;
  const paceMs = level === 'easy' ? 32000 : level === 'steady' ? 21000 : 12000;
  const reveals = level === 'easy' ? 2 : level === 'steady' ? (r() < 0.5 ? 1 : 0) : 0;

  const steps: CrosswordBotStep[] = [];
  let cursor = 4000;
  for (let i = 0; i < count; i++) {
    cursor += Math.floor(paceMs * (0.72 + r() * 0.55));
    steps.push({ entryId: order[i].id, word: order[i].word, at: cursor });
  }
  const elapsedSec = steps.length ? Math.round(steps[steps.length - 1].at / 1000) : 0;
  const score = crosswordScore(
    board,
    steps.map((s) => s.entryId),
    reveals,
    elapsedSec
  );
  return { steps, reveals, score, elapsedSec };
}
