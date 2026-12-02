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

/** The little stamp that answers each submitted word, plus its sound. */
export function useVerdict() {
  const { playCue, playSound, triggerHaptic } = useSound();
  const [chip, setChip] = useState<{ id: number; text: string; good: boolean } | null>(null);
  const timer = useRef<number | null>(null);

  const show = useCallback(
    (word: string, v: WordVerdict) => {
      const good = v === 'ok';
      if (good) {
        const n = Math.min(word.length, 8);
        playCue({ kind: 'reveal', marks: Array.from({ length: Math.min(n, 5) }, () => 'correct' as const), staggerMs: 40, flipMs: 200 });
        triggerHaptic(word.length >= 5 ? 'success' : 'light');
      } else {
        playCue({ kind: 'invalid' });
        triggerHaptic('warning');
        void playSound;
      }
      setChip({ id: Date.now(), text: good ? `${word.toUpperCase()} +${wordPoints(word.length)}` : MESSAGES[v], good });
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setChip(null), 1300);
    },
    [playCue, playSound, triggerHaptic]
  );

  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);
  return { chip, show };
}

export function VerdictChip({ chip }: { chip: { id: number; text: string; good: boolean } | null }) {
  return (
    <div className="flex h-9 items-center justify-center" aria-live="polite">
      {chip && (
        <span
          key={chip.id}
          className={cn(
            'animate-stamp-in rounded-md border-2 border-ink px-3 py-1 font-display text-base font-black',
            chip.good ? 'bg-kelly text-on-kelly' : 'bg-card text-ink'
          )}
        >
          {chip.text}
        </span>
      )}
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
