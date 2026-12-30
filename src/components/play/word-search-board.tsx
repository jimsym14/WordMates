'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lightbulb, Sparkles } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  matchWordSearchSelection,
  snapLineCells,
  WORD_SEARCH_HINT_PENALTY,
  type WordSearchPlacement,
  type WordSearchPuzzle,
} from '@/lib/play/word-search';
import { cn } from '@/lib/utils';

const HIGHLIGHT_COLORS = [
  'hsl(var(--pink) / 0.42)',
  'hsl(var(--sun) / 0.48)',
  'hsl(var(--kelly) / 0.40)',
  'hsl(var(--cobalt) / 0.34)',
  'hsl(var(--tomato) / 0.34)',
];

const HIGHLIGHT_DOT_CLS = [
  'bg-pink',
  'bg-sun',
  'bg-kelly',
  'bg-cobalt',
  'bg-tomato',
];

/**
 * Classic Newsstand Word Search (Sopa de Letras) board.
 * - Permanent translucent Riso highlighter capsules for found words.
 * - Smooth 8-way straight ray drag OR 2-tap start/end letter selection.
 * - Anti-stick pointer handling (resets cleanly on blur/visibilitychange).
 * - Neutral cobalt drag beam so scanning stays genuine — flashes vibrant highlighter on release!
 */
export function WordSearchBoard({
  puzzle,
  foundWords,
  partnerWords = [],
  disabled = false,
  hintsUsed = 0,
  onFoundWord,
  onUseHint,
  onInspectWord,
  topSlot,
}: {
  puzzle: WordSearchPuzzle;
  foundWords: string[];
  partnerWords?: string[];
  disabled?: boolean;
  hintsUsed?: number;
  onFoundWord: (word: string) => void;
  onUseHint?: () => void;
  onInspectWord?: (word: string) => void;
  topSlot?: React.ReactNode;
}) {
  const { playCue, playSound, triggerHaptic } = useSound();
  const gridRef = useRef<HTMLDivElement>(null);
  const activePointerRef = useRef<number | null>(null);
  const startCellRef = useRef<number | null>(null);
  const didDragRef = useRef(false);

  const [selected, setSelected] = useState<number[]>([]);
  const [tapAnchor, setTapAnchor] = useState<number | null>(null);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [pulseWord, setPulseWord] = useState<string | null>(null);
  const [flashMsg, setFlashMsg] = useState<{ text: string; tone: 'good' | 'miss' } | null>(null);

  const foundSet = useMemo(() => new Set(foundWords), [foundWords]);
  const partnerSet = useMemo(() => new Set(partnerWords), [partnerWords]);
  const allFoundSet = useMemo(() => new Set([...foundWords, ...partnerWords]), [foundWords, partnerWords]);

  const placementByWord = useMemo(() => {
    const map = new Map<string, WordSearchPlacement>();
    for (const p of puzzle.placements) map.set(p.word, p);
    return map;
  }, [puzzle.placements]);

  const cellCenter = useCallback(
    (idx: number): [number, number] => {
      const r = Math.floor(idx / puzzle.cols);
      const c = idx % puzzle.cols;
      return [((c + 0.5) / puzzle.cols) * 100, ((r + 0.5) / puzzle.rows) * 100];
    },
    [puzzle.cols, puzzle.rows]
  );

  const cellAtPoint = useCallback(
    (x: number, y: number): number | null => {
      const rect = gridRef.current?.getBoundingClientRect();
      if (!rect) return null;
      const pad = 6;
      const relX = (x - rect.left - pad) / (rect.width - pad * 2);
      const relY = (y - rect.top - pad) / (rect.height - pad * 2);
      if (relX < -0.02 || relX > 1.02 || relY < -0.02 || relY > 1.02) return null;
      const c = Math.max(0, Math.min(puzzle.cols - 1, Math.floor(relX * puzzle.cols)));
      const r = Math.max(0, Math.min(puzzle.rows - 1, Math.floor(relY * puzzle.rows)));
      return r * puzzle.cols + c;
    },
    [puzzle.cols, puzzle.rows]
  );

  const clearFlashSoon = useCallback((text: string, tone: 'good' | 'miss') => {
    setFlashMsg({ text, tone });
    window.setTimeout(() => {
      setFlashMsg((cur) => (cur?.text === text ? null : cur));
    }, 900);
  }, []);

  const commitCells = useCallback(
    (cells: number[]) => {
      if (disabled || cells.length < 2) return;
      const match = matchWordSearchSelection(puzzle, cells);
      if (match && !allFoundSet.has(match.word)) {
        playSound('success_green');
        triggerHaptic('success');
        if (hintCell !== null && match.cells.includes(hintCell)) setHintCell(null);
        clearFlashSoon(`${match.word}!`, 'good');
        onFoundWord(match.word);
      } else if (match && allFoundSet.has(match.word)) {
        playSound('click_pallo');
        setPulseWord(match.word);
        window.setTimeout(() => setPulseWord((cur) => (cur === match.word ? null : cur)), 850);
      } else if (cells.length >= 3) {
        playSound('cancel');
        triggerHaptic('light');
      }
    },
    [disabled, puzzle, allFoundSet, hintCell, playSound, triggerHaptic, clearFlashSoon, onFoundWord]
  );

  // Anti-stick safety on tab switch / blur
  useEffect(() => {
    const cancelDrag = () => {
      activePointerRef.current = null;
      startCellRef.current = null;
      didDragRef.current = false;
      setSelected([]);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') cancelDrag();
    };
    window.addEventListener('blur', cancelDrag);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', cancelDrag);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button === 2) return;
    const cell = cellAtPoint(e.clientX, e.clientY);
    if (cell === null) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    activePointerRef.current = e.pointerId;
    startCellRef.current = cell;
    didDragRef.current = false;
    setSelected([cell]);
    playCue({ kind: 'type', index: 0 });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId || startCellRef.current === null) return;
    const cell = cellAtPoint(e.clientX, e.clientY);
    if (cell === null) return;
    if (cell !== startCellRef.current) didDragRef.current = true;
    const ray = snapLineCells(puzzle.cols, puzzle.rows, startCellRef.current, cell);
    setSelected((prev) => {
      if (prev.length !== ray.length) triggerHaptic('light');
      return ray;
    });
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const start = startCellRef.current;
    const wasDrag = didDragRef.current;
    const ray = selected;
    activePointerRef.current = null;
    startCellRef.current = null;
    didDragRef.current = false;

    if (wasDrag && ray.length >= 2) {
      setTapAnchor(null);
      setSelected([]);
      commitCells(ray);
      return;
    }

    // 2-tap fallback: tap start letter, then tap end letter
    if (start !== null) {
      if (tapAnchor === null) {
        setTapAnchor(start);
        setSelected([start]);
      } else if (tapAnchor === start) {
        setTapAnchor(null);
        setSelected([]);
      } else {
        const line = snapLineCells(puzzle.cols, puzzle.rows, tapAnchor, start);
        setTapAnchor(null);
        setSelected([]);
        commitCells(line);
      }
    } else {
      setSelected([]);
    }
  };

  const triggerHint = () => {
    if (disabled) return;
    const remaining = puzzle.words.filter((w) => !allFoundSet.has(w));
    if (remaining.length === 0) return;
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    const p = placementByWord.get(pick);
    if (!p) return;
    playSound('pop_tap');
    triggerHaptic('light');
    setHintCell(p.cells[0]);
    onUseHint?.();
  };

  const previewText = selected.map((i) => puzzle.grid[i] ?? '').join('');
  const allComplete = allFoundSet.size >= puzzle.words.length;
  const strokeUnit = puzzle.cols >= 12 ? 6.6 : puzzle.cols >= 10 ? 7.8 : 9.4;

  const dragCoords =
    selected.length >= 1
      ? {
          a: cellCenter(selected[0]),
          b: cellCenter(selected[selected.length - 1]),
        }
      : null;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 lg:flex-row lg:items-start lg:justify-center lg:gap-5">
      {/* Left / Top: Grid */}
      <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
        {topSlot}

        {/* Live selection preview pill */}
        <div className="flex h-9 w-full max-w-[26rem] items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            {flashMsg ? (
              <span
                className={cn(
                  'inline-flex animate-stamp-in items-center gap-1 rounded-full border-2 border-ink px-3 py-0.5 font-display text-sm font-black uppercase shadow-print-sm',
                  flashMsg.tone === 'good' ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato'
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {flashMsg.text}
              </span>
            ) : previewText ? (
              <span className="inline-flex items-center rounded-full border-2 border-ink bg-cobalt px-3 py-0.5 font-display text-sm font-black uppercase tracking-widest text-on-cobalt shadow-print-sm">
                {previewText}
              </span>
            ) : (
              <span className="text-xs font-bold text-ink-soft">
                {tapAnchor !== null ? 'Tap the last letter of the word' : 'Drag across a word or tap first → last'}
              </span>
            )}
          </div>

          {!allComplete && onUseHint && (
            <button
              type="button"
              disabled={disabled}
              onClick={triggerHint}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink bg-sun/85 px-2.5 text-[0.7rem] font-black text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)] transition-transform hover:-translate-y-px active:translate-y-px active:shadow-none disabled:opacity-45"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              Hint −{WORD_SEARCH_HINT_PENALTY}
            </button>
          )}
        </div>

        {/* The Magazine Word Search Grid */}
        <div
          ref={gridRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="board-paper relative aspect-square w-full max-w-[min(92vw,26rem)] touch-none select-none overflow-hidden rounded-2xl border-2 border-ink bg-paper p-1.5 shadow-print [-webkit-touch-callout:none]"
          role="grid"
          aria-label={`Word search grid: ${puzzle.themeTitle}`}
        >
          {/* SVG Highlighter Capsule Layer */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-1.5 h-[calc(100%-0.75rem)] w-[calc(100%-0.75rem)]"
            preserveAspectRatio="none"
            aria-hidden
          >
            {/* Found word permanent Riso highlighter marks */}
            {puzzle.words.map((word, wIdx) => {
              const p = placementByWord.get(word);
              if (!p) return null;
              const isMine = foundSet.has(word);
              const isPartner = !isMine && partnerSet.has(word);
              if (!isMine && !isPartner) return null;
              const a = cellCenter(p.cells[0]);
              const b = cellCenter(p.cells[p.cells.length - 1]);
              const pulsing = pulseWord === word;
              return (
                <line
                  key={word}
                  x1={a[0]}
                  y1={a[1]}
                  x2={b[0]}
                  y2={b[1]}
                  stroke={isPartner ? 'hsl(var(--cobalt) / 0.44)' : HIGHLIGHT_COLORS[wIdx % HIGHLIGHT_COLORS.length]}
                  strokeWidth={pulsing ? strokeUnit * 1.25 : strokeUnit}
                  strokeLinecap="round"
                  className={cn(pulsing && 'animate-pulse')}
                />
              );
            })}

            {/* Neutral Cobalt live drag beam (zero spoiler before release!) */}
            {dragCoords && (
              <line
                x1={dragCoords.a[0]}
                y1={dragCoords.a[1]}
                x2={dragCoords.b[0]}
                y2={dragCoords.b[1]}
                stroke="hsl(var(--cobalt) / 0.42)"
                strokeWidth={strokeUnit * 1.05}
                strokeLinecap="round"
              />
            )}
          </svg>

          {/* Crisp uppercase letter cells */}
          <div
            className="relative z-10 grid h-full w-full"
            style={{
              gridTemplateColumns: `repeat(${puzzle.cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${puzzle.rows}, minmax(0, 1fr))`,
            }}
          >
            {puzzle.grid.map((ch, idx) => {
              const isHint = hintCell === idx;
              const isSel = selected.includes(idx);
              const isAnchor = tapAnchor === idx;
              return (
                <div
                  key={idx}
                  role="gridcell"
                  className={cn(
                    'grid place-items-center font-display font-black uppercase leading-none text-ink',
                    puzzle.cols >= 12
                      ? 'text-[clamp(0.78rem,3.3vw,1.1rem)]'
                      : puzzle.cols >= 10
                        ? 'text-[clamp(0.95rem,4vw,1.28rem)]'
                        : 'text-[clamp(1.1rem,4.8vw,1.45rem)]',
                    isHint && 'rounded-full ring-2 ring-sun ring-offset-1 ring-offset-paper bg-sun/35 animate-pulse',
                    (isSel || isAnchor) && 'scale-105'
                  )}
                >
                  {ch}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right / Bottom: Magazine Word Bank */}
      <aside className="sheet-flat w-full max-w-[26rem] shrink-0 self-center rounded-2xl border-2 border-ink bg-card p-3.5 shadow-print-sm lg:w-64 lg:self-start">
        <div className="mb-2.5 flex items-center justify-between gap-2 border-b-2 border-dashed border-ink/20 pb-2">
          <div className="min-w-0">
            <p className="kicker text-[0.62rem]">{puzzle.category}</p>
            <h3 className="truncate font-display text-lg font-black leading-tight text-ink">
              {puzzle.themeTitle}
            </h3>
          </div>
          <span className="numeral shrink-0 rounded-full border-[1.5px] border-ink bg-paper px-2 py-0.5 text-xs font-black text-ink">
            {allFoundSet.size}/{puzzle.words.length}
          </span>
        </div>

        <ul className="flex flex-wrap gap-1.5 lg:grid lg:grid-cols-2 lg:gap-1.5">
          {puzzle.words.map((word, wIdx) => {
            const mine = foundSet.has(word);
            const theirs = !mine && partnerSet.has(word);
            const found = mine || theirs;
            const dotCls = theirs ? 'bg-cobalt' : HIGHLIGHT_DOT_CLS[wIdx % HIGHLIGHT_DOT_CLS.length];
            return (
              <li key={word}>
                <button
                  type="button"
                  onClick={() => {
                    if (found) {
                      playSound('click_pallo');
                      setPulseWord(word);
                      window.setTimeout(() => setPulseWord((cur) => (cur === word ? null : cur)), 850);
                      if (allComplete && onInspectWord) onInspectWord(word);
                    }
                  }}
                  className={cn(
                    'inline-flex w-full items-center gap-1.5 rounded-lg border-[1.5px] px-2.5 py-1 text-left font-display text-xs font-black uppercase tracking-wide transition-all',
                    found
                      ? 'cursor-pointer border-ink/25 bg-paper text-ink-soft line-through decoration-2'
                      : 'cursor-default border-ink bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                  )}
                >
                  {found ? (
                    <span className={cn('grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border border-ink/50', dotCls)}>
                      <Check className="h-2 w-2 text-ink" strokeWidth={3.5} />
                    </span>
                  ) : (
                    <span className="h-2 w-2 shrink-0 rounded-full border border-ink/40 bg-paper-sunk" />
                  )}
                  <span className="truncate">{word}</span>
                </button>
              </li>
            );
          })}
        </ul>

        {hintsUsed > 0 && (
          <p className="mt-2.5 text-center text-[0.68rem] font-bold text-ink-soft">
            {hintsUsed} {hintsUsed === 1 ? 'hint' : 'hints'} used (−{hintsUsed * WORD_SEARCH_HINT_PENALTY} pts)
          </p>
        )}
      </aside>
    </div>
  );
}
