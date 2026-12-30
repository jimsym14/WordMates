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

const TILE_CENTRE = (i: number): [number, number] => [((i % 4) + 0.5) * 25, (Math.floor(i / 4) + 0.5) * 25];

/**
 * Trail — ultra-responsive sliding word grid:
 * - Zero per-pixel React re-renders: live rubber-band SVG line updates directly via DOM refs.
 * - Anti-stick guarantees: tracks `activePointerIdRef`, cancels cleanly on window blur / visibilitychange,
 *   and always releases pointer capture safely on up/cancel.
 * - Instant color output (no slow background-color transition):
 *   Cobalt while building → Kelly Green the instant a valid new word forms (+ haptic pulse!) → Sun/Amber if already found.
 * - Desktop supports direct keyboard typing, click-to-chain, and hold-and-drag seamlessly.
 */
export function TrailBoard({ board, found, team, dict, disabled, onWord }: BoardProps<TrailBoardT>) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const { chip, show } = useVerdict();

  const [path, setPath] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pillShake, setPillShake] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [flash, setFlash] = useState<{ cells: number[]; tone: 'good' | 'repeat' | 'bad'; id: number } | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);
  const cellElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const cellGeomsRef = useRef<(CellGeom | null)[]>([]);
  const gridRectRef = useRef<DOMRect | null>(null);
  const lineShadowRef = useRef<SVGPolylineElement>(null);
  const lineMainRef = useRef<SVGPolylineElement>(null);

  const pathRef = useRef<number[]>([]);
  const typedRef = useRef('');
  const draggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const dragPointerTypeRef = useRef<string>('touch');
  const startCellRef = useRef<number | null>(null);
  const startPtRef = useRef<[number, number] | null>(null);
  const draggedMultiRef = useRef(false);
  const lastPtRef = useRef<[number, number] | null>(null);
  const lastValidWordRef = useRef<string>('');
  const flashTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const foundSet = useMemo(() => new Set(found), [found]);
  const teamSet = useMemo(() => new Set(team), [team]);

  const shown = useMemo(() => (typed ? (trailPath(board.grid, typed) ?? []) : path), [typed, board.grid, path]);
  const word = typed || path.map((i) => board.grid[i]).join('');
  const known = word.length >= 3 && Boolean(dict?.has(word));
  const alreadyFound = known && (foundSet.has(word) || teamSet.has(word));
  const isNew = known && !alreadyFound;

  const headIdx = shown.length > 0 ? shown[shown.length - 1] : null;
  const isClickChaining = !isDragging && (path.length > 0 || typed.length > 0);

  // Instant vibrant color language: Cobalt (building) → Green (valid new) → Amber (already found)
  const strokeColorFor = useCallback(
    (cells: number[]): string => {
      if (cells.length < 3 || !dict) return 'hsl(var(--cobalt))';
      const w = cells.map((i) => board.grid[i]).join('');
      if (!dict.has(w)) return 'hsl(var(--cobalt))';
      if (foundSet.has(w) || teamSet.has(w)) return 'hsl(var(--sun))';
      return 'hsl(var(--kelly))';
    },
    [board.grid, dict, foundSet, teamSet]
  );

  const writeSvgLine = useCallback(
    (cells: number[], tip: [number, number] | null) => {
      const sh = lineShadowRef.current;
      const mn = lineMainRef.current;
      if (!sh || !mn) return;
      if (cells.length === 0 || (cells.length === 1 && !tip)) {
        sh.setAttribute('points', '');
        mn.setAttribute('points', '');
        return;
      }
      const pts = cells.map(TILE_CENTRE);
      if (tip && draggingRef.current) {
        const last = pts[pts.length - 1];
        const dx = tip[0] - last[0];
        const dy = tip[1] - last[1];
        const d = Math.hypot(dx, dy);
        if (d > 3) {
          const cap = Math.min(d, 17);
          pts.push([last[0] + (dx / d) * cap, last[1] + (dy / d) * cap]);
        }
      }
      const str = pts.map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`).join(' ');
      sh.setAttribute('points', str);
      mn.setAttribute('points', str);
      mn.setAttribute('stroke', strokeColorFor(cells));
    },
    [strokeColorFor]
  );

  // Keep SVG line synchronized whenever `shown` or status changes (e.g. click-to-chain / keyboard typing).
  useEffect(() => {
    if (!draggingRef.current) {
      writeSvgLine(shown, null);
    } else {
      const mn = lineMainRef.current;
      if (mn) mn.setAttribute('stroke', strokeColorFor(shown));
    }
  }, [shown, writeSvgLine, strokeColorFor]);

  // Subtle celebratory haptic pop the very moment a traced path becomes a brand-new valid word!
  useEffect(() => {
    if (isNew && word !== lastValidWordRef.current) {
      lastValidWordRef.current = word;
      if (draggingRef.current) triggerHaptic('light');
    } else if (!isNew) {
      lastValidWordRef.current = '';
    }
  }, [isNew, word, triggerHaptic]);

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
    flashTimerRef.current = window.setTimeout(() => setFlash(null), tone === 'good' ? 360 : 250);
  }, []);

  const measureGrid = useCallback(() => {
    gridRectRef.current = gridRef.current?.getBoundingClientRect() ?? null;
    cellGeomsRef.current = Array.from({ length: 16 }, (_, i) => {
      const el = cellElsRef.current[i];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
    });
  }, []);

  const hitStartCell = useCallback((x: number, y: number): number | null => {
    let best: number | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < 16; i++) {
      const g = cellGeomsRef.current[i];
      if (!g) continue;
      if (Math.abs(x - g.cx) <= g.w * 0.58 && Math.abs(y - g.cy) <= g.h * 0.58) {
        const d = Math.hypot(x - g.cx, y - g.cy);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
    }
    return best;
  }, []);

  const hitDragNeighbor = useCallback((x: number, y: number, prevCell: number): number | null => {
    const prevGeom = cellGeomsRef.current[prevCell];
    if (!prevGeom || prevGeom.w <= 0) return null;

    const cur = pathRef.current;
    const prevPrev = cur.length >= 2 ? cur[cur.length - 2] : null;
    const vx = x - prevGeom.cx;
    const vy = y - prevGeom.cy;
    const vLen = Math.hypot(vx, vy);
    if (vLen < prevGeom.w * 0.28) return null;

    const angleRatio = vLen > 0 ? Math.min(Math.abs(vx), Math.abs(vy)) / Math.max(Math.abs(vx), Math.abs(vy), 0.001) : 0;
    const steeringDiagonal = angleRatio > 0.44;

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
        if (norm <= 0.45 && norm < bestNorm) {
          bestNorm = norm;
          best = i;
        }
        continue;
      }

      const isDiag = Math.floor(prevCell / 4) !== Math.floor(i / 4) && (prevCell % 4) !== (i % 4);
      const limit = isDiag ? 0.45 : steeringDiagonal ? 0.37 : 0.50;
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
        const next = cur.slice(0, -1);
        syncPath(next);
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
        if (len > 4) {
          const steps = Math.min(36, Math.ceil(len / 4));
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
      writeSvgLine([], null);
      if (!p) {
        show(w, 'not_word');
      } else {
        void finish(w, p);
      }
      return;
    }
    const committed = pathRef.current;
    syncPath([]);
    writeSvgLine([], null);
    if (!committed.length) return;
    const w = committed.map((i) => board.grid[i]).join('');
    void finish(w, committed);
  }, [board.grid, finish, show, syncPath, syncTyped, writeSvgLine]);

  const clear = useCallback(() => {
    if (!pathRef.current.length && !typedRef.current) return;
    playCue({ kind: 'erase' });
    syncPath([]);
    syncTyped('');
    writeSvgLine([], null);
  }, [playCue, syncPath, syncTyped, writeSvgLine]);

  const undoOne = useCallback(() => {
    if (typedRef.current) {
      playCue({ kind: 'erase' });
      const cur = typedRef.current;
      syncTyped(cur.endsWith('qu') ? cur.slice(0, -2) : cur.slice(0, -1));
      return;
    }
    if (pathRef.current.length > 0) {
      playCue({ kind: 'erase' });
      syncPath(pathRef.current.slice(0, -1));
    }
  }, [playCue, syncPath, syncTyped]);

  const resetActiveDrag = useCallback(() => {
    draggingRef.current = false;
    setIsDragging(false);
    activePointerIdRef.current = null;
    startCellRef.current = null;
    startPtRef.current = null;
    lastPtRef.current = null;
    draggedMultiRef.current = false;
    syncPath([]);
    writeSvgLine([], null);
  }, [syncPath, writeSvgLine]);

  // Anti-stick safety: cleanly release any active drag if iOS interrupts with a notification/tab switch.
  useEffect(() => {
    const onBlur = () => {
      if (draggingRef.current) resetActiveDrag();
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden' && draggingRef.current) resetActiveDrag();
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [resetActiveDrag]);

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
      if (cur.length >= 2 && cur[cur.length - 2] === cell) {
        syncPath(cur.slice(0, -1));
        playCue({ kind: 'erase' });
        return;
      }
      if (!cur.includes(cell) && trailAdjacent(last, cell)) {
        const next = [...cur, cell];
        syncPath(next);
        playCue({ kind: 'type', index: next.length - 1 });
        return;
      }
      syncPath([cell]);
      playCue({ kind: 'type', index: 0 });
    },
    [board.grid, playCue, show, submitCurrent, syncPath, syncTyped, triggerPillShake]
  );

  const onDown = (e: React.PointerEvent) => {
    if (disabled || e.button === 2) return;
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    measureGrid();
    const c = hitStartCell(e.clientX, e.clientY);
    if (c === null) return;

    activePointerIdRef.current = e.pointerId;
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
      draggingRef.current = true;
      setIsDragging(true);
      return;
    }

    // Touch / pen: instant 0ms drag start + immediate live line draw
    syncTyped('');
    draggingRef.current = true;
    setIsDragging(true);
    syncPath([c]);
    writeSvgLine([c], toSvgCoord(e.clientX, e.clientY));
    playCue({ kind: 'type', index: 0 });
    triggerHaptic('light');
  };

  const onMove = (e: React.PointerEvent) => {
    if (!draggingRef.current || e.pointerId !== activePointerIdRef.current) return;
    e.preventDefault();

    if (dragPointerTypeRef.current === 'mouse' && !draggedMultiRef.current) {
      const sp = startPtRef.current;
      const sc = startCellRef.current;
      if (sp && sc !== null && Math.hypot(e.clientX - sp[0], e.clientY - sp[1]) >= 9) {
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
    // Zero-re-render direct DOM SVG rubber band update
    writeSvgLine(pathRef.current, toSvgCoord(e.clientX, e.clientY));
  };

  const onUp = (e: React.PointerEvent) => {
    if (!draggingRef.current || e.pointerId !== activePointerIdRef.current) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    draggingRef.current = false;
    setIsDragging(false);
    activePointerIdRef.current = null;
    const isMouse = dragPointerTypeRef.current === 'mouse';
    const sc = startCellRef.current;
    const wasDrag = draggedMultiRef.current;
    startCellRef.current = null;
    startPtRef.current = null;
    lastPtRef.current = null;
    writeSvgLine([], null);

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
        const base = typedRef.current || pathRef.current.map((i) => board.grid[i]).join('');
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

  const hoverLine = useMemo(() => {
    if (
      isDragging ||
      headIdx === null ||
      hoverIdx === null ||
      shown.includes(hoverIdx) ||
      !trailAdjacent(headIdx, hoverIdx)
    ) {
      return null;
    }
    const a = TILE_CENTRE(headIdx);
    const b = TILE_CENTRE(hoverIdx);
    return `${a[0]},${a[1]} ${b[0]},${b[1]}`;
  }, [isDragging, headIdx, hoverIdx, shown]);

  return (
    <div className="flex flex-col items-center gap-3">
      <VerdictChip chip={chip} />

      {/* Live word pill: instant cobalt while building, vivid green on valid new, amber on already found */}
      <div
        className={cn(
          'flex h-11 min-w-[11rem] items-center justify-center gap-2 rounded-2xl border-2 px-3.5 transition-transform duration-100',
          pillShake && 'row-shake',
          !word
            ? 'border-transparent bg-transparent'
            : isNew
              ? 'scale-[1.04] border-ink bg-kelly text-on-kelly shadow-print-sm'
              : alreadyFound
                ? 'border-ink bg-sun text-on-sun shadow-print-sm'
                : 'border-ink bg-cobalt text-on-cobalt shadow-print-sm'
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
        className="board-paper relative grid aspect-square w-[min(88vw,23.5rem)] touch-none select-none grid-cols-4 gap-2.5 rounded-2xl border-2 border-ink bg-paper-sunk p-2 shadow-print [-webkit-touch-callout:none]"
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
        {/* Trail connector SVG (updated directly via refs for silky zero-jank dragging) */}
        <svg
          className="pointer-events-none absolute inset-2 z-[15] overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          {hoverLine && (
            <polyline
              points={hoverLine}
              fill="none"
              stroke="hsl(var(--cobalt) / 0.45)"
              strokeDasharray="3 3"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              style={{ strokeWidth: 5 }}
            />
          )}
          <polyline
            ref={lineShadowRef}
            points=""
            fill="none"
            stroke="hsl(var(--ink) / 0.25)"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: 14 }}
          />
          <polyline
            ref={lineMainRef}
            points=""
            fill="none"
            stroke="hsl(var(--cobalt))"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: 9, opacity: 0.95 }}
          />
        </svg>

        {board.grid.map((ch, i) => {
          const orderIdx = shown.indexOf(i);
          const on = orderIdx >= 0;
          const isHead = on && orderIdx === shown.length - 1;
          const isReachable =
            isClickChaining && !on && headIdx !== null && trailAdjacent(headIdx, i);
          const isFlashed = Boolean(!on && flash?.cells.includes(i));
          const flashTone = isFlashed ? flash?.tone : null;

          // Instant color feedback — zero lag!
          const colorCls = on
            ? isNew
              ? '!border-ink !bg-kelly !text-on-kelly'
              : alreadyFound
                ? '!border-ink !bg-sun !text-on-sun'
                : '!border-ink !bg-cobalt !text-on-cobalt'
            : flashTone === 'good'
              ? '!border-ink !bg-kelly !text-on-kelly'
              : flashTone === 'repeat'
                ? '!border-ink !bg-sun !text-on-sun'
                : flashTone === 'bad'
                  ? 'row-shake !border-tomato !bg-tomato/25'
                  : '';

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
              className={cn(
                'tile relative z-20 h-full w-full cursor-pointer rounded-xl text-[clamp(1.8rem,9vw,2.6rem)] transition-transform duration-75',
                colorCls,
                on && !isHead && 'scale-[0.94]',
                isHead && 'scale-[1.05] ring-2 ring-ink shadow-print-sm',
                isReachable && hoverIdx === i && '-translate-y-0.5 ring-2 ring-cobalt/50',
                flashTone === 'good' && 'scale-[1.05]'
              )}
            >
              {ch === 'qu' ? 'Qu' : ch}
              {on && (
                <span className="numeral pointer-events-none absolute right-1.5 top-0.5 text-[0.62rem] font-black opacity-85">
                  {orderIdx + 1}
                </span>
              )}
            </div>
          );
        })}
      </div>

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
                  : 'bg-cobalt text-on-cobalt'
            )}
          >
            <CornerDownLeft className="h-4 w-4" />
            {isNew ? `+${wordPoints(word.length)}` : 'Submit'}
          </button>
        </div>
      )}

      <FoundList words={found} team={team} className="mt-2.5" />
    </div>
  );
}
