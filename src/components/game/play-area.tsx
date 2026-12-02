'use client';

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Keyboard as KeyboardIcon } from 'lucide-react';

import { GameGrid, REVEAL_FLIP_MS, REVEAL_STAGGER_MS, revealDuration, type PeerRow } from '@/components/game/game-grid';
import { HintStrip, Keyboard } from '@/components/keyboard';
import { useSound, type FxMode, type TileMark } from '@/components/sound-provider';
import { useVisualViewport } from '@/hooks/use-visual-viewport';
import {
  createGuessState,
  guessReducer,
  guessWord,
  isGuessComplete,
  typedString,
  type GuessOp,
} from '@/lib/game/guess-engine';
import { prefetchLexicon } from '@/lib/words/lexicon';
import { getKeyboardHints, type GuessResult, type GuessScore } from '@/lib/wordle';
import { cn } from '@/lib/utils';

export type SubmitResult = { ok: true } | { ok: false; message: string };

export interface PlayAreaProps {
  wordLength: number;
  maxAttempts: number;
  guesses: Pick<GuessResult, 'word' | 'evaluations'>[];
  /** True when this player may type right now. */
  canType: boolean;
  /** Changes whenever a new round starts (resets reveal baseline). */
  roundKey: string | number;
  hint?: { index: number; letter: string } | null;
  peer?: PeerRow | null;
  winRow?: number | null;
  onSubmit: (word: string) => Promise<SubmitResult>;
  /** Fires on every local edit (letters, ' ' for blanks) so teammates see it live. */
  onTypingChange?: (guess: string) => void;
  /** Turn / status copy shown in the strip above the keyboard. */
  status?: ReactNode;
  /** Instrument + palette for tile notes and effects. */
  fxMode?: FxMode;
  /** Speed Edition streak: lifts the pitch and brightness of every note. */
  intensity?: number;
  className?: string;
}

function PlayAreaComponent({
  wordLength,
  maxAttempts,
  guesses,
  canType,
  roundKey,
  hint,
  peer,
  winRow = null,
  onSubmit,
  onTypingChange,
  status,
  fxMode = 'solo',
  intensity = 0,
  className,
}: PlayAreaProps) {
  const { playCue, triggerHaptic } = useSound();
  const fxRef = useRef({ fxMode, intensity });
  fxRef.current = { fxMode, intensity };
  const { keyboardOpen } = useVisualViewport();
  const [state, dispatchRaw] = useReducer(guessReducer, undefined, () => createGuessState(wordLength, hint));
  const [shakeKey, setShakeKey] = useState(0);
  const [slip, setSlip] = useState<{ id: number; text: string } | null>(null);
  const [nativeFocused, setNativeFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => prefetchLexicon(wordLength), [wordLength]);

  // ── Refs so the global key listener is registered once and never stale ──
  const stateRef = useRef(state);
  stateRef.current = state;
  const canTypeRef = useRef(canType);
  canTypeRef.current = canType;
  const onSubmitRef = useRef(onSubmit);
  onSubmitRef.current = onSubmit;
  const submittingRef = useRef(false);

  const dispatch = useCallback((op: GuessOp) => {
    if (!canTypeRef.current) return;
    dispatchRaw(op);
  }, []);

  // ── New row / new round / new hint → fresh engine ──
  const hintKey = hint ? `${hint.index}${hint.letter}` : '';
  useEffect(() => {
    dispatchRaw({ type: 'reset', length: wordLength, hint });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guesses.length, roundKey, hintKey, wordLength]);

  // ── Reveal bookkeeping: rows that appear after mount flip in; keyboard colours
  //    update only once the flip has landed (no spoilers). ──
  const [revealFrom, setRevealFrom] = useState(guesses.length);
  const [revealedCount, setRevealedCount] = useState(guesses.length);
  const [flash, setFlash] = useState<Record<string, number> | null>(null);
  const roundRef = useRef(roundKey);
  const guessesRef = useRef(guesses);
  guessesRef.current = guesses;

  useEffect(() => {
    if (roundRef.current !== roundKey) {
      roundRef.current = roundKey;
      setRevealFrom(guesses.length);
      setRevealedCount(guesses.length);
      setFlash(null);
      return;
    }
    if (guesses.length < revealedCount) {
      setRevealedCount(guesses.length);
      setRevealFrom((v) => Math.min(v, guesses.length));
      return;
    }
    if (guesses.length === revealedCount) return;
    const count = guesses.length;
    const latest = guessesRef.current[count - 1];
    if (latest) {
      // Notes are scheduled on the audio clock to land on each tile's flip.
      playCue({
        kind: 'reveal',
        marks: latest.evaluations as TileMark[],
        mode: fxRef.current.fxMode,
        intensity: fxRef.current.intensity,
        staggerMs: REVEAL_STAGGER_MS,
        flipMs: REVEAL_FLIP_MS,
      });
    }
    const t = window.setTimeout(() => {
      setRevealedCount(count);
      if (latest) {
        const next: Record<string, number> = {};
        latest.word.split('').forEach((ch, i) => {
          if (latest.evaluations[i] !== 'absent' && next[ch] === undefined) next[ch] = i * 40;
        });
        setFlash(next);
      }
    }, revealDuration(wordLength) - 80);
    return () => window.clearTimeout(t);
  }, [guesses.length, revealedCount, roundKey, wordLength, playCue]);

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 700);
    return () => window.clearTimeout(t);
  }, [flash]);

  const hints = useMemo<Record<string, GuessScore>>(
    () => getKeyboardHints(guesses.slice(0, revealedCount) as GuessResult[]),
    [guesses, revealedCount]
  );

  // ── Submit ──
  const reject = useCallback(
    (text: string) => {
      setShakeKey((k) => k + 1);
      setSlip({ id: Date.now(), text });
      playCue({ kind: 'invalid' });
    },
    [playCue]
  );

  const submit = useCallback(async () => {
    if (!canTypeRef.current || submittingRef.current) return;
    const current = stateRef.current;
    if (!isGuessComplete(current)) {
      reject('Fill every square first');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await onSubmitRef.current(guessWord(current));
      if (!result.ok) reject(result.message);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [reject]);

  useEffect(() => {
    if (!slip) return;
    const t = window.setTimeout(() => setSlip(null), 1700);
    return () => window.clearTimeout(t);
  }, [slip]);

  // ── Input sources ──
  const onLetter = useCallback(
    (letter: string) => {
      if (!canTypeRef.current) return;
      triggerHaptic('light');
      playCue({ kind: 'type', index: stateRef.current.letters.filter(Boolean).length });
      dispatch({ type: 'type', letter });
    },
    [dispatch, playCue, triggerHaptic]
  );
  const onBackspace = useCallback(() => {
    if (!canTypeRef.current) return;
    triggerHaptic('light');
    playCue({ kind: 'erase' });
    dispatch({ type: 'backspace' });
  }, [dispatch, playCue, triggerHaptic]);
  const onEnter = useCallback(() => {
    void submit();
  }, [submit]);

  // Hardware keyboard (desktop). Ignored while any editable element has focus —
  // including our hidden input, which reports through onChange instead — so a
  // keystroke can never be applied twice.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat && e.key !== 'Backspace') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (!canTypeRef.current) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        void submit();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        playCue({ kind: 'erase' });
        dispatchRaw({ type: 'backspace' });
      } else if (e.key === 'Escape') {
        dispatchRaw({ type: 'cursor', index: null });
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Home' || e.key === 'End') {
        // ←/→ step between squares; ↑/Home jump to the first, ↓/End to the last.
        e.preventDefault();
        const to = e.key === 'ArrowLeft' ? 'left' : e.key === 'ArrowRight' ? 'right' : e.key === 'ArrowUp' || e.key === 'Home' ? 'first' : 'last';
        playCue({ kind: 'cursor' });
        dispatchRaw({ type: 'move', to });
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        playCue({ kind: 'type', index: stateRef.current.cursor ?? stateRef.current.letters.filter(Boolean).length });
        dispatchRaw({ type: 'type', letter: e.key });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playCue, submit]);

  const focusNative = useCallback(() => {
    if (!canTypeRef.current) return;
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!canType) inputRef.current?.blur();
  }, [canType]);

  // ── Live typing broadcast (co-op / PvP presence) ──
  const typingPayload = canType ? state.letters.map((l) => l || ' ').join('') : '';
  const onTypingRef = useRef(onTypingChange);
  onTypingRef.current = onTypingChange;
  useEffect(() => {
    onTypingRef.current?.(typingPayload.trimEnd());
  }, [typingPayload]);

  const handleTileTap = useCallback(
    (index: number) => {
      dispatch({ type: 'cursor', index });
      if (window.matchMedia('(pointer: coarse)').matches) focusNative();
    },
    [dispatch, focusNative]
  );
  const handleTileLongPress = useCallback(
    (index: number) => {
      triggerHaptic('medium');
      dispatch({ type: 'toggle-lock', index });
    },
    [dispatch, triggerHaptic]
  );

  const latest = guesses.length ? guesses[Math.min(guesses.length, revealedCount) - 1] : undefined;
  const showCompact = nativeFocused && keyboardOpen;
  const nativeValue = typedString(state);

  return (
    <div className={cn('relative flex min-h-0 flex-1 flex-col', className)}>
      {/* Hidden native input: a controlled mirror of the engine. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="pointer-events-none fixed bottom-0 left-0 h-px w-px overflow-hidden opacity-0"
        aria-hidden
      >
        <input
          ref={inputRef}
          value={nativeValue}
          onChange={(e) => dispatch({ type: 'native', value: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void submit();
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              dispatch({ type: 'move', to: e.key === 'ArrowLeft' ? 'left' : 'right' });
            }
          }}
          onFocus={() => setNativeFocused(true)}
          onBlur={() => setNativeFocused(false)}
          type="text"
          inputMode="text"
          enterKeyHint="go"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          name="wm-guess"
          tabIndex={-1}
          className="text-base"
        />
      </form>

      <div className="relative flex min-h-0 flex-1 flex-col px-3 pt-2">
        {slip && (
          <div
            key={slip.id}
            role="status"
            aria-live="assertive"
            className="pointer-events-none absolute left-1/2 top-1 z-20 -translate-x-1/2 animate-stamp-in"
          >
            <span className="relative inline-block">
              <span className="stamp bg-paper-raised text-tomato shadow-print-sm" style={{ transform: 'rotate(-4deg)' }}>
                {slip.text}
              </span>
              <svg className="pointer-events-none absolute -bottom-3 left-0 h-4 w-full overflow-visible" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden>
                <path
                  d="M2 6 Q 12 1, 22 6 T 42 6 T 62 6 T 82 6 T 98 5"
                  fill="none"
                  stroke="hsl(var(--tomato))"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1"
                  vectorEffect="non-scaling-stroke"
                  style={{ animation: 'fx-scribble 1500ms cubic-bezier(.5,0,.3,1) 120ms both' }}
                />
              </svg>
            </span>
          </div>
        )}
        <GameGrid
          wordLength={wordLength}
          maxAttempts={maxAttempts}
          guesses={guesses}
          active={canType ? state : null}
          peer={!canType ? peer : null}
          revealFrom={revealFrom}
          winRow={winRow}
          shakeKey={shakeKey}
          onTileTap={handleTileTap}
          onTileLongPress={handleTileLongPress}
        />
      </div>

      {/* Status strip: latest word always visible + turn status */}
      <div className="flex items-center gap-3 px-4 pb-2 pt-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {latest ? (
            <>
              <span className="kicker shrink-0 text-sm">Last word</span>
              <span className="flex gap-[3px]" aria-label={`Last word ${latest.word}`}>
                {latest.word.split('').map((ch, i) => (
                  <span
                    key={i}
                    className={cn(
                      'grid h-6 w-6 place-items-center rounded-[3px] font-display text-[0.8rem] font-extrabold uppercase',
                      latest.evaluations[i] === 'correct' && 'bg-kelly text-on-kelly',
                      latest.evaluations[i] === 'present' && 'bg-sun text-on-sun',
                      latest.evaluations[i] === 'absent' && 'bg-ink/15 text-ink/60'
                    )}
                  >
                    {ch}
                  </span>
                ))}
              </span>
            </>
          ) : (
            <span className="text-sm text-ink-soft">No guesses yet</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 text-sm font-semibold">{status}</div>
        {canType && !showCompact && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              focusNative();
            }}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md border-[1.5px] border-ink/40 text-ink/70 [@media(pointer:fine)]:hidden"
            aria-label="Type with your phone keyboard"
          >
            <KeyboardIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="pb-safe">
        {showCompact ? (
          <HintStrip hints={hints} />
        ) : (
          <Keyboard
            hints={hints}
            flash={flash}
            onLetter={onLetter}
            onBackspace={onBackspace}
            onEnter={onEnter}
            disabled={!canType || submitting}
            enterReady={isGuessComplete(state)}
          />
        )}
      </div>
    </div>
  );
}

export const PlayArea = memo(PlayAreaComponent);
