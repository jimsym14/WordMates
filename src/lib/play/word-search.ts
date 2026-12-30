/**
 * Word Search (Sopa de Letras) — pure deterministic generator & selection math.
 * Shared identically by client, standalone route, multiplayer server, and verification tests.
 */
import { rng } from './engine';
import type { BotLevel } from './modes';
import { WORD_SEARCH_THEME_BY_ID, WORD_SEARCH_THEMES } from './word-search-data';

export type WordSearchSize = 'quick' | 'classic' | 'mega';

export interface WordSearchSizeMeta {
  id: WordSearchSize;
  label: string;
  dim: number;
  wordCount: number;
  blurb: string;
}

export const WORD_SEARCH_SIZES: readonly WordSearchSizeMeta[] = [
  { id: 'quick', label: 'Quick 8×8', dim: 8, wordCount: 6, blurb: 'Forward only' },
  { id: 'classic', label: 'Classic 10×10', dim: 10, wordCount: 8, blurb: 'Mixed angles' },
  { id: 'mega', label: 'Mega 12×12', dim: 12, wordCount: 10, blurb: 'All 8 directions' },
] as const;

export const WORD_SEARCH_SIZE_MAP = new Map<WordSearchSize, WordSearchSizeMeta>(
  WORD_SEARCH_SIZES.map((s) => [s.id, s])
);

export const WORD_SEARCH_RULES = [
  'Find every hidden word from the magazine list inside the letter grid.',
  'Drag straight across horizontal, vertical, or diagonal words — or tap the first & last letter.',
  'Words cross naturally just like classic newsstand puzzle books.',
  'Need a nudge? Hint (−40 pts) pings the starting letter of an unfound word.',
];

export const WORD_SEARCH_HINT_PENALTY = 40;

export interface WordSearchSetup {
  size: WordSearchSize;
  themeId?: string | null;
}

export interface WordSearchPlacement {
  word: string;
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
  dr: number;
  dc: number;
  cells: number[];
}

export interface WordSearchPuzzle {
  id: string;
  themeId: string;
  themeTitle: string;
  category: string;
  size: WordSearchSize;
  rows: number;
  cols: number;
  grid: string[];
  words: string[];
  placements: WordSearchPlacement[];
}

export function cleanWordSearchSetup(raw: unknown): WordSearchSetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<WordSearchSetup>) : {};
  const size: WordSearchSize =
    o.size === 'quick' || o.size === 'mega' ? o.size : 'classic';
  const themeId =
    typeof o.themeId === 'string' && WORD_SEARCH_THEME_BY_ID.has(o.themeId)
      ? o.themeId
      : null;
  return { size, themeId };
}

const FORWARD_DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
];

const CLASSIC_DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
  [0, -1],
  [-1, 0],
];

const ALL_DIRS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [-1, 1],
  [0, -1],
  [-1, 0],
  [-1, -1],
  [1, -1],
];

const FILLER_ALPHA =
  'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

function shuffle<T>(items: T[], r: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function tryPlaceAll(
  dim: number,
  chosenWords: string[],
  dirs: readonly [number, number][],
  r: () => number
): { grid: string[]; placements: WordSearchPlacement[] } | null {
  const grid = Array.from({ length: dim * dim }, () => '');
  const placements: WordSearchPlacement[] = [];
  // Longest first for much higher crossing & packing success
  const sorted = [...chosenWords].sort((a, b) => b.length - a.length || a.localeCompare(b));

  for (const word of sorted) {
    const len = word.length;
    let bestScore = -1;
    let bestCandidates: { row: number; col: number; dr: number; dc: number; cells: number[] }[] = [];

    for (const [dr, dc] of dirs) {
      for (let row = 0; row < dim; row++) {
        const endRow = row + dr * (len - 1);
        if (endRow < 0 || endRow >= dim) continue;
        for (let col = 0; col < dim; col++) {
          const endCol = col + dc * (len - 1);
          if (endCol < 0 || endCol >= dim) continue;

          let ok = true;
          let crosses = 0;
          const cells: number[] = [];
          for (let k = 0; k < len; k++) {
            const rr = row + dr * k;
            const cc = col + dc * k;
            const idx = rr * dim + cc;
            const existing = grid[idx];
            if (existing && existing !== word[k]) {
              ok = false;
              break;
            }
            if (existing === word[k]) crosses += 1;
            cells.push(idx);
          }
          if (!ok) continue;

          // Strong preference for intersections so the grid feels like a real magazine puzzle
          const diagBonus = dr !== 0 && dc !== 0 ? 1 : 0;
          const score = crosses * 10 + diagBonus;
          if (score > bestScore) {
            bestScore = score;
            bestCandidates = [{ row, col, dr, dc, cells }];
          } else if (score === bestScore) {
            bestCandidates.push({ row, col, dr, dc, cells });
          }
        }
      }
    }

    if (bestCandidates.length === 0) return null;
    // Allow some variety among top-scoring spots (pick from crossing spots when available, else any valid)
    const pick = bestCandidates[Math.floor(r() * bestCandidates.length)];
    for (let k = 0; k < len; k++) {
      grid[pick.cells[k]] = word[k];
    }
    placements.push({
      word,
      startRow: pick.row,
      startCol: pick.col,
      endRow: pick.row + pick.dr * (len - 1),
      endCol: pick.col + pick.dc * (len - 1),
      dr: pick.dr,
      dc: pick.dc,
      cells: pick.cells,
    });
  }

  return { grid, placements };
}

function spellsTargetAt(
  grid: string[],
  dim: number,
  row: number,
  col: number,
  target: string
): boolean {
  for (const [dr, dc] of ALL_DIRS) {
    for (let back = 0; back < target.length; back++) {
      const sr = row - dr * back;
      const sc = col - dc * back;
      const er = sr + dr * (target.length - 1);
      const ec = sc + dc * (target.length - 1);
      if (sr < 0 || sr >= dim || sc < 0 || sc >= dim || er < 0 || er >= dim || ec < 0 || ec >= dim) {
        continue;
      }
      let match = true;
      for (let k = 0; k < target.length; k++) {
        if (grid[(sr + dr * k) * dim + (sc + dc * k)] !== target[k]) {
          match = false;
          break;
        }
      }
      if (match) return true;
    }
  }
  return false;
}

export function generateWordSearch(
  seed: string,
  size: WordSearchSize = 'classic',
  themeId?: string | null
): WordSearchPuzzle {
  const meta = WORD_SEARCH_SIZE_MAP.get(size) ?? WORD_SEARCH_SIZES[1];
  const baseRng = rng(`ws:${seed}:${size}`);
  const theme =
    (themeId ? WORD_SEARCH_THEME_BY_ID.get(themeId) : null) ??
    WORD_SEARCH_THEMES[Math.floor(baseRng() * WORD_SEARCH_THEMES.length)];

  const eligible = theme.words.filter((w) => w.length >= 4 && w.length <= meta.dim);
  const dirs = size === 'quick' ? FORWARD_DIRS : size === 'classic' ? CLASSIC_DIRS : ALL_DIRS;

  let chosen: string[] = [];
  let packed: { grid: string[]; placements: WordSearchPlacement[] } | null = null;

  for (let attempt = 0; attempt < 24 && !packed; attempt++) {
    const ar = rng(`ws-pack:${seed}:${size}:${attempt}`);
    const pool = shuffle(Array.from(new Set(eligible)), ar);
    chosen = pool.slice(0, Math.min(meta.wordCount, pool.length));
    packed = tryPlaceAll(meta.dim, chosen, dirs, ar);
  }

  if (!packed) {
    // Guaranteed fallback: place first N words horizontally across rows
    const fallbackWords = eligible.slice(0, Math.min(meta.wordCount, eligible.length, meta.dim));
    const grid = Array.from({ length: meta.dim * meta.dim }, () => '');
    const placements: WordSearchPlacement[] = [];
    fallbackWords.forEach((word, row) => {
      const cells: number[] = [];
      for (let col = 0; col < word.length; col++) {
        const idx = row * meta.dim + col;
        grid[idx] = word[col];
        cells.push(idx);
      }
      placements.push({ word, startRow: row, startCol: 0, endRow: row, endCol: word.length - 1, dr: 0, dc: 1, cells });
    });
    packed = { grid, placements };
    chosen = fallbackWords;
  }

  // Fill empty cells without accidentally spelling an extra copy of any target word
  const fillRng = rng(`ws-fill:${seed}:${size}`);
  const { grid, placements } = packed;
  for (let idx = 0; idx < grid.length; idx++) {
    if (grid[idx]) continue;
    const row = Math.floor(idx / meta.dim);
    const col = idx % meta.dim;
    let letter = FILLER_ALPHA[Math.floor(fillRng() * FILLER_ALPHA.length)];
    for (let tries = 0; tries < 10; tries++) {
      grid[idx] = letter;
      const accidental = chosen.some((w) => spellsTargetAt(grid, meta.dim, row, col, w));
      if (!accidental) break;
      letter = FILLER_ALPHA[Math.floor(fillRng() * FILLER_ALPHA.length)];
    }
    grid[idx] = letter;
  }

  return {
    id: `${theme.id}:${size}:${seed}`,
    themeId: theme.id,
    themeTitle: theme.title,
    category: theme.category,
    size,
    rows: meta.dim,
    cols: meta.dim,
    grid,
    words: placements.map((p) => p.word).sort((a, b) => a.localeCompare(b)),
    placements,
  };
}

export function dailyWordSearchPuzzle(isoDate: string): WordSearchPuzzle {
  return generateWordSearch(`daily:${isoDate}`, 'classic');
}

/**
 * Snaps any start -> current drag gesture cleanly onto the nearest horizontal,
 * vertical, or 45-degree diagonal straight ray inside the grid.
 */
export function snapLineCells(
  cols: number,
  rows: number,
  startIdx: number,
  curIdx: number
): number[] {
  if (startIdx < 0 || startIdx >= cols * rows) return [];
  const sr = Math.floor(startIdx / cols);
  const sc = startIdx % cols;
  if (curIdx < 0 || curIdx >= cols * rows || curIdx === startIdx) return [startIdx];

  const cr = Math.floor(curIdx / cols);
  const cc = curIdx % cols;
  const dy = cr - sr;
  const dx = cc - sc;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);

  let dr = 0;
  let dc = 0;
  let steps = 0;

  if (adx === 0) {
    dr = Math.sign(dy);
    steps = ady;
  } else if (ady === 0) {
    dc = Math.sign(dx);
    steps = adx;
  } else {
    const ratio = Math.min(adx, ady) / Math.max(adx, ady);
    if (ratio >= 0.45) {
      // Snap cleanly to 45° diagonal
      dr = Math.sign(dy);
      dc = Math.sign(dx);
      steps = Math.round((adx + ady) / 2);
    } else if (adx > ady) {
      dc = Math.sign(dx);
      steps = adx;
    } else {
      dr = Math.sign(dy);
      steps = ady;
    }
  }

  const cells: number[] = [];
  for (let k = 0; k <= steps; k++) {
    const r = sr + dr * k;
    const c = sc + dc * k;
    if (r < 0 || r >= rows || c < 0 || c >= cols) break;
    cells.push(r * cols + c);
  }
  return cells;
}

/**
 * Checks whether a selected cell ray matches any placement (forward OR reverse).
 */
export function matchWordSearchSelection(
  puzzle: WordSearchPuzzle,
  cells: number[]
): WordSearchPlacement | null {
  if (cells.length < 2) return null;
  const forward = cells.map((i) => puzzle.grid[i] ?? '').join('');
  const reverse = [...forward].reverse().join('');
  const start = cells[0];
  const end = cells[cells.length - 1];

  for (const p of puzzle.placements) {
    const pStart = p.cells[0];
    const pEnd = p.cells[p.cells.length - 1];
    if ((start === pStart && end === pEnd) || (start === pEnd && end === pStart)) {
      return p;
    }
    if (cells.length === p.cells.length && (forward === p.word || reverse === p.word)) {
      return p;
    }
  }
  return null;
}

export function wordSearchScore(
  foundCount: number,
  totalWords: number,
  elapsedMs: number,
  hintsUsed: number
): number {
  const base = foundCount * 150;
  const clearBonus = foundCount >= totalWords && totalWords > 0 ? 300 : 0;
  const secs = Math.max(1, elapsedMs / 1000);
  const parSecs = Math.max(30, totalWords * 11);
  const speedBonus =
    clearBonus > 0 ? Math.max(0, Math.round((parSecs - secs) * 5)) : 0;
  return Math.max(0, base + clearBonus + speedBonus - hintsUsed * WORD_SEARCH_HINT_PENALTY);
}

export interface BotWordSearchStep {
  word: string;
  at: number;
}

export function botWordSearchRun(
  seed: string,
  puzzle: WordSearchPuzzle,
  level: BotLevel
): { steps: BotWordSearchStep[]; finalScore: number; totalMs: number } {
  const r = rng(`ws-bot:${seed}:${level}`);
  const order = shuffle(puzzle.words, r);
  const basePace = level === 'sharp' ? 4200 : level === 'steady' ? 7500 : 12000;
  let clock = 1800;
  const steps: BotWordSearchStep[] = [];
  for (const word of order) {
    clock += Math.round(basePace * (0.65 + r() * 0.7));
    steps.push({ word, at: clock });
  }
  const finalScore = wordSearchScore(order.length, puzzle.words.length, clock, 0);
  return { steps, finalScore, totalMs: clock };
}
