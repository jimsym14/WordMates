'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { useSound } from '@/components/sound-provider';
import { pieceCells, spliceRuns, type SplicePiece, type SpliceBoard as SpliceBoardT } from '@/lib/play/engine';
import { cn } from '@/lib/utils';

import { FoundList, useVerdict, VerdictChip, type BoardProps } from './board-kit';

/**
 * Splice: drag blocks around the tray. Any across or down run of three or more
 * letters that makes a word scores the moment it forms.
 * Holding a block lifts it off the tray; it follows the finger and drops into
 * the nearest free spot (or springs back). Without a pointer: Tab to a block,
 * arrow keys slide it.
 */
export function SpliceBoard({ board, found, team, dict, disabled, onWord }: BoardProps<SpliceBoardT>) {
  const { playCue, playSound } = useSound();
  const { chip, show } = useVerdict();
  const [pieces, setPieces] = useState<SplicePiece[]>(board.pieces);
  const [lift, setLift] = useState<{ id: number; ox: number; oy: number } | null>(null);
  const [ghost, setGhost] = useState<{ id: number; x: number; y: number; ok: boolean } | null>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const sent = useRef(new Set<string>());

  const runs = useMemo(() => spliceRuns(board, pieces), [board, pieces]);
  const liveCells = useMemo(() => {
    const s = new Set<string>();
    for (const r of runs) if (dict?.has(r.word)) r.cells.forEach((c) => s.add(c));
    return s;
  }, [runs, dict]);

  // Score new words as soon as they form.
  useEffect(() => {
    if (disabled || !dict) return;
    for (const r of runs) {
      if (!dict.has(r.word) || found.includes(r.word) || team.includes(r.word) || sent.current.has(r.word)) continue;
      sent.current.add(r.word);
      void onWord(r.word).then((v) => {
        if (v === 'ok' || v === 'teammate') show(r.word, v);
      });
    }
  }, [runs, dict, found, team, disabled, onWord, show]);

  const occupied = (except: number) => {
    const s = new Set<string>();
    for (const p of pieces) if (p.id !== except) for (const [x, y] of pieceCells(p)) s.add(`${x},${y}`);
    return s;
  };
  const fits = (p: SplicePiece, x: number, y: number) => {
    const occ = occupied(p.id);
    return pieceCells({ ...p, x, y }).every(([cx, cy]) => cx >= 0 && cy >= 0 && cx < board.cols && cy < board.rows && !occ.has(`${cx},${cy}`));
  };
  const move = (id: number, x: number, y: number) => {
    const p = pieces.find((q) => q.id === id);
    if (!p || !fits(p, x, y)) return false;
    setPieces((ps) => ps.map((q) => (q.id === id ? { ...q, x, y } : q)));
    playSound('tap');
    return true;
  };

  const cellFromPoint = (clientX: number, clientY: number) => {
    const r = trayRef.current!.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * board.cols, y: ((clientY - r.top) / r.height) * board.rows };
  };

  const onPieceDown = (e: React.PointerEvent, p: SplicePiece) => {
    if (disabled) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    const c = cellFromPoint(e.clientX, e.clientY);
    drag.current = { id: p.id, dx: c.x - p.x, dy: c.y - p.y, sx: e.clientX, sy: e.clientY, moved: false };
    setLift({ id: p.id, ox: 0, oy: 0 });
    playCue({ kind: 'cursor' });
  };
  const onPieceMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    setLift({ id: d.id, ox: e.clientX - d.sx, oy: e.clientY - d.sy });
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
    d.moved = true;
    const c = cellFromPoint(e.clientX, e.clientY);
    const x = Math.round(c.x - d.dx);
    const y = Math.round(c.y - d.dy);
    const p = pieces.find((q) => q.id === d.id)!;
    setGhost({ id: d.id, x, y, ok: fits(p, x, y) });
  };
  const onPieceUp = () => {
    const d = drag.current;
    drag.current = null;
    setLift(null);
    if (!d) return;
    if (d.moved && ghost?.ok) move(d.id, ghost.x, ghost.y);
    setGhost(null);
  };

  const onPieceKey = (e: React.KeyboardEvent, p: SplicePiece) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const s = step[e.key];
    if (!s || disabled) return;
    e.preventDefault();
    // Slide past other blocks to the next free spot in that direction.
    for (let k = 1; k < Math.max(board.cols, board.rows); k++) if (move(p.id, p.x + s[0] * k, p.y + s[1] * k)) return;
    playCue({ kind: 'invalid' });
  };

  const pct = (n: number, of: number) => `${(n / of) * 100}%`;

  return (
    <div className="flex flex-col items-center gap-2">
      <VerdictChip chip={chip} />
      <div
        ref={trayRef}
        className="board-paper relative w-[min(92vw,26rem)] touch-none select-none rounded-xl border-2 border-ink bg-paper-sunk shadow-print"
        style={{ aspectRatio: `${board.cols} / ${board.rows}` }}
        role="application"
        aria-label="Letter tray. Tab to a block and use the arrow keys to move it."
      >
        {/* Cell guides, over whatever paper the tray is printed on */}
        <div
          className="pointer-events-none absolute inset-0 rounded-[10px]"
          aria-hidden
          style={{
            backgroundImage:
              'linear-gradient(hsl(var(--ink) / 0.1) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--ink) / 0.1) 1px, transparent 1px)',
            backgroundSize: `${100 / board.cols}% ${100 / board.rows}%`,
          }}
        />
        {ghost && (
          <div
            className={cn('pointer-events-none absolute rounded-md border-2 border-dashed', ghost.ok ? 'border-ink bg-ink/10' : 'border-tomato bg-tomato/10')}
            style={(() => {
              const p = pieces.find((q) => q.id === ghost.id)!;
              const w = p.letters.length === 2 && p.dir === 'h' ? 2 : 1;
              const h = p.letters.length === 2 && p.dir === 'v' ? 2 : 1;
              return { left: pct(ghost.x, board.cols), top: pct(ghost.y, board.rows), width: pct(w, board.cols), height: pct(h, board.rows) };
            })()}
          />
        )}
        {pieces.map((p) => {
          const w = p.letters.length === 2 && p.dir === 'h' ? 2 : 1;
          const h = p.letters.length === 2 && p.dir === 'v' ? 2 : 1;
          const cells = pieceCells(p);
          const held = lift?.id === p.id ? lift : null;
          return (
            <button
              key={p.id}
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
                held ? 'z-20 cursor-grabbing' : 'cursor-grab transition-[left,top,transform] duration-150 ease-out'
              )}
              style={{
                left: pct(p.x, board.cols),
                top: pct(p.y, board.rows),
                width: pct(w, board.cols),
                height: pct(h, board.rows),
                transform: held ? `translate(${held.ox}px, ${held.oy - 6}px) scale(1.1) rotate(-2deg)` : undefined,
              }}
            >
              <span
                className={cn(
                  'flex h-full w-full overflow-hidden rounded-md border-2 border-ink transition-shadow duration-150',
                  h === 2 ? 'flex-col' : 'flex-row',
                  held ? 'shadow-[6px_10px_0_var(--shadow-ink)]' : 'shadow-[2px_2px_0_var(--shadow-ink)]'
                )}
              >
                {cells.map(([cx, cy, ch], k) => (
                  <span
                    key={k}
                    className={cn(
                      'grid flex-1 place-items-center font-display text-[clamp(1rem,5vw,1.45rem)] font-black uppercase',
                      liveCells.has(`${cx},${cy}`) ? 'bg-kelly text-on-kelly' : 'bg-card text-ink',
                      k === 1 && (h === 2 ? 'border-t-[1.5px] border-ink/40' : 'border-l-[1.5px] border-ink/40')
                    )}
                  >
                    {ch}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-ink-soft">Hold a block and slide it. Green words count across or down.</p>
      <FoundList words={found} team={team} className="mt-2 max-w-md" />
    </div>
  );
}
