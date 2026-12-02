'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CornerDownLeft, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { trailAdjacent, trailPath, type TrailBoard as TrailBoardT } from '@/lib/play/engine';
import { cn } from '@/lib/utils';

import { FoundList, useVerdict, VerdictChip, type BoardProps } from './board-kit';

/**
 * Trail: slide through touching letters and let go to score. There is no tapping:
 * a touch starts a fresh trail, sliding back onto the previous letter undoes it.
 * Keyboard players can type the word and press Enter: it counts if a path exists.
 */
export function TrailBoard({ board, found, team, dict, disabled, onWord }: BoardProps<TrailBoardT>) {
  const { playCue } = useSound();
  const { chip, show } = useVerdict();
  const [path, setPath] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const gridRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const moved = useRef(false);

  const shown = typed ? trailPath(board.grid, typed) ?? [] : path;
  const word = typed || path.map((i) => board.grid[i]).join('');
  const known = word.length >= 3 && dict?.has(word);
  const isNew = known && !found.includes(word) && !team.includes(word);

  const cellAt = (x: number, y: number) => {
    const el = gridRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const size = r.width / 4;
    const cx = Math.floor((x - r.left) / size);
    const cy = Math.floor((y - r.top) / size);
    if (cx < 0 || cy < 0 || cx > 3 || cy > 3) return null;
    // Only count the middle of a cell so diagonals don't clip their neighbours.
    const ox = (x - r.left) / size - cx - 0.5;
    const oy = (y - r.top) / size - cy - 0.5;
    if (Math.hypot(ox, oy) > 0.42) return null;
    return cy * 4 + cx;
  };

  const extend = (i: number | null) => {
    if (i === null) return;
    setPath((p) => {
      if (p[p.length - 1] === i) return p;
      if (p.length >= 2 && p[p.length - 2] === i) {
        playCue({ kind: 'erase' });
        return p.slice(0, -1); // backtrack
      }
      if (p.includes(i) || (p.length && !trailAdjacent(p[p.length - 1], i))) return p;
      playCue({ kind: 'type', index: p.length });
      return [...p, i];
    });
  };

  const finish = useCallback(
    async (w: string) => {
      if (!w) return;
      if (w.length < 3) {
        show(w, 'short');
        return;
      }
      const v = await onWord(w);
      show(w, v);
    },
    [onWord, show]
  );

  const onDown = (e: React.PointerEvent) => {
    if (disabled) return;
    const c = cellAt(e.clientX, e.clientY);
    if (c === null) return;
    setTyped('');
    dragging.current = true;
    moved.current = false;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    playCue({ kind: 'type', index: 0 });
    setPath([c]);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const c = cellAt(e.clientX, e.clientY);
    if (c === null || c === path[path.length - 1]) return;
    moved.current = true;
    extend(c);
  };
  const submitPath = () => {
    const w = path.map((i) => board.grid[i]).join('');
    setPath([]);
    void finish(w);
  };
  const onUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    // A slide scores when you let go; a lone touch just clears.
    if (moved.current) submitPath();
    else setPath([]);
  };
  const submit = () => {
    if (typed) {
      const w = typed;
      setTyped('');
      if (!trailPath(board.grid, w)) show(w, 'not_word');
      else void finish(w);
    } else submitPath();
  };
  const clear = () => {
    if (!path.length && !typed) return;
    playCue({ kind: 'erase' });
    setPath([]);
    setTyped('');
  };
  // Enter from the keyboard uses the latest submit without re-binding the listener.
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') submitRef.current();
      else if (e.key === 'Backspace') {
        if (typed) setTyped((t) => t.slice(0, -1));
        else setPath((p) => p.slice(0, -1));
      } else if (e.key === 'Escape') {
        setTyped('');
        setPath([]);
      }
      else if (/^[a-z]$/i.test(e.key)) {
        playCue({ kind: 'type', index: typed.length });
        setTyped((t) => (t + e.key.toLowerCase()).slice(0, 12));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, typed, playCue]);

  const centre = (i: number) => [((i % 4) + 0.5) * 25, (Math.floor(i / 4) + 0.5) * 25];

  return (
    <div className="flex flex-col items-center gap-3">
      <VerdictChip chip={chip} />
      {/* The word so far */}
      <div
        className={cn(
          'flex h-11 min-w-[8rem] items-center justify-center rounded-md border-2 px-3 transition-colors',
          !word ? 'border-transparent' : isNew ? 'border-ink bg-kelly text-on-kelly' : known ? 'border-ink bg-sun text-on-sun' : 'border-ink/40 bg-card'
        )}
        aria-live="polite"
      >
        {word ? (
          <span className="font-display text-2xl font-black uppercase leading-none tracking-wider">{word.replace(/qu/g, 'Qu')}</span>
        ) : (
          <span className="text-ink-soft">{disabled ? '' : 'Slide across the letters'}</span>
        )}
      </div>

      <div
        ref={gridRef}
        className="board-paper relative grid aspect-square w-[min(88vw,24rem)] touch-none select-none grid-cols-4 gap-2 rounded-xl border-2 border-ink bg-paper-sunk p-2 shadow-print"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="grid"
        aria-label="Letter grid. Slide across touching letters, or type a word and press Enter."
      >
        {board.grid.map((ch, i) => {
          const on = shown.includes(i);
          return (
            <div
              key={i}
              role="gridcell"
              className={cn(
                'tile h-full w-full text-[clamp(1.8rem,9vw,2.6rem)] transition-transform duration-100',
                on && 'scale-[0.94]'
              )}
              data-filled="true"
              data-state={on ? (isNew ? 'correct' : known ? 'present' : 'absent') : undefined}
            >
              {ch === 'qu' ? 'Qu' : ch}
            </div>
          );
        })}
        {shown.length > 1 && (
          <svg className="pointer-events-none absolute inset-2" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline
              points={shown.map((i) => centre(i).join(',')).join(' ')}
              fill="none"
              stroke="hsl(var(--ink) / 0.55)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              style={{ strokeWidth: 9 }}
            />
          </svg>
        )}
      </div>

      {typed && (
        <div className="grid w-full max-w-[24rem] grid-cols-2 gap-2">
          <button type="button" onClick={clear} disabled={disabled} className="btn-press h-12 bg-card [--press:3px]">
            <X className="h-5 w-5" /> Clear
          </button>
          <button type="button" onClick={submit} disabled={disabled || word.length < 3} className="btn-press h-12 bg-pink font-bold text-on-pink [--press:3px]">
            <CornerDownLeft className="h-5 w-5" /> Enter
          </button>
        </div>
      )}

      <FoundList words={found} team={team} className="mt-2 max-w-md" />
    </div>
  );
}
