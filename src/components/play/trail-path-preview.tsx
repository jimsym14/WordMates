'use client';

import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';

import { trailPath } from '@/lib/play/engine';
import { cn } from '@/lib/utils';

const TILE_CENTRE = (i: number): [number, number] => [
  ((i % 4) + 0.5) * 25,
  (Math.floor(i / 4) + 0.5) * 25,
];

/**
 * Interactive animated 4×4 Trail board preview highlighting exactly where a word
 * winds through the grid (start tile → numbered steps → end tile).
 */
export function TrailPathPreview({
  grid,
  word,
  compact = false,
  className,
}: {
  grid: string[];
  word: string;
  compact?: boolean;
  className?: string;
}) {
  const path = useMemo(() => trailPath(grid, word.toLowerCase()) ?? [], [grid, word]);
  const [shownCount, setShownCount] = useState(path.length);
  const [replayNonce, setReplayNonce] = useState(0);

  useEffect(() => {
    if (path.length === 0) return;
    let intervalId: number | undefined;
    const raf = window.requestAnimationFrame(() => {
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        setShownCount(path.length);
        return;
      }
      setShownCount(1);
      let step = 1;
      intervalId = window.setInterval(() => {
        step += 1;
        setShownCount(step);
        if (step >= path.length && intervalId !== undefined) window.clearInterval(intervalId);
      }, 200);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      if (intervalId !== undefined) window.clearInterval(intervalId);
    };
  }, [path, word, replayNonce]);

  const activePath = path.slice(0, Math.max(1, shownCount));
  const points = activePath.map(TILE_CENTRE).map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

  if (path.length === 0) return null;

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div
        className={cn(
          'relative grid aspect-square select-none grid-cols-4 gap-1.5 rounded-2xl border-2 border-ink bg-paper-sunk p-2 shadow-print-sm',
          compact ? 'w-44' : 'w-52 sm:w-56'
        )}
        aria-label={`Path for ${word.toUpperCase()} on the Trail grid`}
      >
        <svg
          className="pointer-events-none absolute inset-2 z-[15] overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          {activePath.length >= 2 && (
            <>
              <polyline
                points={points}
                fill="none"
                stroke="hsl(var(--ink) / 0.25)"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                style={{ strokeWidth: compact ? 8 : 10 }}
              />
              <polyline
                points={points}
                fill="none"
                stroke="hsl(var(--kelly))"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                style={{ strokeWidth: compact ? 5 : 6.5 }}
              />
            </>
          )}
        </svg>

        {grid.map((ch, i) => {
          const orderIdx = activePath.indexOf(i);
          const inActive = orderIdx >= 0;
          const isStart = orderIdx === 0;
          const isEnd = inActive && orderIdx === path.length - 1;
          const isCurrent = inActive && orderIdx === activePath.length - 1;

          return (
            <div
              key={i}
              className={cn(
                'relative z-20 grid place-items-center rounded-lg border-[1.5px] font-display font-black uppercase leading-none transition-all duration-150',
                compact ? 'text-base' : 'text-lg sm:text-xl',
                !inActive && 'border-ink/20 bg-paper text-ink-soft/45',
                isStart && 'border-ink bg-kelly text-on-kelly shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
                inActive && !isStart && !isEnd && 'border-ink bg-sun text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
                isEnd && !isStart && 'border-ink bg-pink text-on-pink shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
                isCurrent && 'scale-[1.08] ring-2 ring-ink'
              )}
            >
              <span>{ch === 'qu' ? 'Qu' : ch}</span>
              {inActive && (
                <span className="numeral pointer-events-none absolute right-0.5 top-0.5 rounded-full bg-ink/85 px-1 text-[0.52rem] font-black leading-[0.8rem] text-paper">
                  {orderIdx + 1}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-ink/25 bg-paper px-2 py-0.5 text-[0.65rem] font-extrabold text-ink-soft">
          <span className="h-2 w-2 rounded-full border border-ink bg-kelly" /> Start
          <span className="mx-0.5">→</span>
          <span className="h-2 w-2 rounded-full border border-ink bg-pink" /> End
        </span>
        <button
          type="button"
          onClick={() => setReplayNonce((n) => n + 1)}
          className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2 py-0.5 text-[0.65rem] font-black text-ink hover:bg-sun hover:text-on-sun"
        >
          <RotateCcw className="h-2.5 w-2.5" /> Replay
        </button>
      </div>
    </div>
  );
}
