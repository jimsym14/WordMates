'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

import { useSound } from '@/components/sound-provider';
import { wordPoints } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

export type WordVerdict = 'ok' | 'not_word' | 'repeat' | 'teammate' | 'time' | 'short';

export interface BoardProps<B> {
  board: B;
  found: string[];
  /** Words a co-op partner already found (they don't score twice). */
  team: string[];
  dict: Set<string> | null;
  disabled: boolean;
  onWord: (word: string) => Promise<WordVerdict>;
}

const MESSAGES: Record<Exclude<WordVerdict, 'ok'>, string> = {
  not_word: 'Not a word',
  repeat: 'Already found',
  teammate: 'Your partner has it',
  time: 'Time’s up',
  short: 'Three letters at least',
};

type Chip = { id: number; text: string; good: boolean; tone: 'good' | 'repeat' | 'bad'; combo?: number };

/**
 * Clean, unclipped stamp banner for submitted words, plus staggered audio cues.
 * Displays the latest verdict cleanly with an inline Combo pill instead of overlapping stacked stamps.
 */
export function useVerdict() {
  const { playCue, triggerHaptic } = useSound();
  const [chips, setChips] = useState<Chip[]>([]);
  const nextSoundAt = useRef(0);
  const burst = useRef<{ n: number; at: number }>({ n: 0, at: 0 });
  const timers = useRef(new Set<number>());
  const seq = useRef(0);

  const later = useCallback((fn: () => void, ms: number) => {
    const t = window.setTimeout(() => {
      timers.current.delete(t);
      fn();
    }, ms);
    timers.current.add(t);
  }, []);

  const push = useCallback(
    (chip: Omit<Chip, 'id'>, life = 1500) => {
      const id = ++seq.current;
      setChips([{ ...chip, id }]);
      later(() => setChips((c) => c.filter((x) => x.id !== id)), life);
    },
    [later]
  );

  const show = useCallback(
    (word: string, v: WordVerdict) => {
      const good = v === 'ok';
      const tone: Chip['tone'] = good ? 'good' : v === 'repeat' || v === 'teammate' ? 'repeat' : 'bad';
      const now = performance.now();
      // Space sounds out so a burst of words reads as a run, not one smeared noise.
      const wait = Math.max(0, nextSoundAt.current - now);
      nextSoundAt.current = now + wait + 170;
      later(() => {
        if (good) {
          const n = Math.min(word.length, 8);
          playCue({ kind: 'reveal', marks: Array.from({ length: Math.min(n, 5) }, () => 'correct' as const), staggerMs: 30, flipMs: 160 });
          triggerHaptic(word.length >= 5 ? 'success' : 'light');
        } else {
          playCue({ kind: 'invalid' });
          triggerHaptic('warning');
        }
      }, wait);

      let combo: number | undefined;
      if (good) {
        const b = burst.current;
        b.n = now - b.at < 2600 ? b.n + 1 : 1;
        b.at = now;
        if (b.n >= 2) combo = b.n;
      }

      push({
        text: good ? `${word.toUpperCase()} +${wordPoints(word.length)}` : MESSAGES[v],
        good,
        tone,
        combo,
      });
    },
    [later, playCue, push, triggerHaptic]
  );

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach((x) => window.clearTimeout(x));
  }, []);
  return { chip: chips, show };
}

export function VerdictChip({ chip }: { chip: Chip[] }) {
  const reduced = useReducedMotion();
  const latest = chip[0] ?? null;
  return (
    <div className="relative flex min-h-[3.1rem] w-full items-center justify-center overflow-visible py-1" aria-live="polite">
      <AnimatePresence mode="popLayout">
        {latest && (
          <motion.div
            key={latest.id}
            initial={reduced ? false : { scale: 0.88, opacity: 0, y: 4 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0 } }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 28 }}
            className="flex max-w-full items-center justify-center gap-1.5 px-1"
          >
            <span
              className={cn(
                'inline-flex min-w-0 items-center rounded-xl border-2 border-ink px-2.5 py-1 text-center font-display text-[clamp(.8rem,3.8vw,1rem)] [overflow-wrap:anywhere] font-black leading-tight shadow-print-sm',
                latest.tone === 'good'
                  ? 'bg-kelly text-on-kelly'
                  : latest.tone === 'repeat'
                    ? 'bg-sun text-on-sun'
                    : 'bg-tomato text-on-tomato'
              )}
            >
              {latest.text}
            </span>
            {latest.combo && latest.combo >= 2 && (
              <span className="numeral inline-flex shrink-0 items-center rounded-xl border-2 border-ink bg-sun px-2.5 py-1 font-display text-sm font-black leading-tight text-on-sun shadow-print-sm">
                Combo ×{latest.combo}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Words found so far, longest first, with clean print-chip alignment & tier accents. */
export function FoundList({ words, team, className }: { words: string[]; team?: string[]; className?: string }) {
  const all = [...words.map((w) => ({ w, mine: true })), ...(team ?? []).filter((w) => !words.includes(w)).map((w) => ({ w, mine: false }))];
  all.sort((a, b) => b.w.length - a.w.length || a.w.localeCompare(b.w));
  if (!all.length) return <p className={cn('text-center text-sm text-ink-soft', className)}>No words yet</p>;
  return (
    <div className={cn('w-full max-w-[23.5rem] rounded-2xl border-[1.5px] border-ink/15 bg-card/70 px-3 py-2.5', className)}>
      <div className="mb-2 flex items-center justify-between gap-2 text-[0.66rem] font-black uppercase tracking-[0.12em] text-ink-soft">
        <span>Words found</span>
        <span className="numeral rounded-full border border-ink/20 bg-paper px-2 py-0.5 text-[0.65rem] font-black text-ink">
          {all.length}
        </span>
      </div>
      <ul className="flex flex-wrap gap-1.5" aria-label="Words found">
        {all.map(({ w, mine }) => (
          <li
            key={w}
            className={cn(
              'rounded-lg border-[1.5px] px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider animate-press-in',
              mine
                ? w.length >= 6
                  ? 'border-ink bg-sun/35 text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                  : w.length === 5
                    ? 'border-ink bg-kelly/20 text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                    : 'border-ink/80 bg-paper text-ink shadow-[1px_1px_0_var(--shadow-ink)]'
                : 'border-dashed border-cobalt bg-cobalt/10 text-cobalt'
            )}
            title={mine ? undefined : 'Found by your partner'}
          >
            {w}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A letter tile that can be tapped. */
export function LetterTile({
  ch,
  state,
  onClick,
  className,
  style,
  label,
}: {
  ch: string;
  state?: 'correct' | 'present' | 'absent' | 'filled' | 'blank' | 'used';
  onClick?: () => void;
  className?: string;
  style?: CSSProperties;
  label?: string;
}) {
  const data = state === 'correct' || state === 'present' || state === 'absent' ? { 'data-state': state } : {};
  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={onClick ? 0 : -1}
      aria-label={label ?? ch.toUpperCase()}
      className={cn('tile select-none touch-manipulation', state === 'used' && 'opacity-30', className)}
      data-filled={state === 'filled' || state === 'used' ? 'true' : undefined}
      style={style}
      {...data}
    >
      {ch === 'qu' ? 'Qu' : ch}
    </button>
  );
}
