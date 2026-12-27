'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CornerDownLeft, Delete, RotateCcw, Shuffle } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import type { RackBoard as RackBoardT } from '@/lib/play/engine';
import { wordPoints } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

import { FoundList, useVerdict, VerdictChip, type BoardProps } from './board-kit';

/**
 * Rack: instant leading-edge tap (or type) letters from the six on the rack, Enter to score.
 * Built to feel effortless and snappy:
 *   - `onPointerDown` + synchronous `pickedRef` so rapid multi-taps fire at 0ms with zero drops
 *   - Tap a used tile on the rack to toggle it right back, or tap a letter in the word row
 *   - Animated spring layout Shuffle
 *   - Clear green (+pts) for valid NEW words vs distinct amber ("Found") for already-found words
 *   - Zero lockout on submit: valid words clear immediately for the next word; rejected words
 *     auto-clear the moment you tap any new letter
 */
export function RackBoard({ board, found, team, dict, disabled, onWord }: BoardProps<RackBoardT>) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const { chip, show } = useVerdict();
  const reduced = useReducedMotion();

  const [order, setOrder] = useState(() => board.letters.map((_, i) => i));
  const [picked, setPicked] = useState<number[]>([]);
  const pickedRef = useRef<number[]>([]);
  const staleRejectRef = useRef(false);
  const [shake, setShake] = useState(0);
  const [burst, setBurst] = useState<{ id: number; word: string } | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  const foundSet = useMemo(() => new Set(found), [found]);
  const teamSet = useMemo(() => new Set(team), [team]);

  const word = picked.map((i) => board.letters[i]).join('');
  const known = word.length >= 3 && Boolean(dict?.has(word));
  const alreadyFound = known && (foundSet.has(word) || teamSet.has(word));
  const isNew = known && !alreadyFound;

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  const setPickedSync = useCallback((next: number[]) => {
    pickedRef.current = next;
    setPicked(next);
  }, []);

  const unpickAt = useCallback(
    (pos: number) => {
      if (disabled) return;
      const cur = pickedRef.current;
      if (pos < 0 || pos >= cur.length) return;
      staleRejectRef.current = false;
      playCue({ kind: 'erase' });
      triggerHaptic('light');
      setPickedSync(cur.filter((_, k) => k !== pos));
    },
    [disabled, playCue, triggerHaptic, setPickedSync]
  );

  const tapRackTile = useCallback(
    (i: number) => {
      if (disabled) return;
      // If the previous word was just rejected, immediately start fresh with this tap!
      if (staleRejectRef.current) {
        staleRejectRef.current = false;
        playCue({ kind: 'type', index: 0 });
        triggerHaptic('light');
        setPickedSync([i]);
        return;
      }
      const cur = pickedRef.current;
      const existing = cur.indexOf(i);
      if (existing >= 0) {
        // Toggle back onto the rack immediately
        playCue({ kind: 'erase' });
        triggerHaptic('light');
        setPickedSync(cur.filter((_, k) => k !== existing));
        return;
      }
      playCue({ kind: 'type', index: cur.length });
      triggerHaptic('light');
      setPickedSync([...cur, i]);
    },
    [disabled, playCue, triggerHaptic, setPickedSync]
  );

  const clear = useCallback(() => {
    staleRejectRef.current = false;
    if (!pickedRef.current.length) return;
    playCue({ kind: 'erase' });
    triggerHaptic('light');
    setPickedSync([]);
  }, [playCue, triggerHaptic, setPickedSync]);

  const back = useCallback(() => {
    if (staleRejectRef.current) {
      staleRejectRef.current = false;
      setPickedSync([]);
      playCue({ kind: 'erase' });
      return;
    }
    const cur = pickedRef.current;
    if (!cur.length) return;
    playCue({ kind: 'erase' });
    triggerHaptic('light');
    setPickedSync(cur.slice(0, -1));
  }, [playCue, triggerHaptic, setPickedSync]);

  const shuffle = useCallback(() => {
    if (disabled) return;
    playSound('click_pallo');
    triggerHaptic('light');
    setOrder((prev) => {
      const next = [...prev];
      // Fisher-Yates ensuring it actually moves at least two tiles
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      if (next.every((v, idx) => v === prev[idx]) && next.length > 1) {
        [next[0], next[1]] = [next[1], next[0]];
      }
      return next;
    });
  }, [disabled, playSound, triggerHaptic]);

  const submit = useCallback(async () => {
    const cur = pickedRef.current;
    if (disabled || !cur.length) return;
    const w = cur.map((i) => board.letters[i]).join('');
    if (w.length < 3) {
      show(w, 'short');
      staleRejectRef.current = true;
      setShake((s) => s + 1);
      return;
    }
    // Optimistically clear immediately when we already know it's a valid new word so 0ms lockout!
    const willAccept = Boolean(dict?.has(w)) && !foundSet.has(w) && !teamSet.has(w);
    if (willAccept) {
      staleRejectRef.current = false;
      setPickedSync([]);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
      setBurst({ id: Date.now(), word: w });
      burstTimerRef.current = window.setTimeout(() => setBurst(null), 520);
    }
    const v = await onWord(w);
    show(w, v);
    if (v === 'ok') {
      if (!willAccept) {
        staleRejectRef.current = false;
        setPickedSync([]);
      }
    } else {
      staleRejectRef.current = true;
      setShake((s) => s + 1);
    }
  }, [disabled, board.letters, dict, foundSet, teamSet, onWord, show, setPickedSync]);

  // Physical keyboard support (zero stale closures via pickedRef)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        void submit();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        back();
      } else if (e.key === 'Escape') {
        clear();
      } else if (e.key === ' ') {
        e.preventDefault();
        shuffle();
      } else if (/^[a-z]$/i.test(e.key)) {
        const ch = e.key.toLowerCase();
        const active = staleRejectRef.current ? [] : pickedRef.current;
        const i = order.find((j) => board.letters[j] === ch && !active.includes(j));
        if (i !== undefined) tapRackTile(i);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, submit, back, clear, shuffle, order, board.letters, tapRackTile]);

  /** Leading-edge pointer trigger that still respects keyboard activation via Enter/Space. */
  const instantTap = (fn: () => void) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button > 0) return;
      e.preventDefault();
      fn();
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    },
  });

  return (
    <div className="flex flex-col items-center gap-3">
      <VerdictChip chip={chip} />

      {/* Word slots (never locked out while the previous scored burst animates!) */}
      <div className="relative">
        {burst && !picked.length && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-1.5">
            {burst.word.split('').map((ch, i) => (
              <span
                key={`${burst.id}-${i}`}
                className="tile w-[clamp(2.6rem,12vw,3.4rem)] animate-[tile-flip_400ms_ease-out_both] rounded-xl text-[clamp(1.4rem,6vw,1.9rem)]"
                style={{ animationDelay: `${i * 35}ms` } as CSSProperties}
                data-filled="true"
                data-state="correct"
              >
                {ch}
              </span>
            ))}
          </div>
        )}

        <div
          key={shake}
          className={cn(
            'flex gap-1.5 rounded-2xl p-1 transition-colors duration-150',
            shake > 0 && 'animate-[shake_320ms_ease-in-out]',
            isNew && 'bg-kelly/15 ring-2 ring-kelly',
            alreadyFound && 'bg-sun/20 ring-2 ring-sun'
          )}
          role="group"
          aria-label={word ? `Current word ${word}. Tap a letter to remove it.` : 'No letters picked'}
        >
          {Array.from({ length: 6 }, (_, i) => {
            const ch = word[i];
            const filled = Boolean(ch);
            return (
              <button
                key={i}
                type="button"
                disabled={!filled || disabled}
                {...(filled ? instantTap(() => unpickAt(i)) : {})}
                aria-label={ch ? `Remove ${ch.toUpperCase()}` : `Empty slot ${i + 1}`}
                className={cn(
                  'tile w-[clamp(2.6rem,12vw,3.4rem)] touch-manipulation select-none rounded-xl text-[clamp(1.4rem,6vw,1.9rem)] transition-[transform,background-color,border-color] duration-100 disabled:cursor-default',
                  filled && 'cursor-pointer animate-[tile-boing_220ms_ease-out] active:scale-90',
                  filled && isNew && '!border-ink !bg-kelly !text-on-kelly',
                  filled && alreadyFound && '!border-ink !bg-sun !text-on-sun'
                )}
                data-filled={filled ? 'true' : undefined}
              >
                {ch ?? ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status hint pill */}
      <div className="flex h-5 items-center justify-center text-xs font-extrabold">
        {isNew ? (
          <span className="animate-press-in rounded-full border border-ink bg-kelly px-2.5 py-0.5 text-on-kelly">
            New word · +{wordPoints(word.length)} pts
          </span>
        ) : alreadyFound ? (
          <span className="animate-press-in rounded-full border border-ink bg-sun px-2.5 py-0.5 text-on-sun">
            Already found
          </span>
        ) : (
          <span className="font-semibold text-ink-soft">Tap letters fast — tap again to undo</span>
        )}
      </div>

      {/* Animated spring rack */}
      <div
        className="board-paper flex gap-1.5 rounded-2xl border-2 border-ink bg-paper-sunk p-2.5 shadow-print-sm sm:gap-2"
        role="group"
        aria-label="Letters"
      >
        {order.map((i) => {
          const used = picked.includes(i);
          const ch = board.letters[i];
          return (
            <motion.button
              key={i}
              layout={!reduced}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 560, damping: 32 }}
              whileTap={reduced || disabled ? undefined : { scale: 0.88, y: 2 }}
              type="button"
              disabled={disabled}
              {...instantTap(() => tapRackTile(i))}
              aria-label={used ? `Return ${ch.toUpperCase()} to rack` : ch.toUpperCase()}
              aria-pressed={used}
              className={cn(
                'tile w-[clamp(2.7rem,12.5vw,3.6rem)] touch-manipulation select-none rounded-xl text-[clamp(1.5rem,6.5vw,2rem)] transition-[opacity,background-color,border-color,transform] duration-100',
                used ? 'scale-90 border-dashed opacity-35' : 'shadow-[0_3px_0_var(--shadow-ink)] hover:-translate-y-0.5'
              )}
              data-filled="true"
            >
              {ch}
            </motion.button>
          );
        })}
      </div>

      {/* Responsive leading-edge action controls */}
      <div className="mt-1 grid w-full max-w-sm grid-cols-[1fr_1fr_1fr_1.6fr] gap-2">
        <button
          type="button"
          disabled={disabled}
          {...instantTap(shuffle)}
          className="btn-bubble h-12 bg-card text-ink"
          aria-label="Shuffle letters (space)"
        >
          <Shuffle className="h-5 w-5" />
        </button>
        <button
          type="button"
          disabled={disabled || !picked.length}
          {...instantTap(back)}
          className="btn-bubble h-12 bg-card text-ink"
          aria-label="Remove last letter"
        >
          <Delete className="h-5 w-5" />
        </button>
        <button
          type="button"
          disabled={disabled || !picked.length}
          {...instantTap(clear)}
          className="btn-bubble h-12 bg-card text-ink"
          aria-label="Clear word"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={disabled || !word}
          {...instantTap(() => void submit())}
          className={cn(
            'btn-bubble h-12 px-3 text-base font-black',
            isNew ? 'bg-kelly text-on-kelly' : alreadyFound ? 'bg-sun text-on-sun' : 'bg-pink text-on-pink'
          )}
        >
          <CornerDownLeft className="h-4 w-4" />
          {isNew ? `+${wordPoints(word.length)}` : 'Enter'}
        </button>
      </div>

      <FoundList words={found} team={team} className="mt-1 max-w-md" />
    </div>
  );
}
