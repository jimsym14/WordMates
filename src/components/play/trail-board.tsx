'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Delete, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { trailAdjacent, trailPath, type TrailBoard as TrailBoardT } from '@/lib/play/engine';
import { wordPoints } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

import { FoundList, useVerdict, VerdictChip, type BoardProps } from './board-kit';

interface CellGeom {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

/**
 * Trail:
 * - Colors: neutral grey (`absent`) for selected letters, green (`correct`) when valid or completed,
 *   warm orange (`present`) for already-found words.
 * - Mobile: true per-tile DOM center hitboxes + angle-aware diagonal corridor + coalesced 5px interpolation.
 * - Desktop: fully revamped 3-way system — type letters directly on the keyboard (live validated board path),
 *   click-to-chain adjacent tiles (click last tile again or press Enter/Space to score, right-click/Backspace to undo),
 *   OR hold-and-drag seamlessly.
 */
export function TrailBoard({ board, found, team, dict, disabled, onWord }: BoardProps<TrailBoardT>) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const { chip, show } = useVerdict();

  const [path, setPath] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pointerTip, setPointerTip] = useState<[number, number] | null>(null);
  const [pillShake, setPillShake] = useState(false);
  const [flash, setFlash] = useState<{ cells: number[]; tone: 'good' | 'repeat' | 'bad'; id: number } | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);
  const cellElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const cellGeomsRef = useRef<(CellGeom | null)[]>([]);
  const gridRectRef = useRef<DOMRect | null>(null);

  const pathRef = useRef<number[]>([]);
  const typedRef = useRef('');
  const draggingRef = useRef(false);
  const dragPointerTypeRef = useRef<string>('touch');
  const startCellRef = useRef<number | null>(null);
  const startPtRef = useRef<[number, number] | null>(null);
  const draggedMultiRef = useRef(false);
  const lastPtRef = useRef<[number, number] | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const foundSet = useMemo(() => new Set(found), [found]);
  const teamSet = useMemo(() => new Set(team), [team]);

  const shown = useMemo(() => (typed ? (trailPath(board.grid, typed) ?? []) : path), [typed, board.grid, path]);
  const word = typed || path.map((i) => board.grid[i]).join('');
  const known = word.length >= 3 && Boolean(dict?.has(word));
  const alreadyFound = known && (foundSet.has(word) || teamSet.has(word));
  const isNew = known && !alreadyFound;

  // Set of tiles that can legally extend the current desktop chain (subtle visual cue on hover)
  const headIdx = shown.length > 0 ? shown[shown.length - 1] : null;
  const isClickChaining = !draggingRef.current && (path.length > 0 || typed.length > 0);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const syncPath = useCallback((next: number[]) => {
    pathRef.current = next;
    setPath(next);
  }, []);

  const syncTyped = useCallback((next: string) => {
    typedRef.current = next;
    setTyped(next);
  }, []);

  const triggerPillShake = useCallback(() => {
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    setPillShake(false);
    window.requestAnimationFrame(() => {
      setPillShake(true);
      shakeTimerRef.current = window.setTimeout(() => setPillShake(false), 260);
    });
  }, []);

  const triggerFlash = useCallback((cells: number[], tone: 'good' | 'repeat' | 'bad') => {
    if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    setFlash({ cells, tone, id: Date.now() });
    flashTimerRef.current = window.setTimeout(() => setFlash(null), tone === 'good' ? 380 : 280);
  }, []);

  /** Measure real rendered tile centers once at drag start so gap/padding never offset hit zones. */
  const measureGrid = useCallback(() => {
    gridRectRef.current = gridRef.current?.getBoundingClientRect() ?? null;
    cellGeomsRef.current = Array.from({ length: 16 }, (_, i) => {
      const el = cellElsRef.current[i];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
    });
  }, []);

  /** Find which tile was initially pressed (zero dead-zone inside tile bounds). */
  const hitStartCell = useCallback((x: number, y: number): number | null => {
    let best: number | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < 16; i++) {
      const g = cellGeomsRef.current[i];
      if (!g) continue;
      if (Math.abs(x - g.cx) <= g.w * 0.56 && Math.abs(y - g.cy) <= g.h * 0.56) {
        const d = Math.hypot(x - g.cx, y - g.cy);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
    }
    return best;
  }, []);

  /**
   * Angle-aware neighbor hit test during touch/mouse drags:
   * - Moving diagonally tightens orthogonal side-tile hit radii so swipes glide cleanly past corners
   * - Backtracking onto the previous tile is crisp and forgiving
   */
  const hitDragNeighbor = useCallback((x: number, y: number, prevCell: number): number | null => {
    const prevGeom = cellGeomsRef.current[prevCell];
    if (!prevGeom || prevGeom.w <= 0) return null;

    const cur = pathRef.current;
    const prevPrev = cur.length >= 2 ? cur[cur.length - 2] : null;
    const vx = x - prevGeom.cx;
    const vy = y - prevGeom.cy;
    const vLen = Math.hypot(vx, vy);
    // Still well inside the current tile center
    if (vLen < prevGeom.w * 0.34) return null;

    // Detect whether user is steering along a diagonal (~26°..64° from axes)
    const angleRatio = vLen > 0 ? Math.min(Math.abs(vx), Math.abs(vy)) / Math.max(Math.abs(vx), Math.abs(vy), 0.001) : 0;
    const steeringDiagonal = angleRatio > 0.48;

    let best: number | null = null;
    let bestNorm = Infinity;

    for (let i = 0; i < 16; i++) {
      if (i === prevCell) continue;
      const isBacktrack = i === prevPrev;
      if (!isBacktrack && (cur.includes(i) || !trailAdjacent(prevCell, i))) continue;

      const g = cellGeomsRef.current[i];
      if (!g || g.w <= 0) continue;

      const d = Math.hypot(x - g.cx, y - g.cy);
      const norm = d / g.w;

      if (isBacktrack) {
        if (norm <= 0.43 && norm < bestNorm) {
          bestNorm = norm;
          best = i;
        }
        continue;
      }

      const isDiag = Math.floor(prevCell / 4) !== Math.floor(i / 4) && (prevCell % 4) !== (i % 4);
      const limit = isDiag ? 0.42 : steeringDiagonal ? 0.35 : 0.49;
      if (norm <= limit && norm < bestNorm) {
        bestNorm = norm;
        best = i;
      }
    }
    return best;
  }, []);

  const toSvgCoord = useCallback((x: number, y: number): [number, number] | null => {
    const r = gridRectRef.current ?? gridRef.current?.getBoundingClientRect();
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
      if (last === null) return;

      const idx = hitDragNeighbor(x, y, last);
      if (idx === null || idx === last) return;

      draggedMultiRef.current = true;
      if (cur.length >= 2 && cur[cur.length - 2] === idx) {
        syncPath(cur.slice(0, -1));
        playCue({ kind: 'erase' });
        triggerHaptic('light');
        return;
      }

      if (cur.includes(idx) || !trailAdjacent(last, idx)) return;
      const next = [...cur, idx];
      syncPath(next);
      playCue({ kind: 'type', index: next.length - 1 });
      triggerHaptic('light');
    },
    [hitDragNeighbor, playCue, triggerHaptic, syncPath]
  );

  const traceSegment = useCallback(
    (x: number, y: number) => {
      const prev = lastPtRef.current;
      if (prev) {
        const dx = x - prev[0];
        const dy = y - prev[1];
        const len = Math.hypot(dx, dy);
        if (len > 5) {
          const steps = Math.min(28, Math.ceil(len / 5));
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
      // Optimistic flash for instant feel
      const optimisticGood = Boolean(dict?.has(w)) && !foundSet.has(w) && !teamSet.has(w);
      if (optimisticGood) triggerFlash(cells, 'good');
      const v = await onWord(w);
      show(w, v);
      if (!optimisticGood || v !== 'ok') {
        triggerFlash(cells, v === 'ok' ? 'good' : v === 'repeat' || v === 'teammate' ? 'repeat' : 'bad');
      }
    },
    [dict, foundSet, teamSet, onWord, show, triggerFlash]
  );

  const submitCurrent = useCallback(() => {
    if (typedRef.current) {
      const w = typedRef.current;
      const p = trailPath(board.grid, w);
      syncTyped('');
      syncPath([]);
      if (!p) {
        show(w, 'not_word');
      } else {
        void finish(w, p);
      }
      return;
    }
    const committed = pathRef.current;
    syncPath([]);
    setPointerTip(null);
    if (!committed.length) return;
    const w = committed.map((i) => board.grid[i]).join('');
    void finish(w, committed);
  }, [board.grid, finish, show, syncPath, syncTyped]);

  const clear = useCallback(() => {
    if (!pathRef.current.length && !typedRef.current) return;
    playCue({ kind: 'erase' });
    syncPath([]);
    syncTyped('');
    setPointerTip(null);
  }, [playCue, syncPath, syncTyped]);

  const undoOne = useCallback(() => {
    if (typedRef.current) {
      playCue({ kind: 'erase' });
      // Strip 'qu' as one unit if the tile was 'qu'
      const cur = typedRef.current;
      syncTyped(cur.endsWith('qu') ? cur.slice(0, -2) : cur.slice(0, -1));
      return;
    }
    if (pathRef.current.length > 0) {
      playCue({ kind: 'erase' });
      syncPath(pathRef.current.slice(0, -1));
    }
  }, [playCue, syncPath, syncTyped]);

  /** Desktop Click-to-Chain handler (triggered when a mouse pointer clicks without dragging). */
  const handleDesktopTileClick = useCallback(
    (cell: number) => {
      if (typedRef.current) {
        const p = trailPath(board.grid, typedRef.current) ?? [];
        syncTyped('');
        syncPath(p);
      }
      const cur = pathRef.current;
      if (cur.length === 0) {
        syncPath([cell]);
        playCue({ kind: 'type', index: 0 });
        return;
      }
      const last = cur[cur.length - 1];
      // Clicking the head tile again submits the chain if ≥ 3 letters, or deselects if single tile
      if (cell === last) {
        if (cur.length >= 3) {
          submitCurrent();
        } else if (cur.length === 1) {
          syncPath([]);
          playCue({ kind: 'erase' });
        } else {
          show(cur.map((i) => board.grid[i]).join(''), 'short');
          triggerPillShake();
        }
        return;
      }
      // Clicking the immediately previous tile steps back 1 letter
      if (cur.length >= 2 && cur[cur.length - 2] === cell) {
        syncPath(cur.slice(0, -1));
        playCue({ kind: 'erase' });
        return;
      }
      // Clicking an adjacent unused tile extends the chain
      if (!cur.includes(cell) && trailAdjacent(last, cell)) {
        const next = [...cur, cell];
        syncPath(next);
        playCue({ kind: 'type', index: next.length - 1 });
        return;
      }
      // Clicking any other tile starts a crisp fresh chain from that tile
      syncPath([cell]);
      playCue({ kind: 'type', index: 0 });
    },
    [board.grid, playCue, show, submitCurrent, syncPath, syncTyped, triggerPillShake]
  );

  const onDown = (e: React.PointerEvent) => {
    if (disabled || e.button === 2) return;
    e.preventDefault();
    measureGrid();
    const c = hitStartCell(e.clientX, e.clientY);
    if (c === null) return;

    dragPointerTypeRef.current = e.pointerType;
    startCellRef.current = c;
    startPtRef.current = [e.clientX, e.clientY];
    draggedMultiRef.current = false;
    lastPtRef.current = [e.clientX, e.clientY];
    setFlash(null);

    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }

    if (e.pointerType === 'mouse') {
      // On desktop mouse, don't wipe an active Click-to-Chain until we know whether user is dragging!
      draggingRef.current = true;
      return;
    }

    // Touch / pen: instant 0ms drag start
    syncTyped('');
    draggingRef.current = true;
    syncPath([c]);
    setPointerTip(toSvgCoord(e.clientX, e.clientY));
    playCue({ kind: 'type', index: 0 });
    triggerHaptic('light');
  };

  const onMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    e.preventDefault();

    // On mouse: promote from pending click to live drag once moved > 10px from start point
    if (dragPointerTypeRef.current === 'mouse' && !draggedMultiRef.current) {
      const sp = startPtRef.current;
      const sc = startCellRef.current;
      if (sp && sc !== null && Math.hypot(e.clientX - sp[0], e.clientY - sp[1]) >= 10) {
        draggedMultiRef.current = true;
        syncTyped('');
        syncPath([sc]);
        playCue({ kind: 'type', index: 0 });
      } else {
        return;
      }
    }

    const coalesced = e.nativeEvent.getCoalescedEvents?.();
    if (coalesced && coalesced.length > 0) {
      for (const ev of coalesced) traceSegment(ev.clientX, ev.clientY);
    } else {
      traceSegment(e.clientX, e.clientY);
    }
    setPointerTip(toSvgCoord(e.clientX, e.clientY));
  };

  const onUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const isMouse = dragPointerTypeRef.current === 'mouse';
    const sc = startCellRef.current;
    const wasDrag = draggedMultiRef.current;
    startCellRef.current = null;
    startPtRef.current = null;
    lastPtRef.current = null;
    setPointerTip(null);

    if (isMouse && !wasDrag && sc !== null) {
      handleDesktopTileClick(sc);
      return;
    }

    const committed = pathRef.current;
    syncPath([]);
    if (!committed.length) return;
    if (wasDrag || committed.length >= 2) {
      const w = committed.map((i) => board.grid[i]).join('');
      void finish(w, committed);
    }
  };

  // Full desktop keyboard typing with live validated connected-path highlighting!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (disabled || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;

      if (e.key === 'Enter' || e.key === ' ') {
        if (typedRef.current || pathRef.current.length > 0) {
          e.preventDefault();
          submitCurrent();
        }
      } else if (e.key === 'Backspace') {
        if (typedRef.current || pathRef.current.length > 0) {
          e.preventDefault();
          undoOne();
        }
      } else if (e.key === 'Escape') {
        clear();
      } else if (/^[a-z]$/i.test(e.key)) {
        const ch = e.key.toLowerCase();
        // If user had a click-chain active, convert it seamlessly into typed prefix so keyboard continues it!
        const base = typedRef.current || pathRef.current.map((i) => board.grid[i]).join('');
        // Try exact letter first; if 'q' fails, also allow matching a 'qu' tile on the board automatically!
        const direct = (base + ch).slice(0, 14);
        const withQu = ch === 'q' ? (base + 'qu').slice(0, 14) : null;
        if (trailPath(board.grid, direct)) {
          syncPath([]);
          syncTyped(direct);
          playCue({ kind: 'type', index: direct.length - 1 });
        } else if (withQu && trailPath(board.grid, withQu)) {
          syncPath([]);
          syncTyped(withQu);
          playCue({ kind: 'type', index: withQu.length - 1 });
        } else {
          playSound('click_pallo');
          triggerPillShake();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, board.grid, submitCurrent, undoOne, clear, syncPath, syncTyped, playCue, playSound, triggerPillShake]);

  // Cancel desktop click-chain when clicking outside the board
  useEffect(() => {
    const onDocDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || (!pathRef.current.length && !typedRef.current)) return;
      const target = e.target as Node | null;
      if (target && gridRef.current?.parentElement?.contains(target)) return;
      syncPath([]);
      syncTyped('');
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, [syncPath, syncTyped]);

  const centre = (i: number): [number, number] => [((i % 4) + 0.5) * 25, (Math.floor(i / 4) + 0.5) * 25];

  // Requested color language: Grey while tracing, Green for valid/completed, Orange for already found!
  const trailStroke = isNew
    ? 'hsl(var(--tile-correct))'
    : alreadyFound
      ? 'hsl(var(--tile-present))'
      : 'hsl(var(--tile-absent))';

  const svgPoints = useMemo(() => {
    if (shown.length === 0) return '';
    const pts = shown.map(centre);
    if (pointerTip && !typed && draggingRef.current) {
      const last = pts[pts.length - 1];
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

  // Hover preview line on desktop click-chain
  const hoverLine = useMemo(() => {
    if (
      draggingRef.current ||
      headIdx === null ||
      hoverIdx === null ||
      shown.includes(hoverIdx) ||
      !trailAdjacent(headIdx, hoverIdx)
    ) {
      return null;
    }
    const a = centre(headIdx);
    const b = centre(hoverIdx);
    return `${a[0]},${a[1]} ${b[0]},${b[1]}`;
  }, [headIdx, hoverIdx, shown]);

  return (
    <div className="flex flex-col items-center gap-3">
      <VerdictChip chip={chip} />

      {/* Live word pill: neutral grey while building, green when valid, orange when already found */}
      <div
        className={cn(
          'flex h-11 min-w-[11rem] items-center justify-center gap-2 rounded-2xl border-2 px-3.5 transition-all duration-150',
          pillShake && 'row-shake',
          !word
            ? 'border-transparent bg-transparent'
            : isNew
              ? 'scale-[1.03] border-ink bg-kelly text-on-kelly shadow-print-sm'
              : alreadyFound
                ? 'border-ink bg-sun text-on-sun shadow-print-sm'
                : 'border-ink/50 bg-[hsl(var(--tile-absent))] text-[hsl(var(--tile-absent-ink))] shadow-print-sm'
        )}
        aria-live="polite"
      >
        {word ? (
          <>
            <span className="font-display text-2xl font-black uppercase leading-none tracking-wider">
              {word.replace(/qu/g, 'Qu')}
            </span>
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
          <span className="text-center text-xs font-semibold text-ink-soft sm:text-sm">
            {disabled ? '' : (
              <>
                <span className="sm:hidden">Slide across touching letters</span>
                <span className="hidden sm:inline">Type letters + Enter · Click adjacent tiles · or drag</span>
              </>
            )}
          </span>
        )}
      </div>

      <div
        ref={gridRef}
        className="board-paper relative grid aspect-square w-[min(88vw,23.5rem)] touch-none select-none grid-cols-4 gap-2 rounded-2xl border-2 border-ink bg-paper-sunk p-2 shadow-print [-webkit-touch-callout:none]"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={() => setHoverIdx(null)}
        onContextMenu={(e) => {
          if (pathRef.current.length > 0 || typedRef.current) {
            e.preventDefault();
            undoOne();
          }
        }}
        role="grid"
        aria-label="Letter grid. Slide on mobile, or type, click adjacent tiles, or drag on desktop."
      >
        {/* Trail connector line */}
        {(svgPoints || hoverLine) && (
          <svg
            className="pointer-events-none absolute inset-2 z-10 overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
          >
            {hoverLine && (
              <polyline
                points={hoverLine}
                fill="none"
                stroke="hsl(var(--tile-absent) / 0.55)"
                strokeDasharray="3 3"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                style={{ strokeWidth: 5 }}
              />
            )}
            {svgPoints && (shown.length > 1 || (pointerTip && draggingRef.current)) && (
              <>
                <polyline
                  points={svgPoints}
                  fill="none"
                  stroke="hsl(var(--ink) / 0.25)"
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
                  style={{ strokeWidth: 8, opacity: 0.92 }}
                />
              </>
            )}
          </svg>
        )}

        {board.grid.map((ch, i) => {
          const orderIdx = shown.indexOf(i);
          const on = orderIdx >= 0;
          const isHead = on && orderIdx === shown.length - 1;
          const isReachable =
            isClickChaining && !on && headIdx !== null && trailAdjacent(headIdx, i);
          const isFlashed = Boolean(!on && flash?.cells.includes(i));
          const flashTone = isFlashed ? flash?.tone : null;

          const tileState = on
            ? isNew
              ? 'correct'
              : alreadyFound
                ? 'present'
                : 'absent'
            : flashTone === 'good'
              ? 'correct'
              : flashTone === 'repeat'
                ? 'present'
                : undefined;

          return (
            <div
              key={i}
              ref={(el) => {
                cellElsRef.current[i] = el;
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') setHoverIdx(i);
              }}
              role="gridcell"
              data-filled="true"
              data-state={tileState}
              className={cn(
                'tile relative z-20 h-full w-full cursor-pointer rounded-xl text-[clamp(1.8rem,9vw,2.6rem)] transition-[transform,background-color,border-color,box-shadow] duration-100',
                on && !isHead && 'scale-[0.94]',
                isHead && 'scale-[1.04] ring-2 ring-ink shadow-print-sm',
                isReachable && hoverIdx === i && '-translate-y-0.5 ring-2 ring-ink/40',
                flashTone === 'good' && 'scale-[1.05]',
                flashTone === 'bad' && 'row-shake !border-tomato !bg-tomato/25'
              )}
            >
              {ch === 'qu' ? 'Qu' : ch}
              {on && (
                <span className="numeral pointer-events-none absolute right-1.5 top-0.5 text-[0.62rem] font-black opacity-80">
                  {orderIdx + 1}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop/tap chain controls whenever a word is built via click-to-chain or keyboard */}
      {isClickChaining && (
        <div className="grid w-full max-w-[23.5rem] grid-cols-[1fr_1fr_1.6fr] gap-2">
          <button
            type="button"
            onClick={clear}
            disabled={disabled}
            className="btn-bubble h-11 bg-card text-xs font-extrabold text-ink"
            aria-label="Clear word (Esc)"
          >
            <X className="h-4 w-4" /> Clear
          </button>
          <button
            type="button"
            onClick={undoOne}
            disabled={disabled}
            className="btn-bubble h-11 bg-card text-xs font-extrabold text-ink"
            aria-label="Undo last letter (Backspace)"
          >
            <Delete className="h-4 w-4" /> Undo
          </button>
          <button
            type="button"
            onClick={submitCurrent}
            disabled={disabled || word.length < 3}
            className={cn(
              'btn-bubble h-11 px-3 text-sm font-black',
              isNew
                ? 'bg-kelly text-on-kelly'
                : alreadyFound
                  ? 'bg-sun text-on-sun'
                  : 'bg-ink text-paper'
            )}
          >
            <CornerDownLeft className="h-4 w-4" />
            {isNew ? `+${wordPoints(word.length)}` : 'Submit'}
          </button>
        </div>
      )}

      <FoundList words={found} team={team} className="mt-1 max-w-md" />
    </div>
  );
}
