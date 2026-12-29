'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { pieceCells, spliceRuns, type SpliceBoard as SpliceBoardT, type SplicePiece } from '@/lib/play/engine';
import { wordPoints } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

import { FoundList, useVerdict, VerdictChip, type BoardProps } from './board-kit';

type GhostState = {
  id: number;
  x: number;
  y: number;
  ok: boolean;
  /** Preview of what dropping here creates: 'new' (unfound valid word), 'repeat' (already-found word), or 'none'. */
  preview: 'new' | 'repeat' | 'none';
  previewPts?: number;
};

/**
 * Splice: drag blocks around the tray. Any across or down run of 3+ letters scores the moment it forms.
 *   - Brand-new approved words burst in vivid kelly green (+pts)
 *   - Already-found words stay highlighted in a distinct amber/sun claimed color (never green again!)
 *   - Silky 60/120fps direct-DOM GPU dragging with synchronous `ghostRef` & nearest-free-slot snapping
 */
export function SpliceBoard({ board, found, team, dict, disabled, onWord }: BoardProps<SpliceBoardT>) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const { chip, show } = useVerdict();
  const [pieces, setPieces] = useState<SplicePiece[]>(board.pieces);
  const piecesRef = useRef<SplicePiece[]>(board.pieces);
  const [heldId, setHeldId] = useState<number | null>(null);
  const [ghost, setGhost] = useState<GhostState | null>(null);
  const [freshWords, setFreshWords] = useState<Set<string>>(() => new Set());

  const trayRef = useRef<HTMLDivElement>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const pieceElsRef = useRef<Map<number, HTMLButtonElement>>(new Map());
  const dragRef = useRef<{
    id: number;
    dx: number;
    dy: number;
    sx: number;
    sy: number;
    lastOx: number;
    lastOy: number;
    moved: boolean;
  } | null>(null);
  const ghostRef = useRef<GhostState | null>(null);
  const justDroppedRef = useRef<{ id: number; resX: number; resY: number } | null>(null);
  const dropCleanupTimerRef = useRef<number | null>(null);
  const sentRef = useRef(new Set<string>());
  const freshTimersRef = useRef<Map<string, number>>(new Map());

  const foundSet = useMemo(() => new Set(found), [found]);
  const teamSet = useMemo(() => new Set(team), [team]);

  useEffect(() => {
    piecesRef.current = pieces;
  }, [pieces]);

  useEffect(() => {
    const timers = freshTimersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      if (dropCleanupTimerRef.current) window.clearTimeout(dropCleanupTimerRef.current);
    };
  }, []);

  // FLIP settle animation after a valid drop: start at the exact release position and glide smoothly into the snapped cell!
  useLayoutEffect(() => {
    const jd = justDroppedRef.current;
    if (!jd) return;
    justDroppedRef.current = null;
    const el = pieceElsRef.current.get(jd.id);
    if (!el) return;
    el.style.transition = 'none';
    el.style.transform = `translate3d(${jd.resX}px, ${jd.resY}px, 0) scale(1.06) rotate(-1deg)`;
    // Force reflow so the browser registers the starting frame before transitioning to rest.
    el.getBoundingClientRect();
    el.style.transition = 'transform 190ms cubic-bezier(0.22, 1.22, 0.36, 1)';
    el.style.transform = 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)';
    if (dropCleanupTimerRef.current) window.clearTimeout(dropCleanupTimerRef.current);
    dropCleanupTimerRef.current = window.setTimeout(() => {
      const target = pieceElsRef.current.get(jd.id);
      if (target) {
        target.style.transition = '';
        target.style.transform = '';
      }
    }, 220);
  }, [pieces]);

  const flashFreshWord = useCallback((w: string) => {
    setFreshWords((prev) => {
      const next = new Set(prev);
      next.add(w);
      return next;
    });
    const old = freshTimersRef.current.get(w);
    if (old) window.clearTimeout(old);
    const t = window.setTimeout(() => {
      freshTimersRef.current.delete(w);
      setFreshWords((prev) => {
        if (!prev.has(w)) return prev;
        const next = new Set(prev);
        next.delete(w);
        return next;
      });
    }, 900);
    freshTimersRef.current.set(w, t);
  }, []);

  const runs = useMemo(() => spliceRuns(board, pieces), [board, pieces]);

  // Separate cells into brand-new approved words (kelly green) vs already-found words (distinct amber/sun)!
  const { freshCells, claimedCells } = useMemo(() => {
    const fresh = new Set<string>();
    const claimed = new Set<string>();
    if (!dict) return { freshCells: fresh, claimedCells: claimed };
    for (const r of runs) {
      if (!dict.has(r.word)) continue;
      const isAlready = foundSet.has(r.word) || teamSet.has(r.word);
      if (freshWords.has(r.word) || !isAlready) {
        r.cells.forEach((c) => fresh.add(c));
      } else {
        r.cells.forEach((c) => claimed.add(c));
      }
    }
    return { freshCells: fresh, claimedCells: claimed };
  }, [runs, dict, foundSet, teamSet, freshWords]);

  // Score newly formed words immediately.
  useEffect(() => {
    if (disabled || !dict) return;
    for (const r of runs) {
      if (!dict.has(r.word) || foundSet.has(r.word) || teamSet.has(r.word) || sentRef.current.has(r.word)) continue;
      sentRef.current.add(r.word);
      flashFreshWord(r.word);
      void onWord(r.word).then((v) => {
        if (v === 'ok' || v === 'teammate') show(r.word, v);
      });
    }
  }, [runs, dict, foundSet, teamSet, disabled, onWord, show, flashFreshWord]);

  const fitsOn = useCallback(
    (all: SplicePiece[], p: SplicePiece, x: number, y: number) => {
      const occ = new Set<string>();
      for (const other of all) {
        if (other.id !== p.id) {
          for (const [cx, cy] of pieceCells(other)) occ.add(`${cx},${cy}`);
        }
      }
      return pieceCells({ ...p, x, y }).every(
        ([cx, cy]) => cx >= 0 && cy >= 0 && cx < board.cols && cy < board.rows && !occ.has(`${cx},${cy}`)
      );
    },
    [board.cols, board.rows]
  );

  /** Snap smoothly to the exact target cell, or the closest valid free neighbor within 1 cell. */
  const findBestDrop = useCallback(
    (all: SplicePiece[], p: SplicePiece, fx: number, fy: number): { x: number; y: number; ok: boolean } => {
      const w = p.letters.length === 2 && p.dir === 'h' ? 2 : 1;
      const h = p.letters.length === 2 && p.dir === 'v' ? 2 : 1;
      const clampedX = Math.min(board.cols - w, Math.max(0, Math.round(fx)));
      const clampedY = Math.min(board.rows - h, Math.max(0, Math.round(fy)));
      if (fitsOn(all, p, clampedX, clampedY)) {
        return { x: clampedX, y: clampedY, ok: true };
      }
      let best: { x: number; y: number; d: number } | null = null;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = clampedX + dx;
          const ny = clampedY + dy;
          if (nx < 0 || ny < 0 || nx > board.cols - w || ny > board.rows - h) continue;
          if (!fitsOn(all, p, nx, ny)) continue;
          const d = Math.hypot(nx - fx, ny - fy);
          if (!best || d < best.d) best = { x: nx, y: ny, d };
        }
      }
      if (best) return { x: best.x, y: best.y, ok: true };
      return { x: clampedX, y: clampedY, ok: false };
    },
    [board.cols, board.rows, fitsOn]
  );

  /** Evaluate whether placing `p` at `(x, y)` forms a brand-new word or only already-found words. */
  const previewDrop = useCallback(
    (all: SplicePiece[], p: SplicePiece, x: number, y: number): { preview: 'new' | 'repeat' | 'none'; previewPts?: number } => {
      if (!dict) return { preview: 'none' };
      const hypothetical = all.map((q) => (q.id === p.id ? { ...q, x, y } : q));
      const nextRuns = spliceRuns(board, hypothetical);
      const touchedCells = new Set(pieceCells({ ...p, x, y }).map(([cx, cy]) => `${cx},${cy}`));
      let bestNewPts = 0;
      let hitRepeat = false;
      for (const r of nextRuns) {
        if (!dict.has(r.word)) continue;
        if (!r.cells.some((c) => touchedCells.has(c))) continue;
        if (foundSet.has(r.word) || teamSet.has(r.word)) {
          hitRepeat = true;
        } else {
          bestNewPts = Math.max(bestNewPts, wordPoints(r.word.length));
        }
      }
      if (bestNewPts > 0) return { preview: 'new', previewPts: bestNewPts };
      if (hitRepeat) return { preview: 'repeat' };
      return { preview: 'none' };
    },
    [board, dict, foundSet, teamSet]
  );

  const commitMove = useCallback(
    (id: number, x: number, y: number) => {
      const cur = piecesRef.current;
      const p = cur.find((q) => q.id === id);
      if (!p || !fitsOn(cur, p, x, y)) return false;
      const changed = p.x !== x || p.y !== y;
      const next = cur.map((q) => (q.id === id ? { ...q, x, y } : q));
      piecesRef.current = next;
      setPieces(next);
      if (changed) {
        playSound('tap');
        triggerHaptic('light');
      }
      return true;
    },
    [fitsOn, playSound, triggerHaptic]
  );

  const cellFromPoint = (clientX: number, clientY: number) => {
    const r = rectRef.current ?? trayRef.current!.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * board.cols,
      y: ((clientY - r.top) / r.height) * board.rows,
    };
  };

  const resetElTransform = (id: number) => {
    const el = pieceElsRef.current.get(id);
    if (el) el.style.transform = '';
  };

  const onPieceDown = (e: React.PointerEvent<HTMLButtonElement>, p: SplicePiece) => {
    if (disabled) return;
    e.stopPropagation();
    e.preventDefault();
    rectRef.current = trayRef.current?.getBoundingClientRect() ?? null;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    const c = cellFromPoint(e.clientX, e.clientY);
    dragRef.current = {
      id: p.id,
      dx: c.x - p.x,
      dy: c.y - p.y,
      sx: e.clientX,
      sy: e.clientY,
      lastOx: 0,
      lastOy: 0,
      moved: false,
    };
    ghostRef.current = null;
    setHeldId(p.id);
    e.currentTarget.style.transition = 'none';
    e.currentTarget.style.transform = 'translate3d(0px, -6px, 0) scale(1.08) rotate(-1.5deg)';
    playCue({ kind: 'cursor' });
    triggerHaptic('light');
  };

  const onPieceMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    e.preventDefault();
    const ox = e.clientX - d.sx;
    const oy = e.clientY - d.sy;
    d.lastOx = ox;
    d.lastOy = oy;
    const el = pieceElsRef.current.get(d.id);
    if (el) {
      el.style.transform = `translate3d(${ox}px, ${oy - 6}px, 0) scale(1.08) rotate(-1.5deg)`;
    }
    if (!d.moved && Math.hypot(ox, oy) < 4) return;
    d.moved = true;

    const c = cellFromPoint(e.clientX, e.clientY);
    const cur = piecesRef.current;
    const p = cur.find((q) => q.id === d.id);
    if (!p) return;

    const drop = findBestDrop(cur, p, c.x - d.dx, c.y - d.dy);
    const prevGhost = ghostRef.current;
    if (prevGhost && prevGhost.id === d.id && prevGhost.x === drop.x && prevGhost.y === drop.y && prevGhost.ok === drop.ok) {
      return;
    }
    const prevMeta = drop.ok ? previewDrop(cur, p, drop.x, drop.y) : { preview: 'none' as const };
    const nextGhost: GhostState = { id: d.id, x: drop.x, y: drop.y, ok: drop.ok, ...prevMeta };
    ghostRef.current = nextGhost;
    setGhost(nextGhost);
  };

  const onPieceUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    const g = ghostRef.current;
    dragRef.current = null;
    ghostRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    setHeldId(null);
    setGhost(null);
    if (!d) return;

    const oldPiece = piecesRef.current.find((q) => q.id === d.id);
    const rect = rectRef.current ?? trayRef.current?.getBoundingClientRect() ?? null;

    // Valid drop: compute exact residual pixel offset and let useLayoutEffect smoothly settle the block from release point into the destination!
    if (d.moved && g?.ok && oldPiece && rect && (g.x !== oldPiece.x || g.y !== oldPiece.y)) {
      const cellW = rect.width / board.cols;
      const cellH = rect.height / board.rows;
      justDroppedRef.current = {
        id: d.id,
        resX: d.lastOx - (g.x - oldPiece.x) * cellW,
        resY: d.lastOy - 6 - (g.y - oldPiece.y) * cellH,
      };
      commitMove(d.id, g.x, g.y);
      return;
    }

    // Invalid drop or tap in place: smoothly glide back from wherever the finger let go to its home slot!
    const el = pieceElsRef.current.get(d.id);
    if (el) {
      el.style.transition = 'transform 220ms cubic-bezier(0.22, 1.12, 0.36, 1)';
      window.requestAnimationFrame(() => {
        el.style.transform = 'translate3d(0px, 0px, 0) scale(1) rotate(0deg)';
      });
      if (dropCleanupTimerRef.current) window.clearTimeout(dropCleanupTimerRef.current);
      dropCleanupTimerRef.current = window.setTimeout(() => {
        const target = pieceElsRef.current.get(d.id);
        if (target) {
          target.style.transition = '';
          target.style.transform = '';
        }
      }, 240);
    } else {
      resetElTransform(d.id);
    }
    if (d.moved && !g?.ok) {
      playCue({ kind: 'invalid' });
    }
  };

  const onPieceKey = (e: React.KeyboardEvent, p: SplicePiece) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const s = step[e.key];
    if (!s || disabled) return;
    e.preventDefault();
    for (let k = 1; k < Math.max(board.cols, board.rows); k++) {
      if (commitMove(p.id, p.x + s[0] * k, p.y + s[1] * k)) return;
    }
    playCue({ kind: 'invalid' });
  };

  const pct = (n: number, of: number) => `${(n / of) * 100}%`;

  return (
    <div className="flex flex-col items-center gap-2.5">
      <VerdictChip chip={chip} />

      <div
        ref={trayRef}
        className="board-paper relative w-[min(92vw,26rem)] touch-none select-none rounded-2xl border-2 border-ink bg-paper-sunk shadow-print [-webkit-touch-callout:none]"
        style={{ aspectRatio: `${board.cols} / ${board.rows}` }}
        role="application"
        aria-label="Letter tray. Drag blocks or tab to a block and use arrow keys to move it."
      >
        {/* Cell guides */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[14px]"
          aria-hidden
          style={{
            backgroundImage:
              'linear-gradient(hsl(var(--ink) / 0.1) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--ink) / 0.1) 1px, transparent 1px)',
            backgroundSize: `${100 / board.cols}% ${100 / board.rows}%`,
          }}
        />

        {/* Drop target ghost with live new-word vs already-found preview */}
        {ghost && (() => {
          const p = pieces.find((q) => q.id === ghost.id);
          if (!p) return null;
          const w = p.letters.length === 2 && p.dir === 'h' ? 2 : 1;
          const h = p.letters.length === 2 && p.dir === 'v' ? 2 : 1;
          return (
            <div
              className={cn(
                'pointer-events-none absolute z-10 flex items-center justify-center rounded-xl border-2 border-dashed transition-[left,top,background-color,border-color] duration-75',
                !ghost.ok
                  ? 'border-tomato bg-tomato/15'
                  : ghost.preview === 'new'
                    ? 'border-kelly bg-kelly/25 shadow-[0_0_12px_hsl(var(--kelly)/0.45)]'
                    : ghost.preview === 'repeat'
                      ? 'border-sun bg-sun/25'
                      : 'border-cobalt bg-cobalt/15'
              )}
              style={{
                left: pct(ghost.x, board.cols),
                top: pct(ghost.y, board.rows),
                width: pct(w, board.cols),
                height: pct(h, board.rows),
              }}
            >
              {ghost.ok && ghost.preview === 'new' && ghost.previewPts && (
                <span className="numeral rounded-full border border-ink bg-kelly px-1.5 py-0.5 text-[0.65rem] font-black text-on-kelly shadow-sm">
                  +{ghost.previewPts}
                </span>
              )}
            </div>
          );
        })()}

        {pieces.map((p) => {
          const w = p.letters.length === 2 && p.dir === 'h' ? 2 : 1;
          const h = p.letters.length === 2 && p.dir === 'v' ? 2 : 1;
          const cells = pieceCells(p);
          const isHeld = heldId === p.id;
          return (
            <button
              key={p.id}
              ref={(el) => {
                if (el) pieceElsRef.current.set(p.id, el);
                else pieceElsRef.current.delete(p.id);
              }}
              type="button"
              onPointerDown={(e) => onPieceDown(e, p)}
              onPointerMove={onPieceMove}
              onPointerUp={onPieceUp}
              onPointerCancel={onPieceUp}
              onKeyDown={(e) => onPieceKey(e, p)}
              aria-label={`Block ${p.letters.toUpperCase()}${p.letters.length === 2 ? (p.dir === 'h' ? ', across' : ', down') : ''}, column ${p.x + 1}, row ${p.y + 1}`}
              className={cn(
                'absolute flex touch-none p-[2px] focus-visible:z-10',
                h === 2 ? 'flex-col' : 'flex-row',
                isHeld ? 'z-30 cursor-grabbing will-change-transform' : 'z-20 cursor-grab'
              )}
              style={{
                left: pct(p.x, board.cols),
                top: pct(p.y, board.rows),
                width: pct(w, board.cols),
                height: pct(h, board.rows),
              }}
            >
              <span
                className={cn(
                  'flex h-full w-full overflow-hidden rounded-lg border-2 border-ink transition-shadow duration-150',
                  h === 2 ? 'flex-col' : 'flex-row',
                  isHeld ? 'shadow-[6px_12px_0_var(--shadow-ink)]' : 'shadow-[2px_3px_0_var(--shadow-ink)]'
                )}
              >
                {cells.map(([cx, cy, ch], k) => {
                  const key = `${cx},${cy}`;
                  const isFresh = !isHeld && freshCells.has(key);
                  const isClaimed = !isHeld && !isFresh && claimedCells.has(key);
                  return (
                    <span
                      key={k}
                      className={cn(
                        'relative grid flex-1 place-items-center font-display text-[clamp(1rem,5vw,1.45rem)] font-black uppercase transition-colors duration-200',
                        isFresh
                          ? 'animate-[tile-boing_300ms_ease-out] bg-kelly text-on-kelly'
                          : isClaimed
                            ? 'bg-sun/35 text-ink dark:bg-sun/25'
                            : 'bg-card text-ink',
                        k === 1 && (h === 2 ? 'border-t-[1.5px] border-ink/40' : 'border-l-[1.5px] border-ink/40')
                      )}
                    >
                      {ch}
                      {isClaimed && (
                        <Check className="pointer-events-none absolute right-0.5 top-0.5 h-2.5 w-2.5 text-[hsl(var(--sun-text))]" strokeWidth={3.5} aria-hidden />
                      )}
                    </span>
                  );
                })}
              </span>
            </button>
          );
        })}
      </div>

      {/* Clear color legend so players immediately understand green = new, amber = already found */}
      <div className="flex flex-wrap items-center justify-center gap-3 text-[0.72rem] font-bold text-ink-soft">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-ink bg-kelly" aria-hidden /> New word
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-ink bg-sun/45" aria-hidden /> Already found
        </span>
      </div>

      <FoundList words={found} team={team} className="mt-1 max-w-md" />
    </div>
  );
}
