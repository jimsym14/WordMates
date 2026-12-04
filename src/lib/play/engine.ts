/**
 * Pure game logic for Rack, Trail, Splice and Twenty-One. Runs identically on the
 * client (instant feedback, bot replay) and the server (validation, final scores):
 * every board comes from a seed, and every random choice goes through `rng(seed)`.
 */
import answers5 from '@/data/words/answers-5.json';
import answers6 from '@/data/words/answers-6.json';
import answers4 from '@/data/words/answers-4.json';

import { wordPoints, type BotLevel, type WordGameId } from './modes';
import { makeCrosswordBoard, type CrosswordBoard } from './crossword';

/* ── seeded randomness ────────────────────────────────────────────────── */

export function hashSeed(s: string) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function rng(seed: string) {
  let a = hashSeed(seed);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T,>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)];
function shuffle<T>(r: () => number, list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const newSeed = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/* ── boards ───────────────────────────────────────────────────────────── */

export interface RackBoard { kind: 'rack'; letters: string[]; source: string }
export interface TrailBoard { kind: 'trail'; grid: string[] } // 16 cells, row-major; "qu" is one cell
export interface SplicePiece { id: number; letters: string; dir: 'h' | 'v' | null; x: number; y: number }
export interface SpliceBoard { kind: 'splice'; cols: number; rows: number; pieces: SplicePiece[] }
export interface AsksBoard { kind: 'asks'; length: number }
export type Board = RackBoard | TrailBoard | SpliceBoard | AsksBoard | CrosswordBoard;

const ANS4 = answers4 as string[];
const ANS5 = answers5 as string[];
const ANS6 = answers6 as string[];
export const ASK_POOL = ANS5;

/** Sixteen dice tuned for English: plenty of vowels, one hard die. */
const DICE = [
  'aaeegn', 'abbjoo', 'achops', 'affkps', 'aoottw', 'cimotu', 'deilrx', 'delrvy',
  'distty', 'eeghnw', 'eeinsu', 'ehrtvw', 'eiosst', 'elrtty', 'himnqu', 'hlnnrz',
];

export function makeBoard(game: WordGameId, seed: string): Board {
  const r = rng(`${game}:${seed}`);
  switch (game) {
    case 'rack': {
      const source = pick(r, ANS6);
      return { kind: 'rack', letters: shuffle(r, source.split('')), source };
    }
    case 'trail': {
      const dice = shuffle(r, DICE);
      return { kind: 'trail', grid: dice.map((d) => { const f = d[Math.floor(r() * 6)]; return f === 'q' ? 'qu' : f; }) };
    }
    case 'splice':
      return makeSplice(r);
    case 'asks':
      return { kind: 'asks', length: 5 };
    case 'crossword':
      return makeCrosswordBoard(seed);
  }
}

/** Splice: three hidden words cut into blocks, plus spare vowels, scattered on an 8×9 tray. */
function makeSplice(r: () => number): SpliceBoard {
  const cols = 8;
  const rows = 9;
  const words = [pick(r, ANS6), pick(r, ANS5), pick(r, ANS4)];
  const chunks: { letters: string; dir: 'h' | 'v' | null }[] = [];
  for (const w of words) {
    let i = 0;
    while (i < w.length) {
      const two = i < w.length - 1 && r() < 0.55;
      if (two) {
        chunks.push({ letters: w.slice(i, i + 2), dir: r() < 0.6 ? 'h' : 'v' });
        i += 2;
      } else {
        chunks.push({ letters: w[i], dir: null });
        i += 1;
      }
    }
  }
  for (const v of shuffle(r, ['a', 'e', 'i', 'o', 's', 'r', 't']).slice(0, 3)) chunks.push({ letters: v, dir: null });

  const taken = new Set<string>();
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && !taken.has(`${x},${y}`);
  const pieces: SplicePiece[] = [];
  shuffle(r, chunks).forEach((c, id) => {
    for (let tries = 0; tries < 200; tries++) {
      const x = Math.floor(r() * cols);
      const y = Math.floor(r() * rows);
      const cells = pieceCells({ x, y, dir: c.dir, letters: c.letters });
      // keep a one-cell gap so blocks start apart
      const clear = cells.every(([cx, cy]) => free(cx, cy)) && cells.every(([cx, cy]) =>
        [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => !taken.has(`${cx + dx},${cy + dy}`))
      );
      if (clear || tries === 199) {
        if (!cells.every(([cx, cy]) => free(cx, cy))) continue;
        cells.forEach(([cx, cy]) => taken.add(`${cx},${cy}`));
        pieces.push({ id, letters: c.letters, dir: c.dir, x, y });
        return;
      }
    }
  });
  return { kind: 'splice', cols, rows, pieces };
}

export function pieceCells(p: Pick<SplicePiece, 'x' | 'y' | 'dir' | 'letters'>): [number, number, string][] {
  if (p.letters.length === 1) return [[p.x, p.y, p.letters]];
  return p.dir === 'v'
    ? [[p.x, p.y, p.letters[0]], [p.x, p.y + 1, p.letters[1]]]
    : [[p.x, p.y, p.letters[0]], [p.x + 1, p.y, p.letters[1]]];
}

/** Every across/down run of 3+ letters currently on the Splice tray. */
export function spliceRuns(board: Pick<SpliceBoard, 'cols' | 'rows'>, pieces: SplicePiece[]) {
  const at = new Map<string, string>();
  for (const p of pieces) for (const [x, y, ch] of pieceCells(p)) at.set(`${x},${y}`, ch);
  const runs: { word: string; cells: string[] }[] = [];
  const scan = (outer: number, inner: number, key: (o: number, i: number) => string) => {
    for (let o = 0; o < outer; o++) {
      let word = '';
      let cells: string[] = [];
      for (let i = 0; i <= inner; i++) {
        const k = i < inner ? key(o, i) : '';
        const ch = k ? at.get(k) : undefined;
        if (ch) {
          word += ch;
          cells.push(k);
        } else {
          if (word.length >= 3) runs.push({ word, cells });
          word = '';
          cells = [];
        }
      }
    }
  };
  scan(board.rows, board.cols, (y, x) => `${x},${y}`);
  scan(board.cols, board.rows, (x, y) => `${x},${y}`);
  return runs;
}

/* ── legality ─────────────────────────────────────────────────────────── */

const counts = (s: string) => {
  const m = new Map<string, number>();
  for (const c of s) m.set(c, (m.get(c) ?? 0) + 1);
  return m;
};

export function canSpellFrom(pool: string, word: string) {
  const have = counts(pool);
  for (const [c, n] of counts(word)) if ((have.get(c) ?? 0) < n) return false;
  return true;
}

const NEIGHBOURS = Array.from({ length: 16 }, (_, i) => {
  const x = i % 4;
  const y = Math.floor(i / 4);
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < 4 && ny < 4) out.push(ny * 4 + nx);
    }
  return out;
});
export const trailAdjacent = (a: number, b: number) => NEIGHBOURS[a].includes(b);

/** A path of cells that spells `word` on the Trail grid, or null. */
export function trailPath(grid: string[], word: string): number[] | null {
  const walk = (i: number, rest: string, used: number[]): number[] | null => {
    const face = grid[i];
    if (!rest.startsWith(face)) return null;
    const left = rest.slice(face.length);
    const path = [...used, i];
    if (!left) return path;
    for (const n of NEIGHBOURS[i]) if (!path.includes(n)) {
      const r = walk(n, left, path);
      if (r) return r;
    }
    return null;
  };
  for (let i = 0; i < 16; i++) {
    const r = walk(i, word, []);
    if (r) return r;
  }
  return null;
}

export const minLength = (game: WordGameId) => (game === 'splice' ? 3 : 3);

/** Can this word be made on this board at all? (Dictionary checked separately.) */
export function fitsBoard(board: Board, word: string) {
  if (!/^[a-z]{3,8}$/.test(word)) return false;
  switch (board.kind) {
    case 'rack':
      return word.length <= 6 && canSpellFrom(board.letters.join(''), word);
    case 'trail':
      return trailPath(board.grid, word) !== null;
    case 'splice':
      return canSpellFrom(board.pieces.map((p) => p.letters).join(''), word);
    case 'asks':
    case 'crossword':
      return false;
  }
}

export const scoreOf = (words: string[]) => words.reduce((t, w) => t + wordPoints(w.length), 0);

/* ── solving (end screen + bot) ───────────────────────────────────────── */

export function solve(board: Board, dict: Set<string>): string[] {
  const out: string[] = [];
  if (board.kind === 'rack') {
    const pool = board.letters.join('');
    for (const w of dict) if (w.length <= 6 && canSpellFrom(pool, w)) out.push(w);
  } else if (board.kind === 'trail') {
    const letters = board.grid.join('');
    for (const w of dict) if (canSpellFrom(letters, w) && trailPath(board.grid, w)) out.push(w);
  } else if (board.kind === 'splice') {
    // Words the blocks can actually form: letters must fit and two-letter blocks stay in order.
    const pool = board.pieces.map((p) => p.letters).join('');
    for (const w of dict) if (w.length <= 8 && canSpellFrom(pool, w) && spliceFeasible(board, w)) out.push(w);
  }
  return out.sort((a, b) => b.length - a.length || a.localeCompare(b));
}

/** A word is formable in Splice if it can be tiled by unused blocks laid along its direction. */
function spliceFeasible(board: SpliceBoard, word: string) {
  const tryDir = (dir: 'h' | 'v') => {
    const used = new Set<number>();
    const go = (i: number): boolean => {
      if (i === word.length) return true;
      for (const p of board.pieces) {
        if (used.has(p.id)) continue;
        if (p.letters.length === 1) {
          if (p.letters === word[i]) { used.add(p.id); if (go(i + 1)) return true; used.delete(p.id); }
        } else if (p.dir === dir && word.startsWith(p.letters, i)) {
          used.add(p.id); if (go(i + 2)) return true; used.delete(p.id);
        } else if (p.dir !== dir && p.letters[0] === word[i]) {
          // a crossing block contributes one letter
          used.add(p.id); if (go(i + 1)) return true; used.delete(p.id);
        }
      }
      return false;
    };
    return go(0);
  };
  return tryDir('h') || tryDir('v');
}

/** Everyday words: the answer lists plus their plain plural/-ed/-ing forms, and all 3-letter words. */
let COMMON: Set<string> | null = null;
export function isCommon(w: string) {
  if (!COMMON) {
    COMMON = new Set<string>();
    for (const x of [...ANS4, ...ANS5, ...ANS6]) {
      COMMON.add(x);
      COMMON.add(/(s|x|z|ch|sh)$/.test(x) ? x + 'es' : /[^aeiou]y$/.test(x) ? x.slice(0, -1) + 'ies' : x + 's');
      COMMON.add(x.endsWith('e') ? x + 'd' : x + 'ed');
      COMMON.add((/[^e]e$/.test(x) ? x.slice(0, -1) : x) + 'ing');
      COMMON.add(x + 'er');
    }
  }
  return w.length === 3 || COMMON.has(w);
}

export interface BotPlay { word: string; at: number } // ms after start

/** Roughly how many words a bot finds per game, by level (a quick human lands near "steady"). */
const BOT_TARGET: Record<BotLevel, Record<'rack' | 'trail' | 'splice', number>> = {
  easy: { rack: 5, trail: 8, splice: 3 },
  steady: { rack: 9, trail: 15, splice: 6 },
  sharp: { rack: 14, trail: 24, splice: 10 },
};

/** The bot's run on a board: which words it finds and when. Deterministic per seed. */
export function botPlays(game: WordGameId, seed: string, level: BotLevel, all: string[], seconds: number): BotPlay[] {
  if (game === 'asks' || game === 'crossword') return [];
  const r = rng(`bot:${game}:${seed}:${level}`);
  const pool = all.filter(isCommon);
  // Shorter words are found first and more often; sharp bots reach for longer ones.
  const lean = level === 'sharp' ? 1.2 : level === 'steady' ? 0.95 : 0.7;
  const weighted = pool
    .map((w) => ({ w, k: r() * Math.pow(lean, Math.max(0, w.length - 3)) }))
    .sort((a, b) => b.k - a.k);
  const want = Math.min(pool.length, Math.round(BOT_TARGET[level][game] * (0.8 + r() * 0.4)));
  const picked = weighted.slice(0, want).map((x) => x.w);
  const total = seconds * 1000;
  return picked
    .map((word) => ({ word, at: Math.floor(2500 + r() * (total - 5000)) }))
    .sort((a, b) => a.at - b.at);
}

/* ── Twenty-One ───────────────────────────────────────────────────────── */

export type Ask =
  | { kind: 'has'; letter: string }
  | { kind: 'at'; index: number; letter: string }
  | { kind: 'before'; word: string }
  | { kind: 'guess'; word: string };

export interface AskAnswer { ask: Ask; yes: boolean; by?: string }

export function answerAsk(secret: string, ask: Ask): boolean {
  switch (ask.kind) {
    case 'has':
      return secret.includes(ask.letter);
    case 'at':
      return secret[ask.index] === ask.letter;
    case 'before':
      return secret.localeCompare(ask.word) < 0;
    case 'guess':
      return secret === ask.word;
  }
}

export function parseAsk(raw: unknown): Ask | null {
  if (!raw || typeof raw !== 'object') return null;
  const a = raw as Record<string, unknown>;
  const letter = typeof a.letter === 'string' && /^[a-z]$/.test(a.letter) ? a.letter : null;
  const word = typeof a.word === 'string' && /^[a-z]{1,8}$/.test(a.word) ? a.word : null;
  if (a.kind === 'has' && letter) return { kind: 'has', letter };
  if (a.kind === 'at' && letter && Number.isInteger(a.index) && (a.index as number) >= 0 && (a.index as number) < 5) return { kind: 'at', index: a.index as number, letter };
  if (a.kind === 'before' && word) return { kind: 'before', word };
  if (a.kind === 'guess' && word && word.length === 5) return { kind: 'guess', word };
  return null;
}

export function askText(ask: Ask) {
  switch (ask.kind) {
    case 'has':
      return `Has the letter ${ask.letter.toUpperCase()}?`;
    case 'at':
      return `Letter ${ask.index + 1} is ${ask.letter.toUpperCase()}?`;
    case 'before':
      return `Comes before ${ask.word.toUpperCase()}?`;
    case 'guess':
      return `Is it ${ask.word.toUpperCase()}?`;
  }
}

/** Words still possible after a set of answers. */
export function remaining(pool: readonly string[], log: AskAnswer[]) {
  return pool.filter((w) => log.every((l) => answerAsk(w, l.ask) === l.yes));
}

/** The bot's questions: halve the field each time; the easy bot wastes a few. */
export function botAsks(secret: string, level: BotLevel, seed: string): AskAnswer[] {
  const r = rng(`asks-bot:${seed}:${level}`);
  const log: AskAnswer[] = [];
  const letters = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const noise = level === 'easy' ? 0.45 : level === 'steady' ? 0.18 : 0;
  while (log.length < 21) {
    const left = remaining(ASK_POOL, log);
    let ask: Ask;
    if (left.length <= (level === 'sharp' ? 2 : 1) || log.length === 20) {
      ask = { kind: 'guess', word: left.length ? pick(r, left) : pick(r, ASK_POOL) };
    } else if (r() < noise) {
      ask = { kind: 'has', letter: pick(r, letters) };
    } else {
      // best split among a sample of candidate questions
      const cands: Ask[] = [];
      for (const l of letters) cands.push({ kind: 'has', letter: l });
      for (let i = 0; i < 5; i++) for (const l of 'aeioustrlnc') cands.push({ kind: 'at', index: i, letter: l });
      const sorted = [...left].sort();
      cands.push({ kind: 'before', word: sorted[Math.floor(sorted.length / 2)] });
      ask = cands.reduce((best, c) => {
        const yes = left.filter((w) => answerAsk(w, c)).length;
        const bal = Math.abs(yes - left.length / 2);
        const b = left.filter((w) => answerAsk(w, best)).length;
        return bal < Math.abs(b - left.length / 2) ? c : best;
      }, cands[0]);
    }
    const yes = answerAsk(secret, ask);
    log.push({ ask, yes });
    if (ask.kind === 'guess' && yes) break;
  }
  return log;
}

export const asksSolved = (log: AskAnswer[]) => log.some((l) => l.ask.kind === 'guess' && l.yes);
/** Score for Twenty-One: questions left over when solved, 0 otherwise. */
export const asksScore = (log: AskAnswer[]) => (asksSolved(log) ? 22 - log.length : 0);
