'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CornerDownLeft, Delete, RotateCcw, Shuffle } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import type { RackBoard as RackBoardT } from '@/lib/play/engine';
import { cn } from '@/lib/utils';

import { useVerdict, VerdictChip, type BoardProps } from './board-kit';

/**
 * Rack: tap or type letters from the six on the rack, Enter to score.
 * - Never spoils whether a word is valid beforehand (only flags words already written)
 * - Does not clutter the rack area with a completed-words list
 * - Smooth, predictable write/delete: Backspace always removes 1 letter, hold Delete to rapid-erase,
 *   and shakes never remount tiles
 */
export function RackBoard({ board, found, team, dict, disabled, onWord }: BoardProps<RackBoardT>) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const { chip, show } = useVerdict();
  const reduced = useReducedMotion();

  const [order, setOrder] = useState(() => board.letters.map((_, i) => i));
  const [picked, setPicked] = useState<number[]>([]);
  const pickedRef = useRef<number[]>([]);
  const fullRejectRef = useRef(false);
  const [shaking, setShaking] = useState(false);
  const shakeTimerRef = useRef<number | null>(null);
  const [popSlot, setPopSlot] = useState<number | null>(null);
  const popTimerRef = useRef<number | null>(null);
  const [burst, setBurst] = useState<{ id: number; word: string } | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const holdTimeoutRef = useRef<number | null>(null);
  const holdIntervalRef = useRef<number | null>(null);

  const foundSet = useMemo(() => new Set(found), [found]);
  const teamSet = useMemo(() => new Set(team), [team]);

  const word = picked.map((i) => board.letters[i]).join('');
  // Only highlight words the user (or teammate) has ALREADY written — never pre-spoiler valid new words!
  const alreadyWritten = word.length >= 3 && (foundSet.has(word) || teamSet.has(word));

  const stopHoldDelete = useCallback(() => {
    if (holdTimeoutRef.current) {
      window.clearTimeout(holdTimeoutRef.current);
      holdTimeoutRef.current = null;
    }
    if (holdIntervalRef.current) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
      stopHoldDelete();
    };
  }, [stopHoldDelete]);

  const triggerShake = useCallback(() => {
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    setShaking(false);
    window.requestAnimationFrame(() => {
      setShaking(true);
      shakeTimerRef.current = window.setTimeout(() => setShaking(false), 320);
    });
  }, []);

  const setPickedSync = useCallback((next: number[], addedSlot: number | null = null) => {
    pickedRef.current = next;
    setPicked(next);
    if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    setPopSlot(addedSlot);
    if (addedSlot !== null) {
      popTimerRef.current = window.setTimeout(() => setPopSlot(null), 180);
    }
  }, []);

  const unpickAt = useCallback(
    (pos: number) => {
      if (disabled) return;
      const cur = pickedRef.current;
      if (pos < 0 || pos >= cur.length) return;
      fullRejectRef.current = false;
      playCue({ kind: 'erase' });
      triggerHaptic('light');
      setPickedSync(cur.filter((_, k) => k !== pos));
    },
    [disabled, playCue, triggerHaptic, setPickedSync]
  );

  const tapRackTile = useCallback(
    (i: number) => {
      if (disabled) return;
      // Only auto-start fresh if the player had filled all 6 tiles and just got rejected.
      if (fullRejectRef.current && pickedRef.current.length >= board.letters.length) {
        fullRejectRef.current = false;
        playCue({ kind: 'type', index: 0 });
        triggerHaptic('light');
        setPickedSync([i], 0);
        return;
      }
      fullRejectRef.current = false;
      const cur = pickedRef.current;
      const existing = cur.indexOf(i);
      if (existing >= 0) {
        playCue({ kind: 'erase' });
        triggerHaptic('light');
        setPickedSync(cur.filter((_, k) => k !== existing));
        return;
      }
      const next = [...cur, i];
      playCue({ kind: 'type', index: cur.length });
      triggerHaptic('light');
      setPickedSync(next, next.length - 1);
    },
    [disabled, board.letters.length, playCue, triggerHaptic, setPickedSync]
  );

  const clear = useCallback(() => {
    fullRejectRef.current = false;
    if (!pickedRef.current.length) return;
    playCue({ kind: 'erase' });
    triggerHaptic('light');
    setPickedSync([]);
  }, [playCue, triggerHaptic, setPickedSync]);

  const back = useCallback(() => {
    fullRejectRef.current = false;
    const cur = pickedRef.current;
    if (!cur.length) return;
    playCue({ kind: 'erase' });
    triggerHaptic('light');
    setPickedSync(cur.slice(0, -1));
  }, [playCue, triggerHaptic, setPickedSync]);

  const startHoldDelete = useCallback(() => {
    if (disabled) return;
    back();
    stopHoldDelete();
    holdTimeoutRef.current = window.setTimeout(() => {
      holdIntervalRef.current = window.setInterval(() => {
        if (!pickedRef.current.length) {
          stopHoldDelete();
          return;
        }
        back();
      }, 75);
    }, 280);
  }, [disabled, back, stopHoldDelete]);

  const shuffle = useCallback(() => {
    if (disabled) return;
    playSound('click_pallo');
    triggerHaptic('light');
    setOrder((prev) => {
      const next = [...prev];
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
      triggerShake();
      return;
    }
    if (foundSet.has(w) || teamSet.has(w)) {
      show(w, foundSet.has(w) ? 'repeat' : 'teammate');
      fullRejectRef.current = cur.length >= board.letters.length;
      triggerShake();
      return;
    }
    // Check dict ONLY after submission so valid words still clear in 0ms without spoiling beforehand.
    const willAccept = Boolean(dict?.has(w));
    if (willAccept) {
      fullRejectRef.current = false;
      setPickedSync([]);
      if (burstTimerRef.current) window.clearTimeout(burstTimerRef.current);
      setBurst({ id: Date.now(), word: w });
      burstTimerRef.current = window.setTimeout(() => setBurst(null), 500);
    }
    const v = await onWord(w);
    show(w, v);
    if (v === 'ok') {
      if (!willAccept) {
        fullRejectRef.current = false;
        setPickedSync([]);
      }
    } else {
      fullRejectRef.current = cur.length >= board.letters.length;
      triggerShake();
    }
  }, [disabled, board.letters, dict, foundSet, teamSet, onWord, show, setPickedSync, triggerShake]);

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
        const active =
          fullRejectRef.current && pickedRef.current.length >= board.letters.length
            ? []
            : pickedRef.current;
        const i = order.find((j) => board.letters[j] === ch && !active.includes(j));
        if (i !== undefined) {
          tapRackTile(i);
        } else {
          playSound('click_pallo');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, submit, back, clear, shuffle, order, board.letters, tapRackTile, playSound]);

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
    <div className="flex flex-col items-center gap-3.5">
      <VerdictChip chip={chip} />

      {/* Word slots: clean neutral while building, orange ONLY if already written */}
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
          className={cn(
            'flex gap-1.5 rounded-2xl p-1 transition-colors duration-150',
            shaking && 'row-shake',
            alreadyWritten && 'bg-sun/20 ring-2 ring-sun'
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
                  filled && 'cursor-pointer active:scale-90',
                  popSlot === i && 'animate-[tile-boing_180ms_ease-out]'
                )}
                data-filled={filled ? 'true' : undefined}
                data-state={filled && alreadyWritten ? 'present' : undefined}
              >
                {ch ?? ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status hint pill — never spoils valid new words beforehand */}
      <div className="flex h-5 items-center justify-center text-xs font-extrabold">
        {alreadyWritten ? (
          <span className="animate-press-in rounded-full border border-ink bg-sun px-2.5 py-0.5 text-on-sun">
            Already written
          </span>
        ) : (
          <span className="font-semibold text-ink-soft">
            {found.length > 0 ? `${found.length} ${found.length === 1 ? 'word' : 'words'} scored` : 'Spell 3–6 letter words'}
          </span>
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

      {/* Responsive leading-edge action controls (hold Delete to rapid-erase) */}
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
          onPointerDown={(e) => {
            if (e.button > 0) return;
            e.preventDefault();
            startHoldDelete();
          }}
          onPointerUp={stopHoldDelete}
          onPointerLeave={stopHoldDelete}
          onPointerCancel={stopHoldDelete}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              back();
            }
          }}
          className="btn-bubble h-12 bg-card text-ink"
          aria-label="Delete last letter (hold to erase)"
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
            alreadyWritten ? 'bg-sun text-on-sun' : 'bg-pink text-on-pink'
          )}
        >
          <CornerDownLeft className="h-4 w-4" />
          Enter
        </button>
      </div>
    </div>
  );
}
