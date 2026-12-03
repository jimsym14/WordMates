'use client';

import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GuessResult, GuessScore } from '@/lib/wordle';

export const REVEAL_STAGGER_MS = 160;
export const REVEAL_FLIP_MS = 520;
export const revealDuration = (length: number) => (length - 1) * REVEAL_STAGGER_MS + REVEAL_FLIP_MS;

export interface ActiveRow {
  letters: string[];
  locked: boolean[];
  hintIndex: number | null;
  hintLetter?: string | null;
  cursor: number | null;
}

export interface PeerRow {
  /** Letters as typed by a teammate; masked rivals send '•'. */
  letters: string;
  masked: boolean;
}

interface GameGridProps {
  wordLength: number;
  maxAttempts: number;
  guesses: Pick<GuessResult, 'word' | 'evaluations'>[];
  /** Row being typed locally (null when it isn't our turn). */
  active: ActiveRow | null;
  peer?: PeerRow | null;
  /** Rows with index >= this flip in when they appear (rows present on mount don't). */
  revealFrom: number;
  winRow: number | null;
  shakeKey: number;
  onTileTap?: (index: number) => void;
  onTileLongPress?: (index: number) => void;
  className?: string;
}

const LONG_PRESS_MS = 420;

function GameGridComponent({
  wordLength,
  maxAttempts,
  guesses,
  active,
  peer,
  revealFrom,
  winRow,
  shakeKey,
  onTileTap,
  onTileLongPress,
  className,
}: GameGridProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [tile, setTile] = useState<number | null>(null);
  const pressRef = useRef<{ timer: number | null; long: boolean }>({ timer: null, long: false });

  // Size tiles to the space actually available (works with the native keyboard open).
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const gap = wordLength >= 6 ? 6 : 7;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      const byW = (width - gap * (wordLength - 1)) / wordLength;
      const byH = (height - gap * (maxAttempts - 1)) / maxAttempts;
      const size = Math.max(22, Math.floor(Math.min(byW, byH, 68)));
      setTile((prev) => (prev === size ? prev : size));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [wordLength, maxAttempts]);

  const startPress = (index: number) => {
    if (!onTileLongPress) return;
    pressRef.current.long = false;
    pressRef.current.timer = window.setTimeout(() => {
      pressRef.current.long = true;
      onTileLongPress(index);
    }, LONG_PRESS_MS);
  };
  const endPress = (index: number, cancelled = false) => {
    if (pressRef.current.timer) window.clearTimeout(pressRef.current.timer);
    pressRef.current.timer = null;
    if (!cancelled && !pressRef.current.long) onTileTap?.(index);
    pressRef.current.long = false;
  };

  const activeRowIndex = guesses.length;
  const gap = wordLength >= 6 ? 6 : 7;

  return (
    <div ref={frameRef} className={cn('relative flex min-h-0 w-full flex-1 items-center justify-center', className)}>
      <div
        className="board-paper-halo flex flex-col"
        style={{
          gap,
          fontSize: `${Math.round((tile ?? 52) * 0.5)}px`,
          visibility: tile ? 'visible' : 'hidden',
        }}
        role="grid"
        aria-label="Guesses"
      >
        {Array.from({ length: maxAttempts }, (_, row) => {
          const submitted = guesses[row];
          const isActiveRow = row === activeRowIndex && !submitted;
          return (
            <div
              key={isActiveRow ? `row-${row}-${shakeKey}` : `row-${row}`}
              role="row"
              className={cn('grid', isActiveRow && shakeKey > 0 && 'row-shake')}
              style={{ gap, gridTemplateColumns: `repeat(${wordLength}, ${tile ?? 52}px)`, gridAutoRows: `${tile ?? 52}px`, perspective: '500px' }}
            >
              {Array.from({ length: wordLength }, (_, col) => {
                if (submitted) {
                  const state = submitted.evaluations[col] as GuessScore;
                  const reveal = row >= revealFrom;
                  const win = reveal && winRow === row;
                  return (
                    <div
                      key={col}
                      role="gridcell"
                      className="tile"
                      data-state={state}
                      data-reveal={reveal ? 'true' : undefined}
                      data-win={win ? 'true' : undefined}
                      style={reveal ? ({ '--d': `${col * REVEAL_STAGGER_MS}ms`, '--hop': `${revealDuration(wordLength) - col * REVEAL_STAGGER_MS + col * 90 + 80}ms` } as CSSProperties) : undefined}
                      aria-label={`${submitted.word[col]?.toUpperCase()}, ${state}`}
                    >
                      {submitted.word[col]}
                    </div>
                  );
                }

                if (isActiveRow && active) {
                  const letter = active.letters[col] ?? '';
                  // The bonus letter keeps its look only while it is still the letter given.
                  const hinted = active.hintIndex === col && letter === active.hintLetter && !active.locked[col];
                  return (
                    <div
                      key={col}
                      role="gridcell"
                      className="tile cursor-pointer"
                      data-filled={letter && !hinted ? 'true' : undefined}
                      data-cursor={active.cursor === col ? 'true' : undefined}
                      data-locked={active.locked[col] && !hinted ? 'true' : undefined}
                      data-hint={hinted ? 'true' : undefined}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        startPress(col);
                      }}
                      onPointerUp={() => endPress(col)}
                      onPointerCancel={() => endPress(col, true)}
                      onPointerLeave={() => pressRef.current.timer && endPress(col, true)}
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      {letter}
                      {active.locked[col] && !hinted && (
                        <Lock className="absolute right-0.5 top-0.5 h-2.5 w-2.5 text-cobalt" aria-hidden />
                      )}
                    </div>
                  );
                }

                if (row === activeRowIndex && peer) {
                  const ch = peer.letters[col] ?? '';
                  return (
                    <div key={col} role="gridcell" className="tile" data-peer={ch ? 'true' : undefined}>
                      {peer.masked ? '' : ch}
                    </div>
                  );
                }

                return <div key={col} role="gridcell" className="tile" />;
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const GameGrid = memo(GameGridComponent);
