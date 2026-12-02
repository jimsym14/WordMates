'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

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

type Chip = { id: number; text: string; good: boolean };

/**
 * The little stamps that answer each submitted word, plus their sounds.
 * Words that land close together each get their own stamp (stacked, newest
 * first) and their sounds play one after another instead of on top of each other.
 * A burst of two or more good words in a row adds a combo stamp.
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
    (chip: Omit<Chip, 'id'>, life = 1400) => {
      const id = ++seq.current;
      setChips((c) => [{ ...chip, id }, ...c].slice(0, 3));
      later(() => setChips((c) => c.filter((x) => x.id !== id)), life);
    },
    [later]
  );

  const show = useCallback(
    (word: string, v: WordVerdict) => {
      const good = v === 'ok';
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

      push({ text: good ? `${word.toUpperCase()} +${wordPoints(word.length)}` : MESSAGES[v], good });

      if (good) {
        const b = burst.current;
        b.n = now - b.at < 2500 ? b.n + 1 : 1;
        b.at = now;
        if (b.n >= 2) push({ text: `Combo ×${b.n}`, good: true }, 1100);
      }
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
  return (
    <div className="relative flex h-9 w-full items-center justify-center" aria-live="polite">
      {chip.map((c, k) => (
        <span
          key={c.id}
          className="absolute transition-[transform,opacity] duration-200"
          style={{ transform: `translateY(${k * -11}px) scale(${1 - k * 0.1})`, opacity: 1 - k * 0.35, zIndex: 3 - k }}
        >
          <span
            className={cn(
              'block animate-stamp-in whitespace-nowrap rounded-md border-2 border-ink px-3 py-1 font-display text-base font-black',
              c.text.startsWith('Combo') ? 'bg-sun text-on-sun' : c.good ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'
            )}
          >
            {c.text}
          </span>
        </span>
      ))}
    </div>
  );
}

/** Words found so far, longest first, with a count per length. */
export function FoundList({ words, team, className }: { words: string[]; team?: string[]; className?: string }) {
  const all = [...words.map((w) => ({ w, mine: true })), ...(team ?? []).filter((w) => !words.includes(w)).map((w) => ({ w, mine: false }))];
  all.sort((a, b) => b.w.length - a.w.length || a.w.localeCompare(b.w));
  if (!all.length) return <p className={cn('text-center text-sm text-ink-soft', className)}>No words yet</p>;
  return (
    <ul className={cn('flex flex-wrap justify-center gap-1.5', className)} aria-label="Words found">
      {all.map(({ w, mine }) => (
        <li
          key={w}
          className={cn(
            'rounded border-[1.5px] px-1.5 py-0.5 text-[0.8rem] font-bold uppercase tracking-wide animate-press-in',
            mine ? 'border-ink bg-card' : 'border-dashed border-cobalt text-cobalt'
          )}
          title={mine ? undefined : 'Found by your partner'}
        >
          {w}
        </li>
      ))}
    </ul>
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
