'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { trailAdjacent, trailPath, type TrailBoard as TrailBoardT } from '@/lib/play/engine';
import { wordPoints } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

import { FoundList, useVerdict, VerdictChip, type BoardProps } from './board-kit';

/**
 * Trail: slide through touching letters and let go to score.
 * Built for Word Hunt–grade responsiveness:
 *   - Synchronous `pathRef` so rapid flick-swipes never read stale React state
 *   - Zero dead-zone on initial touch (anywhere inside a tile starts the trail)
 *   - Coalesced pointer events + 6px segment interpolation so fast swipes never skip tiles
 *   - Adaptive hit geometry: generous orthogonal zone (0.48), crisp diagonal zone (0.38)
 *   - Live rubber-band trail tip, bouncy tile pops, and distinct green (new) vs amber (found) states
 */
export function TrailBoard({ board, found, team, dict, disabled, onWord }: BoardProps<TrailBoardT>) {
  const { playCue, triggerHaptic } = useSound();
  const { chip, show } = useVerdict();
  const [path, setPath] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [pointerTip, setPointerTip] = useState<[number, number] | null>(null);
  const [flash, setFlash] = useState<{ cells: number[]; tone: 'good' | 'repeat' | 'bad'; id: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const pathRef = useRef<number[]>([]);
  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const lastPtRef = useRef<[number, number] | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const foundSet = useMemo(() => new Set(found), [found]);
  const teamSet = useMemo(() => new Set(team), [team]);

  const shown = typed ? (trailPath(board.grid, typed) ?? []) : path;
  const word = typed || path.map((i) => board.grid[i]).join('');
  const known = word.length >= 3 && Boolean(dict?.has(word));
  const alreadyFound = known && (foundSet.has(word) || teamSet.has(word));
  const isNew = known && !alreadyFound;

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const triggerFlash = useCallback((cells: number[], tone: 'good' | 'repeat' | 'bad') => {
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    setFlash({ cells, tone, id: Date.now() });
    flashTimerRef.current = window.setTimeout(() => setFlash(null), tone === 'good' ? 360 : 280);
  }, []);

  /** Map a pointer coordinate to a cell index using adaptive directional hit zones. */
  const hitCell = useCallback((x: number, y: number, isStart: boolean, prevCell: number | null): number | null => {
    const r = rectRef.current ?? gridRef.current?.getBoundingClientRect();
    if (!r || r.width <= 0 || r.height <= 0) return null;
    // Account for 8px padding (`p-2`) around the 4x4 grid so cell boxes align 1:1 with visual tiles.
    const pad = 8;
    const innerW = r.width - pad * 2;
    const innerH = r.height - pad * 2;
    const relX = (x - r.left - pad) / innerW;
    const relY = (y - r.top - pad) / innerH;
    if (relX < 0 || relY < 0 || relX >= 1 || relY >= 1) return null;

    const fx = relX * 4;
    const fy = relY * 4;
    const cx = Math.min(3, Math.max(0, Math.floor(fx)));
    const cy = Math.min(3, Math.max(0, Math.floor(fy)));
    const idx = cy * 4 + cx;

    // Starting touch: zero dead-zone, grab whichever tile was touched!
    if (isStart || prevCell === null) return idx;
    if (idx === prevCell) return idx;

    const ox = fx - cx - 0.5;
    const oy = fy - cy - 0.5;
    const dist = Math.hypot(ox, oy);

    // Backtracking onto the immediately previous tile: crisp responsive radius.
    const cur = pathRef.current;
    if (cur.length >= 2 && cur[cur.length - 2] === idx) {
      return dist <= 0.43 ? idx : null;
    }

    if (!trailAdjacent(prevCell, idx)) return null;

    const pr = Math.floor(prevCell / 4);
    const pc = prevCell % 4;
    const isDiagonal = pr !== cy && pc !== cx;

    // Orthogonal moves register almost immediately across the border;
    // diagonal moves require entering the inner circle so they glide cleanly past corners.
    const maxRadius = isDiagonal ? 0.39 : 0.49;
    return dist <= maxRadius ? idx : null;
  }, []);

  const toSvgCoord = useCallback((x: number, y: number): [number, number] | null => {
    const r = rectRef.current ?? gridRef.current?.getBoundingClientRect();
    if (!r) return null;
    const pad = 8;
    const innerW = r.width - pad * 2;
    const innerH = r.height - pad * 2;
    if (innerW <= 0 || innerH <= 0) return null;
    const px = Math.min(100, Math.max(0, ((x - r.left - pad) / innerW) * 100));
    const py = Math.min(100, Math.max(0, ((y - r.top - pad) / innerH) * 100));
    return [px, py];
  }, []);

  const stepPoint = useCallback(
    (x: number, y: number) => {
      const cur = pathRef.current;
      const last = cur.length > 0 ? cur[cur.length - 1] : null;
      const idx = hitCell(x, y, false, last);
      if (idx === null || idx === last) return;

      movedRef.current = true;
      // Backtrack onto second-to-last tile
      if (cur.length >= 2 && cur[cur.length - 2] === idx) {
        const next = cur.slice(0, -1);
        pathRef.current = next;
        setPath(next);
        playCue({ kind: 'erase' });
        triggerHaptic('light');
        return;
      }

      if (cur.includes(idx) || (last !== null && !trailAdjacent(last, idx))) return;

      const next = [...cur, idx];
      pathRef.current = next;
      setPath(next);
      playCue({ kind: 'type', index: next.length - 1 });
      triggerHaptic('light');
    },
    [hitCell, playCue, triggerHaptic]
  );

  /** Interpolate along pointer path every ~6px so fast flick-swipes never skip a tile. */
  const traceSegment = useCallback(
    (x: number, y: number) => {
      const prev = lastPtRef.current;
      if (prev) {
        const dx = x - prev[0];
        const dy = y - prev[1];
        const len = Math.hypot(dx, dy);
        if (len > 6) {
          const steps = Math.min(24, Math.ceil(len / 6));
          for (let s = 1; s < steps; s++) {
            const t = s / steps;
            stepPoint(prev[0] + dx * t, prev[1] + dy * t);
          }
        }
      }
      stepPoint(x, y);
      lastPtRef.current = [x, y];
    },
    [stepPoint]
  );

  const finish = useCallback(
    async (w: string, cells: number[]) => {
      if (!w) return;
      if (w.length < 3) {
        show(w, 'short');
        triggerFlash(cells, 'bad');
        return;
      }
      const v = await onWord(w);
      show(w, v);
      triggerFlash(cells, v === 'ok' ? 'good' : v === 'repeat' || v === 'teammate' ? 'repeat' : 'bad');
    },
    [onWord, show, triggerFlash]
  );

  const onDown = (e: React.PointerEvent) => {
    if (disabled) return;
    e.preventDefault();
    rectRef.current = gridRef.current?.getBoundingClientRect() ?? null;
    const c = hitCell(e.clientX, e.clientY, true, null);
    if (c === null) return;
    setTyped('');
    setFlash(null);
    draggingRef.current = true;
    movedRef.current = false;
    lastPtRef.current = [e.clientX, e.clientY];
    pathRef.current = [c];
    setPath([c]);
    setPointerTip(toSvgCoord(e.clientX, e.clientY));
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    playCue({ kind: 'type', index: 0 });
    triggerHaptic('light');
  };

  const onMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    e.preventDefault();
    const coalesced = e.nativeEvent.getCoalescedEvents?.();
    if (coalesced && coalesced.length > 0) {
      for (const ev of coalesced) traceSegment(ev.clientX, ev.clientY);
    } else {
      traceSegment(e.clientX, e.clientY);
    }
    setPointerTip(toSvgCoord(e.clientX, e.clientY));
  };

  const releasePath = () => {
    const committed = pathRef.current;
    pathRef.current = [];
    lastPtRef.current = null;
    setPath([]);
    setPointerTip(null);
    if (committed.length === 0) return;
    const w = committed.map((i) => board.grid[i]).join('');
    if (movedRef.current || committed.length >= 2) {
      void finish(w, committed);
    }
  };

  const onUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    releasePath();
  };

  const submitTyped = () => {
    if (typed) {
      const w = typed;
      const p = trailPath(board.grid, w);
      setTyped('');
      if (!p) {
        show(w, 'not_word');
      } else {
        void finish(w, p);
      }
    } else {
      releasePath();
    }
  };

  const clear = () => {
    if (!pathRef.current.length && !typed) return;
    playCue({ kind: 'erase' });
    pathRef.current = [];
    setPath([]);
    setTyped('');
    setPointerTip(null);
  };

  const submitRef = useRef(submitTyped);
  useEffect(() => {
    submitRef.current = submitTyped;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        submitRef.current();
      } else if (e.key === 'Backspace') {
        if (typed) setTyped((s) => s.slice(0, -1));
        else {
          const next = pathRef.current.slice(0, -1);
          pathRef.current = next;
          setPath(next);
        }
      } else if (e.key === 'Escape') {
        setTyped('');
        pathRef.current = [];
        setPath([]);
      } else if (/^[a-z]$/i.test(e.key)) {
        playCue({ kind: 'type', index: typed.length });
        setTyped((s) => (s + e.key.toLowerCase()).slice(0, 12));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, typed, playCue]);

  const centre = (i: number): [number, number] => [((i % 4) + 0.5) * 25, (Math.floor(i / 4) + 0.5) * 25];
  const trailStroke = isNew
    ? 'hsl(var(--kelly))'
    : alreadyFound
      ? 'hsl(var(--sun))'
      : 'hsl(var(--cobalt))';

  const svgPoints = useMemo(() => {
    if (shown.length === 0) return '';
    const pts = shown.map(centre);
    if (pointerTip && !typed && draggingRef.current) {
      const last = pts[pts.length - 1];
      // Subtle rubber-band pull toward finger without stretching absurdly far
      const dx = pointerTip[0] - last[0];
      const dy = pointerTip[1] - last[1];
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const cap = Math.min(d, 18);
        pts.push([last[0] + (dx / d) * cap, last[1] + (dy / d) * cap]);
      }
    }
    return pts.map((p) => p.join(',')).join(' ');
  }, [shown, pointerTip, typed]);

  return (
    <div className="flex flex-col items-center gap-3">
      <VerdictChip chip={chip} />

      {/* Live word pill with clear new-word vs already-found color coding */}
      <div
        className={cn(
          'flex h-11 min-w-[10rem] items-center justify-center gap-2 rounded-2xl border-2 px-3.5 transition-all duration-150',
          !word
            ? 'border-transparent bg-transparent'
            : isNew
              ? 'scale-[1.03] border-ink bg-kelly text-on-kelly shadow-print-sm'
              : alreadyFound
                ? 'border-ink bg-sun text-on-sun shadow-print-sm'
                : 'border-ink/40 bg-card text-ink'
        )}
        aria-live="polite"
      >
        {word ? (
          <>
            <span className="font-display text-2xl font-black uppercase leading-none tracking-wider">{word.replace(/qu/g, 'Qu')}</span>
            {isNew && (
              <span className="numeral rounded-full bg-black/20 px-2 py-0.5 text-xs font-black leading-none">
                +{wordPoints(word.length)}
              </span>
            )}
            {alreadyFound && (
              <span className="rounded-full bg-black/15 px-2 py-0.5 text-[0.68rem] font-black uppercase leading-none">
                Found
              </span>
            )}
          </>
        ) : (
          <span className="text-sm font-semibold text-ink-soft">{disabled ? '' : 'Slide across the letters'}</span>
        )}
      </div>

      <div
        ref={gridRef}
        className="board-paper relative grid aspect-square w-[min(88vw,23.5rem)] touch-none select-none grid-cols-4 gap-2 rounded-2xl border-2 border-ink bg-paper-sunk p-2 shadow-print [-webkit-touch-callout:none]"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        role="grid"
        aria-label="Letter grid. Slide across touching letters, or type a word and press Enter."
      >
        {/* Trail connector line drawn behind tile letters but above tile edges */}
        {svgPoints && (shown.length > 1 || (pointerTip && draggingRef.current)) && (
          <svg className="pointer-events-none absolute inset-2 z-10 overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline
              points={svgPoints}
              fill="none"
              stroke="hsl(var(--ink) / 0.28)"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              style={{ strokeWidth: 13 }}
            />
            <polyline
              points={svgPoints}
              fill="none"
              stroke={trailStroke}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              style={{ strokeWidth: 8, opacity: 0.9 }}
            />
          </svg>
        )}

        {board.grid.map((ch, i) => {
          const orderIdx = shown.indexOf(i);
          const on = orderIdx >= 0;
          const isHead = on && orderIdx === shown.length - 1;
          const isFlashed = Boolean(!on && flash?.cells.includes(i));
          const flashTone = isFlashed ? flash?.tone : null;
          return (
            <div
              key={i}
              role="gridcell"
              className={cn(
                'tile relative z-20 h-full w-full rounded-xl text-[clamp(1.8rem,9vw,2.6rem)] transition-[transform,background-color,border-color,box-shadow] duration-100',
                on && !isHead && 'scale-[0.93]',
                isHead && 'scale-[1.04] ring-2 ring-ink',
                on && isNew && '!border-ink !bg-kelly !text-on-kelly shadow-print-sm',
                on && alreadyFound && '!border-ink !bg-sun !text-on-sun shadow-print-sm',
                on && !known && '!border-ink !bg-cobalt !text-on-cobalt shadow-print-sm',
                flashTone === 'good' && 'scale-[1.06] !bg-kelly/80 !text-on-kelly',
                flashTone === 'repeat' && '!bg-sun/70 !text-on-sun',
                flashTone === 'bad' && 'animate-[shake_260ms_ease-in-out] !border-tomato !bg-tomato/25'
              )}
              data-filled="true"
            >
              {ch === 'qu' ? 'Qu' : ch}
              {on && (
                <span className="numeral pointer-events-none absolute right-1 top-0.5 text-[0.6rem] font-black opacity-70">
                  {orderIdx + 1}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {typed && (
        <div className="grid w-full max-w-[23.5rem] grid-cols-2 gap-2">
          <button type="button" onClick={clear} disabled={disabled} className="btn-bubble h-12 bg-card text-ink">
            <X className="h-5 w-5" /> Clear
          </button>
          <button type="button" onClick={submitTyped} disabled={disabled || word.length < 3} className="btn-bubble h-12 bg-pink text-on-pink">
            <CornerDownLeft className="h-5 w-5" /> Enter
          </button>
        </div>
      )}

      <FoundList words={found} team={team} className="mt-1 max-w-md" />
    </div>
  );
}
