'use client';

import { memo, type CSSProperties } from 'react';
import { CornerDownLeft, Delete } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GuessScore } from '@/lib/wordle';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

export interface KeyboardProps {
  hints: Record<string, GuessScore>;
  /** Letters that just changed colour, with their stagger delay (ms). */
  flash?: Record<string, number> | null;
  onLetter: (letter: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
  disabled?: boolean;
  enterReady?: boolean;
  className?: string;
}

/**
 * On-screen keyboard. Keys act on pointerdown (no click delay) and call
 * preventDefault so the hidden native input keeps focus: the phone keyboard
 * and these keys can be used interchangeably without either closing.
 */
export const Keyboard = memo(function Keyboard({
  hints,
  flash,
  onLetter,
  onBackspace,
  onEnter,
  disabled,
  enterReady,
  className,
}: KeyboardProps) {
  const press = (fn: () => void) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    if (!disabled) fn();
  };

  return (
    <div className={cn('flex w-full flex-col gap-[7px] px-1.5', className)} aria-label="Keyboard">
      {ROWS.map((row, r) => (
        <div key={row} className={cn('flex w-full gap-[5px]', r === 1 && 'px-[4.5%]')}>
          {r === 2 && (
            <button
              type="button"
              className={cn('key key-wide', enterReady && !disabled && 'bg-pink')}
              style={enterReady && !disabled ? ({ '--key-bg': 'hsl(var(--pink))', '--key-fg': 'hsl(var(--on-pink))' } as CSSProperties) : undefined}
              onPointerDown={press(onEnter)}
              onClick={(e) => e.detail === 0 && !disabled && onEnter()}
              disabled={disabled}
              aria-label="Submit guess"
            >
              <CornerDownLeft className="h-5 w-5" aria-hidden />
            </button>
          )}
          {row.split('').map((letter) => {
            const delay = flash?.[letter];
            return (
              <button
                key={letter}
                type="button"
                className="key"
                data-state={hints[letter]}
                data-flash={delay !== undefined ? 'true' : undefined}
                style={delay !== undefined ? ({ '--d': `${delay}ms` } as CSSProperties) : undefined}
                onPointerDown={press(() => onLetter(letter))}
                onClick={(e) => e.detail === 0 && !disabled && onLetter(letter)}
                disabled={disabled}
                aria-label={`${letter}${hints[letter] ? `, ${hints[letter]}` : ''}`}
              >
                {letter}
              </button>
            );
          })}
          {r === 2 && (
            <button
              type="button"
              className="key key-wide"
              onPointerDown={press(onBackspace)}
              onClick={(e) => e.detail === 0 && !disabled && onBackspace()}
              disabled={disabled}
              aria-label="Delete letter"
            >
              <Delete className="h-5 w-5" aria-hidden />
            </button>
          )}
        </div>
      ))}
    </div>
  );
});

/** Compact alphabet strip shown while the phone's own keyboard is open. */
export const HintStrip = memo(function HintStrip({ hints }: { hints: Record<string, GuessScore> }) {
  return (
    <div className="flex w-full justify-center gap-[3px] px-2" aria-label="Letters used">
      {'abcdefghijklmnopqrstuvwxyz'.split('').map((l) => {
        const s = hints[l];
        return (
          <span
            key={l}
            className={cn(
              'grid h-6 min-w-0 flex-1 place-items-center rounded-[3px] text-[0.7rem] font-bold uppercase leading-none transition-colors',
              s === 'correct' && 'bg-kelly text-on-kelly',
              s === 'present' && 'bg-sun text-on-sun',
              s === 'absent' && 'text-ink/25 line-through',
              !s && 'bg-paper-raised text-ink ring-1 ring-ink/25'
            )}
          >
            {l}
          </span>
        );
      })}
    </div>
  );
});
