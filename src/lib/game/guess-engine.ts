/**
 * Guess engine: the single source of truth for the row being typed.
 *
 * Every input source (on-screen keys, a hardware keyboard, the phone's native
 * keyboard via a hidden <input>) dispatches the same pure operations into this
 * reducer, so they can never drift apart. Operations are applied sequentially in
 * one reducer call (`batch`), so fast typing or IME bursts never read stale state.
 */

export type GuessOp =
  | { type: 'type'; letter: string }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'cursor'; index: number | null }
  /** Arrow keys: step the selected square left/right, or jump to the first/last. */
  | { type: 'move'; to: 'left' | 'right' | 'first' | 'last' }
  | { type: 'toggle-lock'; index: number }
  | { type: 'native'; value: string }
  | { type: 'batch'; ops: GuessOp[] }
  | { type: 'reset'; length: number; hint?: { index: number; letter: string } | null };

export interface GuessState {
  letters: string[];
  locked: boolean[];
  /** Index of a letter given as a round bonus: pre-filled, but the player may keep or change it. */
  hintIndex: number | null;
  hintLetter: string | null;
  /** Explicitly selected square, or null for "next free square". */
  cursor: number | null;
}

export function createGuessState(length: number, hint?: { index: number; letter: string } | null): GuessState {
  const letters = Array.from({ length }, () => '');
  const locked = Array.from({ length }, () => false);
  let hintIndex: number | null = null;
  let hintLetter: string | null = null;
  if (hint && hint.index >= 0 && hint.index < length && /^[a-z]$/i.test(hint.letter)) {
    hintLetter = hint.letter.toLowerCase();
    letters[hint.index] = hintLetter;
    hintIndex = hint.index;
  }
  return { letters, locked, hintIndex, hintLetter, cursor: null };
}

const isLetter = (value: string) => /^[a-z]$/.test(value);

function nextFree(state: GuessState, from = 0): number {
  for (let i = from; i < state.letters.length; i += 1) {
    if (!state.locked[i] && !state.letters[i]) return i;
  }
  return -1;
}

function nextUnlocked(state: GuessState, from: number, dir: 1 | -1): number {
  for (let i = from; i >= 0 && i < state.letters.length; i += dir) {
    if (!state.locked[i]) return i;
  }
  return -1;
}

function typeLetter(state: GuessState, raw: string): GuessState {
  const letter = raw.toLowerCase();
  if (!isLetter(letter)) return state;
  let target: number;
  if (state.cursor !== null) {
    target = nextUnlocked(state, state.cursor, 1);
  } else {
    target = nextFree(state);
  }
  if (target < 0) return state;
  const letters = state.letters.slice();
  letters[target] = letter;
  let cursor: number | null = null;
  if (state.cursor !== null) {
    // Keep walking right through the row while the player is in "edit" mode.
    const after = nextUnlocked(state, target + 1, 1);
    cursor = after >= 0 ? after : null;
  }
  return { ...state, letters, cursor };
}

function backspace(state: GuessState): GuessState {
  const letters = state.letters.slice();
  if (state.cursor !== null) {
    const at = state.cursor;
    if (!state.locked[at] && letters[at]) {
      letters[at] = '';
      return { ...state, letters };
    }
    const prev = nextUnlocked(state, at - 1, -1);
    if (prev < 0) return state;
    letters[prev] = '';
    return { ...state, letters, cursor: prev };
  }
  for (let i = letters.length - 1; i >= 0; i -= 1) {
    if (letters[i] && !state.locked[i]) {
      letters[i] = '';
      return { ...state, letters };
    }
  }
  return state;
}

/** Letters the player typed (unlocked, filled), in order. Mirrors the hidden input. */
export function typedString(state: GuessState): string {
  let out = '';
  for (let i = 0; i < state.letters.length; i += 1) {
    if (!state.locked[i] && state.letters[i]) out += state.letters[i];
  }
  return out;
}

/**
 * Reconcile the native input's new value against what it mirrored before.
 * Appends → type, deletions → backspace, anything else (autocorrect, paste,
 * IME replacement) → retype the whole typed string.
 */
function applyNative(state: GuessState, raw: string): GuessState {
  const next = raw.toLowerCase().replace(/[^a-z]/g, '');
  const prev = typedString(state);
  if (next === prev) return state;
  if (next.startsWith(prev)) {
    let s: GuessState = { ...state, cursor: null };
    for (const ch of next.slice(prev.length)) s = typeLetter(s, ch);
    return s;
  }
  if (prev.startsWith(next)) {
    let s: GuessState = { ...state, cursor: null };
    for (let i = 0; i < prev.length - next.length; i += 1) s = backspace(s);
    return s;
  }
  let s: GuessState = {
    ...state,
    cursor: null,
    letters: state.letters.map((l, i) => (state.locked[i] ? l : '')),
  };
  for (const ch of next) s = typeLetter(s, ch);
  return s;
}

export function guessReducer(state: GuessState, op: GuessOp): GuessState {
  switch (op.type) {
    case 'type':
      return typeLetter(state, op.letter);
    case 'backspace':
      return backspace(state);
    case 'clear':
      return {
        ...state,
        cursor: null,
        letters: state.letters.map((l, i) => (state.locked[i] ? l : '')),
      };
    case 'cursor': {
      if (op.index === null) return state.cursor === null ? state : { ...state, cursor: null };
      if (op.index < 0 || op.index >= state.letters.length || state.locked[op.index]) return state;
      return { ...state, cursor: state.cursor === op.index ? null : op.index };
    }
    case 'move': {
      const len = state.letters.length;
      if (op.to === 'first' || op.to === 'last') {
        const i = op.to === 'first' ? nextUnlocked(state, 0, 1) : nextUnlocked(state, len - 1, -1);
        return i < 0 ? state : { ...state, cursor: i };
      }
      const free = nextFree(state);
      const pos = state.cursor ?? (free >= 0 ? free : len);
      const dir = op.to === 'left' ? -1 : 1;
      const i = nextUnlocked(state, pos + dir, dir);
      if (i < 0) return state;
      return { ...state, cursor: i };
    }
    case 'toggle-lock': {
      const i = op.index;
      if (i < 0 || i >= state.letters.length || !state.letters[i]) return state;
      const locked = state.locked.slice();
      locked[i] = !locked[i];
      return { ...state, locked, cursor: state.cursor === i ? null : state.cursor };
    }
    case 'native':
      return applyNative(state, op.value);
    case 'batch':
      return op.ops.reduce(guessReducer, state);
    case 'reset':
      return createGuessState(op.length, op.hint);
    default:
      return state;
  }
}

export function guessWord(state: GuessState): string {
  return state.letters.join('');
}

export function isGuessComplete(state: GuessState): boolean {
  return state.letters.every(Boolean);
}
