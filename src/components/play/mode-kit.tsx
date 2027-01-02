'use client';

import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { Check, Info, Infinity as InfinityIcon, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { PrintScroll } from '@/components/print-scroll';
import { GameHelpModal } from '@/components/play/game-help-modal';
import { inferHelpIdFromTitle } from '@/components/play/help-visualizers';
import type { HowToId } from '@/components/play/how-to';
import { ACCENT, MiniTile, useLoop, type Accent } from '@/components/play/mode-primitives';
import { cn } from '@/lib/utils';

export { ACCENT, MiniTile, useLoop, type Accent };

/* ── Header ─────────────────────────────────────────────────────────────── */

export function ModeHeader({
  accent,
  icon,
  title,
  blurb,
  onInfo,
  titleSlot,
  descSlot,
  fight = false,
}: {
  accent: Accent;
  icon: ReactNode;
  title: string;
  blurb: string;
  onInfo: () => void;
  /** Ranked: the header turns into a fight card. */
  fight?: boolean;
  /** Render the title/description through the dialog's own components (for a11y). */
  titleSlot: (children: ReactNode, className: string) => ReactNode;
  descSlot: (children: ReactNode, className: string) => ReactNode;
}) {
  const a = ACCENT[accent];
  return (
    <div className={cn('relative shrink-0 overflow-hidden border-b-2 border-ink px-5 pb-4 pt-5', fight ? 'ranked-fight fight-hit' : cn(a.bg, a.on))}>
      {!fight && <span className="halftone pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-30" aria-hidden />}
      <div className="relative flex items-center gap-3 pr-10">
        <span
          className={cn(
            'grid h-12 w-12 shrink-0 -rotate-3 place-items-center rounded-lg border-2 shadow-print-sm transition-colors',
            fight ? 'border-[hsl(45_45%_97%)] bg-tomato text-[hsl(0_0%_100%)]' : 'border-ink bg-paper text-ink'
          )}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          {titleSlot(title, cn('text-[1.9rem] leading-none', fight ? 'fight-type w-fit' : 'font-display font-extrabold'))}
          {descSlot(blurb, 'mt-1 text-[0.95rem] font-semibold leading-snug opacity-90 sm:truncate')}
          <button
            type="button"
            onClick={onInfo}
            className="mt-2.5 inline-flex h-8 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-xs font-bold text-ink shadow-print-sm transition-transform active:translate-x-px active:translate-y-px active:shadow-none"
            aria-label={`How ${title} works`}
          >
            <Info className="h-3.5 w-3.5" strokeWidth={2.75} /> How to play
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Info panel ─────────────────────────────────────────────────────────── */

export interface HowStep {
  visual: ReactNode;
  text: string;
}

/**
 * Three short steps, each with a live picture. On phones it slides up from the
 * bottom; on wider screens it opens as a centred card. Inside a popup it covers
 * the popup; on a page (`fixed`) it covers the screen.
 */
export function ModeInfoPanel({
  open,
  onClose,
  accent,
  title,
  steps,
  helpId,
  fixed = false,
}: {
  open: boolean;
  onClose: () => void;
  accent: Accent;
  title: string;
  steps: HowStep[];
  /** Explicit tutorial ID (auto-inferred from title when omitted). */
  helpId?: HowToId;
  fixed?: boolean;
}) {
  const { playSound } = useSound();
  const resolvedHelpId = helpId ?? inferHelpIdFromTitle(title);

  useEffect(() => {
    if (!open || resolvedHelpId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose, resolvedHelpId]);

  if (!open) return null;

  if (resolvedHelpId) {
    return (
      <GameHelpModal
        open={open}
        onClose={onClose}
        id={resolvedHelpId}
        accentOverride={accent}
        fixed={fixed}
      />
    );
  }

  const a = ACCENT[accent];
  return (
    <div
      className={cn(
        'inset-0 flex flex-col justify-end bg-ink/40 backdrop-blur-[2px] animate-in fade-in-0 sm:items-center sm:justify-center sm:p-4',
        fixed ? 'fixed z-50 sm:bg-ink/50' : 'absolute z-30'
      )}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-label={`How ${title} works`}
        className={cn(
          'flex max-h-full flex-col overflow-hidden border-ink bg-paper animate-in duration-200',
          'max-sm:rounded-t-xl max-sm:border-t-2 max-sm:shadow-[0_-4px_0_var(--shadow-ink)] max-sm:slide-in-from-bottom-8',
          'sm:w-full sm:max-w-md sm:rounded-xl sm:border-2 sm:shadow-print sm:zoom-in-95 sm:fade-in-0'
        )}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <PrintScroll contentClassName="px-4 pb-5 pt-4 sm:px-5">
        <div className="flex items-center justify-between">
          <p className="font-display text-xl font-extrabold">
            How <span className={cn('rounded px-1.5', a.bg, a.on)}>{title}</span> works
          </p>
          <button
            type="button"
            onClick={() => {
              playSound('quick_pop');
              onClose();
            }}
            className="grid h-9 w-9 place-items-center rounded-md border-[1.5px] border-ink bg-card"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ol className="mt-4 space-y-3">
          {steps.map((s, i) => (
            <li key={i} className="relative animate-press-in" style={{ '--d': `${i * 60}ms` } as CSSProperties}>
              {/* Number sits on the card's corner, so the text gets the full width on phones. */}
              <span className={cn('absolute -left-1.5 -top-1.5 z-10 grid h-6 w-6 place-items-center rounded-full border-2 border-ink font-display text-xs font-black', a.bg, a.on)}>{i + 1}</span>
              <div className="flex min-h-[4rem] items-center gap-3 rounded-lg border-2 border-ink bg-card py-2 pl-3 pr-3">
                <div className="grid w-24 shrink-0 place-items-center overflow-hidden py-1 sm:w-[7.5rem]">{s.visual}</div>
                <p className="min-w-0 flex-1 text-[0.9rem] font-semibold leading-snug">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        </PrintScroll>
      </div>
    </div>
  );
}

/* ── Mini game pieces for the explainers ───────────────────────────────── */

export function TileRow({ word, marks, size = 20 }: { word: string; marks?: ('correct' | 'present' | 'absent' | undefined)[]; size?: number }) {
  return (
    <span className="flex gap-[3px]">
      {word.split('').map((c, i) => (
        <MiniTile key={i} ch={c === ' ' ? undefined : c} state={marks?.[i] ?? (c === ' ' ? undefined : 'filled')} size={size} />
      ))}
    </span>
  );
}

/** A word being typed into a row, then marked. */
export function DemoGuess({ size }: { size?: number } = {}) {
  const f = useLoop(8, 520);
  const word = 'CRANE';
  const typed = word.slice(0, Math.min(5, f + 1));
  const marked = f >= 5;
  return <TileRow size={size} word={typed.padEnd(5, ' ')} marks={marked ? ['absent', 'correct', 'present', 'absent', 'correct'] : undefined} />;
}

export function DemoMarks() {
  return (
    <span className="flex flex-col items-center gap-1 text-[0.62rem] font-bold">
      <span className="flex gap-2">
        <span className="flex flex-col items-center gap-0.5"><MiniTile ch="R" state="correct" /> right</span>
        <span className="flex flex-col items-center gap-0.5"><MiniTile ch="A" state="present" /> moved</span>
        <span className="flex flex-col items-center gap-0.5"><MiniTile ch="C" state="absent" /> out</span>
      </span>
    </span>
  );
}

export function DemoClock({ label = '+5s' }: { label?: string }) {
  const f = useLoop(10, 300);
  const pct = 100 - f * 9;
  return (
    <span className="flex w-full flex-col items-center gap-1">
      <span className="relative h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-ink bg-card">
        <span className={cn('absolute inset-y-0 left-0 transition-[width] duration-300', pct < 30 ? 'bg-tomato' : 'bg-sun')} style={{ width: `${pct}%` }} />
      </span>
      <span className={cn('rounded bg-kelly px-1.5 text-[0.7rem] font-black text-on-kelly transition-opacity', f % 5 === 4 ? 'opacity-100' : 'opacity-0')}>{label}</span>
    </span>
  );
}

export function DemoRack() {
  const f = useLoop(6, 600);
  const letters = ['T', 'S', 'A', 'R', 'E', 'N'];
  const word = ['S', 'T', 'A', 'R'].slice(0, Math.min(4, f));
  const done = f >= 5;
  return (
    <span className="flex w-full max-w-[100px] flex-col items-center gap-1">
      <span className="flex h-[18px] max-w-full items-center gap-[2px]">
        {(done ? ['S', 'T', 'A', 'R'] : word).map((c, i) => (
          <MiniTile key={i} ch={c} state={done ? 'correct' : 'filled'} size={16} className="min-w-0 !shrink" />
        ))}
      </span>
      <span className="grid w-full grid-cols-6 gap-[2px] rounded border-[1.5px] border-ink bg-paper-sunk p-[3px]">
        {letters.map((c, i) => (
          <MiniTile key={i} ch={c} size={13} className={cn('!h-auto !w-full min-w-0', (done ? ['S', 'T', 'A', 'R'] : word).includes(c) && 'opacity-30')} />
        ))}
      </span>
    </span>
  );
}

export function DemoPoints() {
  return (
    <span className="flex flex-col items-center gap-1">
      {[
        ['CAT', '+100'],
        ['STAR', '+400'],
        ['STARE', '+800'],
      ].map(([w, p], i) => (
        <span key={w} className="flex items-center gap-1.5" style={{ opacity: 0.55 + i * 0.22 }}>
          <span className="rounded border-[1.5px] border-ink bg-card px-1 text-[0.6rem] font-black uppercase tracking-wide">{w}</span>
          <span className="text-[0.62rem] font-black text-kelly">{p}</span>
        </span>
      ))}
    </span>
  );
}

const TRAIL_GRID = ['C', 'A', 'T', 'S', 'O', 'R', 'E', 'P', 'L', 'I', 'N', 'D', 'M', 'U', 'G', 'H'];
/** Sliding C-A-R-E across a 4×4 grid. */
const TRAIL_TILE = 16;
const TRAIL_GAP = 2;
const TRAIL_SIDE = TRAIL_TILE * 4 + TRAIL_GAP * 3;
export function DemoTrail() {
  const path = [0, 1, 5, 6];
  const f = useLoop(6, 520);
  const shown = path.slice(0, Math.min(path.length, f + 1));
  const done = f >= 4;
  // Centre of tile i, in the same pixels the grid is laid out in.
  const c = (i: number) => [(i % 4) * (TRAIL_TILE + TRAIL_GAP) + TRAIL_TILE / 2, Math.floor(i / 4) * (TRAIL_TILE + TRAIL_GAP) + TRAIL_TILE / 2];
  return (
    <span className="relative inline-block rounded border-[1.5px] border-ink bg-paper-sunk p-[2px]">
      <span className="grid" style={{ gridTemplateColumns: `repeat(4, ${TRAIL_TILE}px)`, gap: TRAIL_GAP }}>
        {TRAIL_GRID.map((ch, i) => (
          <MiniTile key={i} ch={ch} size={TRAIL_TILE} state={shown.includes(i) ? (done ? 'correct' : 'present') : 'filled'} />
        ))}
      </span>
      {shown.length > 1 && (
        <svg
          className="pointer-events-none absolute left-[2px] top-[2px]"
          width={TRAIL_SIDE}
          height={TRAIL_SIDE}
          viewBox={`0 0 ${TRAIL_SIDE} ${TRAIL_SIDE}`}
          aria-hidden
        >
          <polyline points={shown.map((i) => c(i).join(',')).join(' ')} fill="none" stroke="hsl(var(--ink) / 0.6)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}

export function DemoSplice() {
  const f = useLoop(4, 800);
  const joined = f >= 2;
  return (
    <span className="relative block h-[44px] w-[96px] rounded border-[1.5px] border-ink bg-paper-sunk">
      <span className="absolute left-[10px] top-[11px] flex">
        <MiniTile ch="P" size={18} state={joined ? 'correct' : 'filled'} />
        <MiniTile ch="L" size={18} state={joined ? 'correct' : 'filled'} />
      </span>
      <span
        className="absolute top-[11px] flex transition-[left,transform] duration-500 ease-out"
        style={{ left: joined ? 46 : 56, transform: f === 1 ? 'translateY(-6px) scale(1.1) rotate(-3deg)' : undefined }}
      >
        <MiniTile ch="A" size={18} state={joined ? 'correct' : 'filled'} />
        <MiniTile ch="Y" size={18} state={joined ? 'correct' : 'filled'} />
      </span>
    </span>
  );
}

export function DemoBubbles({ q, a }: { q: string; a: string }) {
  const f = useLoop(3, 900);
  return (
    <span className="flex w-full flex-col gap-1 text-[0.66rem] font-bold">
      <span className="self-start rounded-lg rounded-bl-sm border-[1.5px] border-ink bg-card px-1.5 py-0.5">{q}</span>
      <span className={cn('self-end rounded-lg rounded-br-sm border-[1.5px] border-ink bg-cobalt px-1.5 py-0.5 text-on-cobalt transition-opacity', f > 0 ? 'opacity-100' : 'opacity-0')}>{a}</span>
    </span>
  );
}

export function DemoCounter({ from = 21 }: { from?: number }) {
  const f = useLoop(4, 700);
  return (
    <span className="flex items-baseline gap-1">
      <span key={f} className="numeral animate-stamp-in text-3xl font-black">{from - f}</span>
      <span className="text-[0.65rem] font-bold text-ink-soft">left</span>
    </span>
  );
}

export function DemoPlayers({ a = 'You', b = 'Friend' }: { a?: string; b?: string }) {
  const f = useLoop(4, 700);
  return (
    <span className="flex flex-col gap-1 text-[0.62rem] font-bold">
      {[a, b].map((n, k) => (
        <span key={n} className="flex items-center gap-1">
          <span className={cn('w-9 truncate', (f + k) % 2 === 0 && 'text-pink')}>{n}</span>
          <TileRow word={k ? 'SL   ' : 'SLAT '} size={13} marks={k ? ['correct', 'absent'] : ['correct', 'absent', 'present', 'absent']} />
        </span>
      ))}
    </span>
  );
}

export function DemoTrophy({ children }: { children: ReactNode }) {
  return <span className="grid h-10 w-10 place-items-center rounded-full border-2 border-ink bg-sun text-on-sun animate-bump">{children}</span>;
}

export function DemoCrossword() {
  const f = useLoop(6, 560);
  const word = 'WORD';
  const typed = word.slice(0, Math.min(4, f));
  const done = f >= 4;
  return (
    <span className="grid grid-cols-4 gap-[2px] rounded-[4px] border-[1.5px] border-ink bg-ink p-[2px]">
      {Array.from({ length: 4 }, (_, i) => (
        <MiniTile key={`a${i}`} ch={typed[i]} state={done ? 'correct' : typed[i] ? 'filled' : undefined} size={17} />
      ))}
      <span className="h-[17px] w-[17px] bg-ink" />
      <MiniTile ch="A" state="present" size={17} />
      <span className="h-[17px] w-[17px] bg-ink" />
      <MiniTile ch="E" state={done ? 'correct' : 'filled'} size={17} />
    </span>
  );
}

export function DemoCipher() {
  const f = useLoop(4, 720);
  const ch = f >= 2 ? 'E' : '';
  return (
    <span className="flex items-center gap-1">
      {[7, 3, 7, 9].map((n, i) => (
        <span
          key={i}
          className={cn(
            'relative grid h-6 w-6 place-items-center rounded-[4px] border-[1.5px] border-ink font-display text-xs font-black',
            n === 7 ? (f >= 2 ? 'bg-kelly text-on-kelly' : 'bg-sun text-on-sun') : 'bg-card text-ink'
          )}
        >
          <span className="absolute left-[2px] top-[1px] font-sans text-[0.42rem] font-extrabold opacity-75">{n}</span>
          <span className="translate-y-[2px]">{n === 7 ? ch : n === 3 ? 'Y' : ''}</span>
        </span>
      ))}
    </span>
  );
}

export function DemoImposter() {
  const f = useLoop(4, 760);
  const flipped = f >= 2;
  return (
    <span className="flex items-center gap-1.5">
      <span className="grid h-8 w-8 place-items-center rounded-md border-[1.5px] border-ink bg-card font-display text-xs font-black text-ink">
        TEA
      </span>
      <span
        className={cn(
          'grid h-8 w-8 place-items-center rounded-md border-[1.5px] border-ink font-display text-xs font-black transition-colors duration-300',
          flipped ? '-rotate-6 bg-tomato text-on-tomato' : 'bg-sun text-on-sun'
        )}
      >
        {flipped ? '?!' : '???'}
      </span>
    </span>
  );
}

export function DemoTaboo() {
  const f = useLoop(4, 760);
  const hit = f >= 2;
  return (
    <span className="relative flex w-[4.5rem] flex-col gap-[3px] rounded-md border-[1.5px] border-ink bg-card p-1.5 shadow-print-sm">
      <span className="rounded-[2px] bg-sun px-1 py-0.5 text-center font-display text-[0.55rem] font-black leading-none text-on-sun">
        BRUNCH
      </span>
      <span className="h-[4px] w-full rounded-[1px] bg-ink" />
      <span className="h-[4px] w-4/5 rounded-[1px] bg-ink/85" />
      <span className="h-[4px] w-11/12 rounded-[1px] bg-ink/75" />
      {hit && (
        <span className="stamp animate-stamp-in absolute -right-3 -top-2 rotate-6 bg-kelly px-1 py-0.5 text-[0.52rem] leading-none text-on-kelly">
          +1
        </span>
      )}
    </span>
  );
}

export function DemoFlags() {
  const f = useLoop(4, 720);
  const hit = f >= 2;
  return (
    <span className="relative inline-flex items-center">
      <span className="grid h-9 w-[3.4rem] grid-cols-3 overflow-hidden rounded-md border-[1.5px] border-ink shadow-print-sm">
        <span className={f % 2 === 0 ? 'bg-cobalt' : 'bg-kelly'} />
        <span className="bg-paper" />
        <span className={f % 2 === 0 ? 'bg-tomato' : 'bg-sun'} />
      </span>
      {hit && (
        <span className="stamp animate-stamp-in absolute -right-3 -top-2 rotate-6 bg-kelly px-1 py-0.5 text-[0.52rem] leading-none text-on-kelly">
          ✓
        </span>
      )}
    </span>
  );
}

export function DemoOutline() {
  const f = useLoop(4, 720);
  const solved = f >= 2;
  return (
    <span className="relative inline-flex items-center gap-1">
      <span className="grid h-10 w-12 place-items-center rounded-md border-[1.5px] border-ink bg-paper shadow-print-sm">
        <svg viewBox="0 0 36 30" className={cn('h-7 w-9 stroke-ink transition-colors duration-300', solved ? 'fill-kelly' : 'fill-ink/20')} strokeWidth="1.5">
          <path d="M10 4 L22 5 L28 11 L24 17 L27 24 L19 26 L12 20 L6 16 L8 9 Z" />
        </svg>
      </span>
      <span className="rounded border-[1.5px] border-ink bg-sun px-1 font-display text-[0.58rem] font-black text-on-sun">
        {solved ? 'HIT' : '↗NE'}
      </span>
    </span>
  );
}

export function DemoQuiz() {
  const f = useLoop(4, 720);
  const hit = f >= 2;
  return (
    <span className="relative inline-flex items-center gap-1">
      <span className="grid h-10 w-[4.25rem] grid-cols-2 gap-[3px] rounded-md border-[1.5px] border-ink bg-paper p-1 shadow-print-sm">
        <span className={cn('rounded-[2px] border border-ink/50', f >= 1 ? 'bg-ink/85' : 'bg-card')} />
        <span className={cn('rounded-[2px] border transition-colors', hit ? 'border-ink bg-kelly' : 'border-ink/50 bg-card')} />
        <span className="rounded-[2px] border border-ink/50 bg-card" />
        <span className={cn('rounded-[2px] border border-ink/50', f >= 1 ? 'bg-ink/85' : 'bg-card')} />
      </span>
      <span className={cn('stamp -rotate-6 border-[1.5px] border-ink bg-sun px-1 py-0.5 text-[0.55rem] leading-none text-on-sun transition-opacity', hit ? 'opacity-100' : 'opacity-60')}>
        2×
      </span>
    </span>
  );
}

export function DemoBomb() {
  const f = useLoop(5, 580);
  const word = 'STRONG';
  const shown = word.slice(0, Math.min(6, f + 2));
  const done = f >= 4;
  return (
    <span className="relative flex flex-col items-center gap-1">
      <span className="rounded border-[1.5px] border-ink bg-ink px-2 py-0.5 font-display text-[0.62rem] font-black tracking-[0.2em] text-paper shadow-[2px_2px_0_hsl(var(--tomato))]">
        STR
      </span>
      <span className={cn('rounded border-[1.5px] border-ink px-1.5 py-0.5 font-display text-[0.62rem] font-black tracking-wider', done ? 'bg-kelly text-on-kelly' : 'bg-card text-ink')}>
        {shown}
      </span>
      {done && (
        <span className="stamp animate-stamp-in absolute -right-4 -top-2 rotate-6 bg-tomato px-1 py-0.5 text-[0.5rem] leading-none text-on-tomato">
          +160
        </span>
      )}
    </span>
  );
}

export function DemoConnections() {
  const f = useLoop(4, 720);
  const grouped = f >= 2;
  return (
    <span className="flex w-[4.75rem] flex-col gap-[3px]">
      {grouped ? (
        <span className="game-band-0 animate-stamp-in rounded border-[1.5px] py-1 text-center font-display text-[0.52rem] font-black uppercase">
          Coffee
        </span>
      ) : (
        <span className="grid grid-cols-2 gap-[3px]">
          {['LATTE', 'MOCHA', 'BOLD', 'SPORT'].map((w, i) => (
            <span
              key={w}
              className={cn(
                'rounded border border-ink px-0.5 py-0.5 text-center font-display text-[0.42rem] font-black',
                f === 1 && i < 2 ? 'bg-ink text-on-ink' : 'bg-card text-ink',
              )}
            >
              {w}
            </span>
          ))}
        </span>
      )}
      <span className="game-band-1 h-[6px] w-full rounded-[2px] border-[1.5px]" />
      <span className="game-band-2 h-[6px] w-full rounded-[2px] border-[1.5px]" />
      <span className="game-band-3 h-[6px] w-full rounded-[2px] border-[1.5px]" />
    </span>
  );
}

export function DemoWavelength() {
  const f = useLoop(4, 760);
  const angle = f === 0 ? -50 : f === 1 ? 15 : 32;
  const rad = ((angle - 90) * Math.PI) / 180;
  const nx = 44 + Math.cos(rad) * 28;
  const ny = 42 + Math.sin(rad) * 28;
  return (
    <span className="relative flex items-center">
      <svg viewBox="0 0 88 50" className="h-11 w-[4.8rem]">
        <path d="M8 42 A36 36 0 0 1 80 42 Z" fill="hsl(var(--paper-sunk))" stroke="hsl(var(--ink))" strokeWidth="2.5" />
        <path d="M44 42 L55 8 A36 36 0 0 1 71 19 Z" fill="hsl(var(--kelly))" opacity={f >= 2 ? 1 : 0.35} />
        <line x1="44" y1="42" x2={nx} y2={ny} stroke="hsl(var(--tomato))" strokeWidth="3" strokeLinecap="round" />
        <circle cx="44" cy="42" r="5" fill="hsl(var(--ink))" />
      </svg>
      {f >= 2 && (
        <span className="stamp animate-stamp-in absolute -right-2 -top-1 rotate-6 bg-kelly px-1 py-0.5 text-[0.52rem] leading-none text-on-kelly">
          +4
        </span>
      )}
    </span>
  );
}

export function DemoSpymaster() {
  const f = useLoop(4, 780);
  const roles = ['bg-cobalt', 'bg-paper-sunk', 'bg-pink', 'bg-paper-sunk', 'bg-tomato', 'bg-cobalt', 'bg-pink', 'bg-cobalt', 'bg-paper-sunk'] as const;
  return (
    <span className="grid grid-cols-3 gap-[3px] rounded-md border-[1.5px] border-ink bg-paper p-1 shadow-print-sm">
      {roles.map((cls, i) => (
        <span
          key={i}
          className={cn(
            'h-3.5 w-4 rounded-[2px] border border-ink/50 transition-all',
            f >= 1 || i === 0 || i === 5 ? cls : 'bg-card',
            f >= 2 && i === 0 && 'scale-105 ring-1 ring-ink',
          )}
        />
      ))}
    </span>
  );
}

export function DemoAtlas() {
  const f = useLoop(3, 900);
  return (
    <span className="relative grid h-12 w-12 place-items-center rounded-full border-2 border-ink bg-cobalt/25 shadow-print-sm">
      <span className={cn('h-6 w-7 rounded-[40%] border-[1.5px] border-ink bg-kelly transition-transform duration-300', f === 1 && 'scale-110')} />
      <span className={cn('absolute h-3 w-3 rounded-full border-[1.5px] border-ink bg-tomato transition-all duration-300', f === 0 ? 'translate-x-2 -translate-y-2' : f === 1 ? 'translate-x-0 translate-y-0 bg-sun' : '-translate-x-1 translate-y-1')} />
    </span>
  );
}

export function DemoEtymology() {
  const f = useLoop(3, 950);
  return (
    <span className="flex items-center gap-1 font-display text-[0.65rem] font-black">
      {f < 2 ? (
        <>
          <span className="rounded border-[1.5px] border-ink bg-sun px-1.5 py-0.5 text-on-sun">🐐 GOAT</span>
          <span>+</span>
          <span className="rounded border-[1.5px] border-ink bg-cobalt px-1.5 py-0.5 text-on-cobalt">🎵 SONG</span>
        </>
      ) : (
        <span className="rounded border-2 border-ink bg-kelly px-2 py-0.5 text-on-kelly">TRAGEDY</span>
      )}
    </span>
  );
}

export function DemoLanguage() {
  const f = useLoop(4, 720);
  const chars = ['Φ', 'ñ', '字', 'ش'];
  return (
    <span className="flex items-center gap-1">
      {chars.map((c, i) => (
        <span
          key={c}
          className={cn(
            'grid h-7 w-7 place-items-center rounded-md border-[1.5px] border-ink font-display text-sm font-black transition-all',
            i === f ? '-translate-y-0.5 bg-pink text-on-pink shadow-print-sm' : 'bg-paper text-ink'
          )}
        >
          {c}
        </span>
      ))}
    </span>
  );
}

export function DemoPhrasebook() {
  const f = useLoop(3, 850);
  return (
    <span className="flex items-center gap-1.5 font-display text-[0.68rem] font-black">
      <span className="rounded border-[1.5px] border-ink bg-cobalt px-1.5 py-0.5 text-on-cobalt">γεια</span>
      <span className="rounded border-[1.5px] border-ink bg-sun px-1.5 py-0.5 text-on-sun">hola</span>
      <span className={cn('rounded border-[1.5px] border-ink px-1.5 py-0.5 transition-transform', f === 2 ? 'scale-110 bg-kelly text-on-kelly' : 'bg-paper text-ink')}>
        {f === 2 ? '✓ +180' : '···'}
      </span>
    </span>
  );
}

export function DemoGreek() {
  const f = useLoop(3, 850);
  return (
    <span className="flex items-center gap-1.5 font-display text-[0.68rem] font-black">
      <span className="rounded border-[1.5px] border-ink bg-cobalt px-1.5 py-0.5 text-on-cobalt">γεια</span>
      <span className={cn('rounded border-[1.5px] border-ink px-1.5 py-0.5 transition-transform', f === 2 ? 'scale-110 bg-paper text-cobalt-text' : 'bg-paper text-ink')}>
        {f === 2 ? 'hi ✓' : '···'}
      </span>
    </span>
  );
}

export function DemoSpanish() {
  const f = useLoop(3, 850);
  return (
    <span className="flex items-center gap-1.5 font-display text-[0.68rem] font-black">
      <span className="rounded border-[1.5px] border-ink bg-tomato px-1.5 py-0.5 text-on-tomato">¡hola!</span>
      <span className={cn('rounded border-[1.5px] border-ink px-1.5 py-0.5 transition-transform', f === 2 ? 'scale-110 bg-sun text-on-sun' : 'bg-paper text-ink')}>
        {f === 2 ? 'hi ✓' : '···'}
      </span>
    </span>
  );
}

/* ── Pickers ───────────────────────────────────────────────────────────── */

/** Word length as rows of blank tiles: you can see how long the word is. */
export function LetterCountPicker({ value, onChange, accent }: { value: number; onChange: (n: number) => void; accent: Accent }) {
  const { playSound, triggerHaptic } = useSound();
  const a = ACCENT[accent];
  return (
    <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Letters per word">
      {[3, 4, 5, 6].map((n) => {
        const on = value === n;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${n} letters`}
            onClick={() => {
              if (on) return;
              playSound('click_pallo');
              triggerHaptic('light');
              onChange(n);
            }}
            className={cn(
              'relative flex flex-col items-center gap-1.5 rounded-lg border-2 border-ink px-1 pb-2 pt-2.5 transition-[transform,box-shadow,background-color] duration-150',
              on ? cn(a.bg, a.on, 'shadow-print-sm -translate-y-0.5') : 'bg-card hover:-translate-y-px'
            )}
          >
            <span className="flex gap-[2px]">
              {Array.from({ length: n }, (_, i) => (
                <span
                  key={i}
                  className={cn('h-3 w-2.5 rounded-[2px] border-[1.5px] transition-transform', on ? 'border-current bg-paper/25' : 'border-ink/50')}
                  style={on ? ({ animation: `tile-boing 360ms ease-out ${i * 40}ms both` } as CSSProperties) : undefined}
                />
              ))}
            </span>
            <span className="numeral text-xl font-black leading-none">{n}</span>
            <span className={cn('text-[0.7rem] font-bold', on ? 'opacity-90' : 'text-ink-soft')}>letters</span>
          </button>
        );
      })}
    </div>
  );
}

/** A clock face per option: a pie that fills to show how much time you get. */
export function ClockPicker<T extends string>({
  value,
  onChange,
  options,
  accent,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; fraction: number | null }[];
  accent: Accent;
  label: string;
}) {
  const { playSound, triggerHaptic } = useSound();
  const a = ACCENT[accent];
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = value === o.value;
        const deg = (o.fraction ?? 0) * 360;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              if (on) return;
              playSound('click_pallo');
              triggerHaptic('light');
              onChange(o.value);
            }}
            className={cn(
              'flex items-center justify-center gap-2 rounded-lg border-2 border-ink px-2 py-2 transition-[transform,box-shadow,background-color] duration-150',
              on ? cn(a.bg, a.on, 'shadow-print-sm -translate-y-0.5') : 'bg-card hover:-translate-y-px'
            )}
          >
            <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-current">
              {o.fraction == null ? (
                <InfinityIcon className="h-4 w-4" strokeWidth={2.75} />
              ) : (
                <span
                  className="absolute inset-[2px] rounded-full transition-[background] duration-300"
                  style={{ background: `conic-gradient(currentColor 0deg ${deg}deg, transparent ${deg}deg 360deg)`, opacity: 0.85 }}
                />
              )}
            </span>
            <span className="font-display text-base font-black leading-none">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Rounds as "best of": each option shows the wins it takes, filled pips, and the rest hollow. */
export function BestOfPicker({ value, onChange, accent, options = [1, 3, 5] }: { value: number; onChange: (n: number) => void; accent: Accent; options?: number[] }) {
  const { playSound, triggerHaptic } = useSound();
  const a = ACCENT[accent];
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Rounds">
      {options.map((n) => {
        const on = value === n;
        const toWin = Math.ceil(n / 2);
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={n === 1 ? 'One round' : `Best of ${n}`}
            onClick={() => {
              if (on) return;
              playSound('click_pallo');
              triggerHaptic('light');
              onChange(n);
            }}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-lg border-2 border-ink px-1 pb-2 pt-2.5 transition-[transform,box-shadow,background-color] duration-150',
              on ? cn(a.bg, a.on, 'shadow-print-sm -translate-y-0.5') : 'bg-card hover:-translate-y-px'
            )}
          >
            <span className="flex h-3.5 items-center gap-[3px]">
              {Array.from({ length: n }, (_, i) => (
                <span
                  key={i}
                  className={cn('h-3 w-3 rounded-full border-[1.5px]', on ? 'border-current' : 'border-ink/50', i < toWin && (on ? 'bg-current' : 'bg-ink/40'))}
                  style={on ? ({ animation: `tile-boing 360ms ease-out ${i * 50}ms both` } as CSSProperties) : undefined}
                />
              ))}
            </span>
            <span className="numeral text-xl font-black leading-none">{n}</span>
            <span className={cn('text-[0.7rem] font-bold', on ? 'opacity-90' : 'text-ink-soft')}>{n === 1 ? 'one round' : `first to ${toWin}`}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A picker heading: a small icon and a plain name, so every section reads the same in every mode. */
export function PickerLabel({ icon, children, hint }: { icon: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-[0.95rem] font-semibold">
      <span className="grid h-5 w-5 place-items-center text-ink-soft" aria-hidden>
        {icon}
      </span>
      {children}
      {hint && <span className="ml-auto text-xs font-medium text-ink-soft">{hint}</span>}
    </p>
  );
}

/** Bold option cards (how to play, mode), selected one filled in the mode colour. */
export function OptionCard({
  on,
  onClick,
  icon,
  title,
  body,
  accent,
  disabled,
  visual,
  rowOnPhone,
}: {
  on: boolean;
  onClick: () => void;
  icon: ReactNode;
  title: string;
  body?: string;
  accent: Accent;
  disabled?: boolean;
  visual?: ReactNode;
  /** Phones: lay out as one row (icon, then title and line), for lists of three or more. */
  rowOnPhone?: boolean;
}) {
  const a = ACCENT[accent];
  if (rowOnPhone)
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          'relative flex h-full w-full min-w-0 items-center gap-3 rounded-lg border-2 border-ink p-2.5 text-left transition-[transform,box-shadow,background-color] duration-150 disabled:opacity-40 sm:flex-col sm:items-start sm:gap-0 sm:p-3',
          on ? cn(a.bg, a.on, 'shadow-print-sm -translate-y-0.5') : 'bg-card hover:-translate-y-px'
        )}
      >
        <span className="flex shrink-0 items-center justify-between sm:w-full">
          <span className={cn('grid h-8 w-8 place-items-center rounded-md border-2', on ? 'border-current bg-paper/20' : 'border-ink')}>{icon}</span>
          {on && <Check className="hidden h-4 w-4 animate-stamp-in sm:block" strokeWidth={3} />}
        </span>
        <span className="min-w-0 flex-1 sm:mt-2 sm:w-full">
          <span className="block truncate font-display text-[1.05rem] font-bold leading-tight sm:whitespace-normal">{title}</span>
          {body && <span className={cn('mt-0.5 block truncate text-[0.8rem] leading-snug sm:whitespace-normal', on ? 'opacity-90' : 'text-ink-soft')}>{body}</span>}
        </span>
        {on && <Check className="h-4 w-4 shrink-0 animate-stamp-in sm:hidden" strokeWidth={3} />}
      </button>
    );
  return (
          <button
      type="button"
      role="radio"
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative flex h-full w-full flex-col items-start rounded-lg border-2 border-ink p-3 text-left transition-[transform,box-shadow,background-color] duration-150 disabled:opacity-40',
        on ? cn(a.bg, a.on, 'shadow-print-sm -translate-y-0.5') : 'bg-card hover:-translate-y-px'
      )}
    >
      <span className="flex w-full items-center justify-between">
        <span className={cn('grid h-8 w-8 place-items-center rounded-md border-2', on ? 'border-current bg-paper/20' : 'border-ink')}>{icon}</span>
        {on && <Check className="h-4 w-4 animate-stamp-in" strokeWidth={3} />}
      </span>
      {visual && <span className="mt-2 block w-full">{visual}</span>}
      <span className="mt-2 block font-display text-[1.05rem] font-bold leading-tight">{title}</span>
      {body && <span className={cn('mt-0.5 block text-[0.8rem] leading-snug', on ? 'opacity-90' : 'text-ink-soft')}>{body}</span>}
    </button>
  );
}

