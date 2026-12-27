'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Flame, Heart, Swords } from 'lucide-react';

import type { CatalogAccent, CatalogGameId } from '@/lib/play/catalog';
import { cn } from '@/lib/utils';

const STAGE_TINT: Record<CatalogAccent, string> = {
  pink: 'bg-pink/[0.11]',
  cobalt: 'bg-cobalt/[0.11]',
  kelly: 'bg-kelly/[0.11]',
  sun: 'bg-sun/[0.16]',
  tomato: 'bg-tomato/[0.11]',
};

const FLAG_ROTATION = [
  { src: '/flags/jp.svg', right: 'Japan', wrong: 'Palau' },
  { src: '/flags/br.svg', right: 'Brazil', wrong: 'Jamaica' },
  { src: '/flags/fr.svg', right: 'France', wrong: 'Italy' },
] as const;

/**
 * Large, living, tactile, theme-aware mini-board illustration stage for each game.
 * Every game has a signature GPU-composited animation that brings its core mechanic
 * to life on both mobile and desktop (automatically paused under prefers-reduced-motion).
 */
export function GameVisual({
  id,
  accent,
  size = 'card',
  className,
}: {
  id: CatalogGameId;
  accent: CatalogAccent;
  size?: 'compact' | 'card' | 'hero';
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none relative flex w-full select-none items-center justify-center overflow-hidden rounded-xl border-2 border-ink/85 bg-paper shadow-[inset_0_0_0_1px_hsl(var(--line)/0.08)]',
        STAGE_TINT[accent],
        size === 'compact' && 'h-[6.25rem] px-3 py-2',
        size === 'card' && 'h-[8.75rem] px-4 py-3 sm:h-[9.5rem]',
        size === 'hero' && 'h-[10.75rem] px-4 py-4 sm:h-[11.75rem]',
        className
      )}
    >
      {/* Subtle editorial dot pattern backdrop */}
      <span
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage: 'radial-gradient(hsl(var(--ink)) 1px, transparent 1px)',
          backgroundSize: '12px 12px',
        }}
      />
      <div
        className={cn(
          'relative z-10 flex items-center justify-center transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.5,.5,1)] group-hover:scale-[1.04]',
          size === 'compact' && 'scale-[0.86]',
          size === 'hero' && 'scale-[1.08] sm:scale-[1.16]'
        )}
      >
        {renderScene(id)}
      </div>
    </div>
  );
}

function StampChip({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      style={style}
      className={cn(
        'rounded-md border-2 border-ink px-1.5 py-0.5 font-display text-[0.65rem] font-black uppercase leading-none shadow-[2px_2px_0_var(--shadow-ink)]',
        className
      )}
    >
      {children}
    </span>
  );
}

function FlagScene() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = window.setInterval(() => setIdx((n) => (n + 1) % FLAG_ROTATION.length), 2600);
    return () => window.clearInterval(t);
  }, []);

  const item = FLAG_ROTATION[idx];

  return (
    <div className="relative flex items-center gap-3">
      <div
        key={item.src}
        className="gv-float relative overflow-hidden rounded-lg border-2 border-ink bg-card shadow-print-sm"
        style={{ '--r': '-2deg' } as CSSProperties}
      >
        {/* Real SVG world flag from public/flags */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.src} alt="" className="block h-[4.4rem] w-[6.6rem] object-cover transition-opacity duration-300" />
      </div>
      <div className="flex flex-col gap-1">
        <span className="gv-card-pulse rounded-md border-2 border-ink bg-kelly px-2 py-1 font-display text-[0.62rem] font-black text-on-kelly shadow-print-sm">
          {item.right} ✓
        </span>
        <span className="rounded-md border-[1.5px] border-ink/45 bg-card px-2 py-0.5 font-display text-[0.58rem] font-bold text-ink-soft">
          {item.wrong}
        </span>
        <StampChip
          className="gv-stamp-pop self-start bg-sun text-on-sun"
          style={{ '--r': '3deg' } as CSSProperties}
        >
          +200
        </StampChip>
      </div>
    </div>
  );
}

function renderScene(id: CatalogGameId): ReactNode {
  switch (id) {
    case 'solo':
      return (
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex gap-1">
            {(['absent', 'present', 'absent', 'correct', 'absent'] as const).map((s, i) => (
              <span key={`r1-${i}`} className="tile h-8 w-8 rounded-[5px] border-2 text-sm" data-state={s}>
                {'SLATE'[i]}
              </span>
            ))}
          </div>
          <div className="flex gap-1">
            {(['correct', 'correct', 'correct', 'correct', 'correct'] as const).map((s, i) => (
              <span
                key={`r2-${i}`}
                className="gv-tile-wave tile h-8 w-8 rounded-[5px] border-2 text-sm"
                data-state={s}
                style={{ '--d': `${i * 110}ms` } as CSSProperties}
              >
                {'WORDS'[i]}
              </span>
            ))}
          </div>
        </div>
      );

    case 'multiplayer':
      return (
        <div className="flex items-center gap-2.5">
          <div
            className="gv-float flex flex-col items-center gap-1 rounded-lg border-2 border-ink bg-card p-2 shadow-print-sm"
            style={{ '--r': '-1.5deg', '--d': '0ms' } as CSSProperties}
          >
            <span className="font-display text-[0.58rem] font-black uppercase text-cobalt">You</span>
            <div className="grid grid-cols-5 gap-[2px]">
              {(['absent', 'present', 'absent', 'correct', 'absent', 'correct', 'correct', 'correct', 'correct', 'correct'] as const).map((s, i) => (
                <span key={i} className="tile h-3.5 w-3.5 rounded-[2px] border text-[0px]" data-state={s} />
              ))}
            </div>
          </div>
          <span className="gv-clash grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-cobalt text-on-cobalt shadow-print-sm">
            <Swords className="h-4 w-4" />
          </span>
          <div
            className="gv-float flex flex-col items-center gap-1 rounded-lg border-2 border-ink bg-card p-2 shadow-print-sm"
            style={{ '--r': '1.5deg', '--d': '900ms' } as CSSProperties}
          >
            <span className="font-display text-[0.58rem] font-black uppercase text-pink">Rival</span>
            <div className="grid grid-cols-5 gap-[2px]">
              {(['absent', 'absent', 'present', 'absent', 'present', 'correct', 'present', 'absent', 'correct', 'absent'] as const).map((s, i) => (
                <span key={i} className="tile h-3.5 w-3.5 rounded-[2px] border text-[0px]" data-state={s} />
              ))}
            </div>
          </div>
        </div>
      );

    case 'speed':
      return (
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <div className="flex gap-1">
              {'FAST'.split('').map((ch, i) => (
                <span
                  key={i}
                  className="gv-tile-wave tile h-8 w-8 rounded-[5px] border-2 text-sm"
                  data-state="correct"
                  style={{ '--d': `${i * 95}ms` } as CSSProperties}
                >
                  {ch}
                </span>
              ))}
            </div>
            <StampChip
              className="gv-stamp-pop bg-sun text-on-sun"
              style={{ '--r': '-6deg' } as CSSProperties}
            >
              +16s
            </StampChip>
          </div>
          <div className="flex w-44 items-center gap-2">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
              <div className="gv-drain h-full w-full bg-tomato" />
            </div>
            <span className="inline-flex items-center gap-0.5 font-display text-xs font-black text-tomato">
              <Flame className="gv-flame h-3.5 w-3.5 fill-current" /> ×4
            </span>
          </div>
        </div>
      );

    case 'taboo':
      return (
        <div className="relative flex items-center gap-3">
          <div
            className="gv-float flex w-36 flex-col gap-1.5 rounded-lg border-2 border-ink bg-card p-2.5 shadow-print-sm"
            style={{ '--r': '-2deg' } as CSSProperties}
          >
            <div className="rounded border-[1.5px] border-ink bg-sun px-2 py-1 text-center font-display text-xs font-black uppercase tracking-wider text-on-sun">
              BRUNCH
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="gv-redact-sweep h-2 w-14 rounded-[2px] bg-ink" style={{ '--d': '0ms' } as CSSProperties} />
                <span className="text-[0.52rem] font-black uppercase text-tomato">NO</span>
              </div>
              <div className="gv-redact-sweep h-2 w-24 rounded-[2px] bg-ink/90" style={{ '--d': '180ms' } as CSSProperties} />
              <div className="gv-redact-sweep h-2 w-20 rounded-[2px] bg-ink/80" style={{ '--d': '360ms' } as CSSProperties} />
              <div className="gv-redact-sweep h-2 w-[6.5rem] rounded-[2px] bg-ink/75" style={{ '--d': '540ms' } as CSSProperties} />
            </div>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <StampChip
              className="gv-stamp-pop bg-kelly text-on-kelly"
              style={{ '--r': '6deg', '--d': '0ms' } as CSSProperties}
            >
              +1 HIT
            </StampChip>
            <StampChip
              className="gv-stamp-pop bg-tomato text-on-tomato"
              style={{ '--r': '-6deg', '--d': '1400ms' } as CSSProperties}
            >
              BUZZ!
            </StampChip>
          </div>
        </div>
      );

    case 'wavelength':
      return (
        <div className="flex flex-col items-center gap-1">
          <div className="relative">
            <svg viewBox="0 0 180 100" className="h-[5.4rem] w-[10.5rem]">
              <path d="M16 88 A74 74 0 0 1 164 88 Z" fill="hsl(var(--paper-raised))" stroke="hsl(var(--ink))" strokeWidth="3.5" />
              <path d="M90 88 L112 17 A74 74 0 0 1 154 50 Z" fill="hsl(var(--sun))" />
              <path d="M90 88 L120 20 A74 74 0 0 1 146 42 Z" fill="hsl(var(--cobalt))" />
              <path d="M90 88 L128 24 A74 74 0 0 1 139 34 Z" fill="hsl(var(--kelly))" />
              <line x1="10" y1="88" x2="170" y2="88" stroke="hsl(var(--ink))" strokeWidth="3.5" strokeLinecap="round" />
              <g className="gv-dial-needle">
                <line x1="90" y1="88" x2="133" y2="30" stroke="hsl(var(--tomato))" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="133" cy="30" r="5.5" fill="hsl(var(--tomato))" stroke="hsl(var(--ink))" strokeWidth="2" />
              </g>
              <circle cx="90" cy="88" r="10" fill="hsl(var(--ink))" stroke="hsl(var(--paper-raised))" strokeWidth="2.5" />
            </svg>
            <StampChip
              className="gv-stamp-pop absolute -right-2 top-1 bg-kelly text-on-kelly"
              style={{ '--r': '6deg', '--d': '600ms' } as CSSProperties}
            >
              +4
            </StampChip>
          </div>
          <div className="flex w-44 items-center justify-between text-[0.6rem] font-black uppercase">
            <span className="rounded border border-ink/40 bg-card px-1.5 py-0.5 text-cobalt">Cold</span>
            <span className="font-display italic text-ink-soft">“Campfire”</span>
            <span className="rounded border border-ink/40 bg-card px-1.5 py-0.5 text-pink">Hot</span>
          </div>
        </div>
      );

    case 'spymaster':
      return (
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-1.5">
            <StampChip
              className="gv-stamp-pop bg-cobalt text-on-cobalt"
              style={{ '--r': '-2deg' } as CSSProperties}
            >
              OCEAN · 3
            </StampChip>
            <span className="rounded border border-ink/35 bg-card px-1.5 py-0.5 text-[0.58rem] font-black text-ink-soft">5×5 Key</span>
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-lg border-2 border-ink bg-card p-1.5 shadow-print-sm">
            {(
              [
                { w: 'CORAL', cls: 'bg-cobalt text-on-cobalt gv-card-pulse', b: 'C', d: 0 },
                { w: 'ANCHOR', cls: 'bg-cobalt/25 text-ink gv-card-pulse', b: 'C', d: 350 },
                { w: 'CROWN', cls: 'bg-pink text-on-pink', b: 'P', d: 0 },
                { w: 'DESK', cls: 'bg-paper-sunk text-ink-soft', b: '·', d: 0 },
                { w: 'TIDE', cls: 'bg-cobalt/25 text-ink gv-card-pulse', b: 'C', d: 700 },
                { w: 'SHADOW', cls: 'bg-tomato text-on-tomato gv-wiggle', b: '✕', d: 400 },
                { w: 'LENS', cls: 'bg-paper-sunk text-ink-soft', b: '·', d: 0 },
                { w: 'VELVET', cls: 'bg-pink/25 text-ink', b: 'P', d: 0 },
              ] as const
            ).map((tile) => (
              <span
                key={tile.w}
                style={{ '--d': `${tile.d}ms`, '--r': '0deg' } as CSSProperties}
                className={cn(
                  'relative flex h-7 w-12 items-center justify-center rounded-[4px] border-[1.5px] border-ink font-display text-[0.5rem] font-black tracking-tight',
                  tile.cls
                )}
              >
                {tile.w}
                <span className="absolute right-[2px] top-[1px] text-[0.42rem] font-black opacity-85">{tile.b}</span>
              </span>
            ))}
          </div>
        </div>
      );

    case 'bomb':
      return (
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2.5">
            <div className="gv-sizzle rounded-xl border-2 border-ink bg-ink px-3.5 py-1.5 font-display text-lg font-black tracking-[0.22em] text-paper shadow-[3px_3px_0_hsl(var(--tomato))]">
              STR
            </div>
            <div className="flex flex-col items-start gap-1">
              <div
                className="gv-stamp-pop rounded-md border-2 border-ink bg-kelly px-2 py-0.5 font-display text-xs font-black tracking-wider text-on-kelly shadow-print-sm"
                style={{ '--r': '0deg' } as CSSProperties}
              >
                STRONG ✓
              </div>
              <div className="flex items-center gap-1 text-tomato">
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    className="gv-heartbeat h-3.5 w-3.5 fill-current stroke-ink stroke-[2]"
                    style={{ '--d': `${i * 180}ms` } as CSSProperties}
                  />
                ))}
                <span className="ml-1 font-display text-[0.65rem] font-black text-ink">6s</span>
              </div>
            </div>
          </div>
          <div className="h-2.5 w-44 overflow-hidden rounded-full border-2 border-ink bg-card">
            <div className="gv-drain h-full w-full bg-tomato" />
          </div>
        </div>
      );

    case 'connections':
      return (
        <div className="flex w-52 flex-col gap-1">
          <div
            className="gv-stamp-pop game-band-0 rounded-md border-2 px-2 py-1 text-center"
            style={{ '--r': '0deg' } as CSSProperties}
          >
            <p className="font-display text-[0.6rem] font-black uppercase leading-none">Coffee Orders</p>
            <p className="mt-0.5 text-[0.48rem] font-bold opacity-85">LATTE · MOCHA · BREW · DRIP</p>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {['PRESS', 'SCOOP', 'LEAD', 'DESK', 'BOLD', 'PRINT', 'FONT', 'COPY'].map((w, i) => (
              <span
                key={w}
                style={{ '--d': `${i * 120}ms` } as CSSProperties}
                className={cn(
                  'rounded border-[1.5px] border-ink py-1 text-center font-display text-[0.48rem] font-black',
                  i < 2 ? 'gv-card-pulse bg-ink text-on-ink' : 'bg-card text-ink'
                )}
              >
                {w}
              </span>
            ))}
          </div>
        </div>
      );

    case 'quiz':
      return (
        <div className="relative flex w-52 flex-col gap-1.5 rounded-lg border-2 border-ink bg-card p-2 shadow-print-sm">
          <div className="flex items-center justify-between gap-1">
            <span className="font-display text-[0.6rem] font-black uppercase text-pink">Pop Press</span>
            <StampChip
              className="gv-wiggle bg-sun px-1 py-0.5 text-[0.52rem] text-on-sun"
              style={{ '--r': '-3deg' } as CSSProperties}
            >
              2× Final
            </StampChip>
          </div>
          <div className="grid grid-cols-2 gap-1">
            <span className="rounded border-[1.5px] border-ink/30 bg-ink/85 px-1.5 py-1 text-center text-[0.52rem] font-black text-paper/45 line-through">
              50/50
            </span>
            <span className="gv-card-pulse rounded border-[1.5px] border-ink bg-kelly px-1.5 py-1 text-center text-[0.54rem] font-black text-on-kelly">
              B · Venus ✓
            </span>
            <span className="rounded border-[1.5px] border-ink/40 bg-paper px-1.5 py-1 text-center text-[0.52rem] font-bold text-ink">
              C · Mars
            </span>
            <span className="rounded border-[1.5px] border-ink/30 bg-ink/85 px-1.5 py-1 text-center text-[0.52rem] font-black text-paper/45 line-through">
              50/50
            </span>
          </div>
        </div>
      );

    case 'flags':
      return <FlagScene />;

    case 'outline':
      return (
        <div className="flex items-center gap-3">
          <div className="relative grid h-[5rem] w-[5.8rem] place-items-center overflow-hidden rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
            <span className="gv-scan pointer-events-none absolute inset-x-0 h-1 bg-kelly" />
            <svg
              viewBox="0 0 64 56"
              className="gv-float h-14 w-16 fill-kelly stroke-ink"
              strokeWidth="2.2"
              strokeLinejoin="round"
              style={{ '--r': '0deg' } as CSSProperties}
            >
              <path d="M18 6 L34 9 L44 6 L54 16 L47 26 L53 38 L42 46 L34 50 L27 42 L15 44 L11 33 L18 25 L12 14 Z" />
            </svg>
          </div>
          <div className="flex flex-col gap-1.5">
            <StampChip className="gv-nudge-ne bg-sun text-on-sun">↗ NE · 420 km</StampChip>
            <div className="flex items-center gap-1">
              <div className="h-2.5 w-20 overflow-hidden rounded-full border-[1.5px] border-ink bg-card">
                <div className="gv-fill-bar h-full w-[92%] bg-kelly" />
              </div>
              <span className="font-display text-[0.65rem] font-black text-ink">92%</span>
            </div>
            <span className="text-[0.58rem] font-extrabold text-ink-soft">6 tries · Compass</span>
          </div>
        </div>
      );

    case 'imposter':
      return (
        <div className="flex items-center gap-2">
          <div
            className="gv-float flex h-[5.2rem] w-14 flex-col items-center justify-between rounded-lg border-2 border-ink bg-card p-1.5 shadow-print-sm"
            style={{ '--r': '-3deg', '--d': '0ms' } as CSSProperties}
          >
            <span className="text-[0.46rem] font-black uppercase text-ink-soft">Crew</span>
            <span className="font-display text-[0.65rem] font-black text-ink">COFFEE</span>
            <span className="h-1.5 w-6 rounded-full bg-kelly" />
          </div>
          <div
            className="gv-wiggle flex h-[5.6rem] w-16 flex-col items-center justify-between rounded-lg border-2 border-ink bg-tomato p-1.5 text-on-tomato shadow-print"
            style={{ '--r': '3deg', '--d': '200ms' } as CSSProperties}
          >
            <span className="text-[0.46rem] font-black uppercase opacity-85">Bluffer</span>
            <span className="font-display text-lg font-black leading-none">?!</span>
            <span className="rounded bg-ink/25 px-1 text-[0.46rem] font-black uppercase">Imposter</span>
          </div>
          <div
            className="gv-float flex h-[5.2rem] w-14 flex-col items-center justify-between rounded-lg border-2 border-ink bg-card p-1.5 shadow-print-sm"
            style={{ '--r': '-2deg', '--d': '700ms' } as CSSProperties}
          >
            <span className="text-[0.46rem] font-black uppercase text-ink-soft">Crew</span>
            <span className="font-display text-[0.65rem] font-black text-ink">COFFEE</span>
            <span className="h-1.5 w-6 rounded-full bg-kelly" />
          </div>
        </div>
      );

    case 'crossword':
      return (
        <div className="flex items-center gap-3">
          <div className="grid grid-cols-5 gap-[2px] rounded-md border-2 border-ink bg-ink p-[3px] shadow-print-sm">
            {['P', 'R', 'E', 'S', 'S', '#', 'A', '#', '#', 'T', 'W', 'O', 'R', 'D', 'A', '#', 'C', '#', '#', 'R'].map((c, i) => (
              <span
                key={i}
                style={i < 5 ? ({ '--d': `${i * 110}ms` } as CSSProperties) : undefined}
                className={cn(
                  'grid h-5 w-5 place-items-center rounded-[2px] font-display text-[0.62rem] font-black leading-none',
                  c === '#' ? 'bg-ink' : i < 5 ? 'gv-tile-wave bg-kelly text-on-kelly' : 'bg-paper text-ink'
                )}
              >
                {c === '#' ? '' : c}
              </span>
            ))}
          </div>
          <div className="flex max-w-[6.5rem] flex-col gap-1">
            <StampChip
              className="gv-stamp-pop self-start bg-cobalt text-on-cobalt"
              style={{ '--r': '-2deg' } as CSSProperties}
            >
              1 Across
            </StampChip>
            <span className="text-[0.62rem] font-bold leading-tight text-ink">
              Newspaper printing machine
            </span>
          </div>
        </div>
      );

    case 'rack':
      return (
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-1.5">
            {'PLANT'.split('').map((c, i) => (
              <span
                key={i}
                className="gv-tile-wave tile h-7 w-7 rounded-[4px] border-2 text-xs"
                data-state="correct"
                style={{ '--d': `${i * 100}ms` } as CSSProperties}
              >
                {c}
              </span>
            ))}
            <StampChip
              className="gv-stamp-pop bg-sun text-on-sun"
              style={{ '--r': '-3deg' } as CSSProperties}
            >
              +800
            </StampChip>
          </div>
          <div className="flex items-end">
            {'PLANET'.split('').map((c, i) => (
              <span
                key={i}
                className="gv-float -ml-1 grid h-8 w-7 place-items-center rounded-md border-2 border-ink bg-card font-display text-sm font-black text-ink shadow-print-sm first:ml-0"
                style={{ '--r': `${(i - 2.5) * 4.5}deg`, '--d': `${i * 140}ms` } as CSSProperties}
              >
                {c}
              </span>
            ))}
          </div>
        </div>
      );

    case 'trail':
      return (
        <div className="flex items-center gap-3">
          <div className="relative rounded-lg border-2 border-ink bg-card p-1.5 shadow-print-sm">
            <div className="grid grid-cols-4 gap-1">
              {['C', 'A', 'T', 'S', 'O', 'R', 'E', 'P', 'L', 'I', 'N', 'D'].map((ch, i) => {
                const order = i === 0 ? 0 : i === 1 ? 1 : i === 5 ? 2 : i === 6 ? 3 : -1;
                return (
                  <span
                    key={i}
                    style={order >= 0 ? ({ '--d': `${order * 160}ms` } as CSSProperties) : undefined}
                    className={cn(
                      'grid h-6 w-6 place-items-center rounded-[4px] border-[1.5px] border-ink font-display text-[0.68rem] font-black',
                      order >= 0 ? 'gv-tile-wave bg-kelly text-on-kelly' : 'bg-paper text-ink'
                    )}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>
            <svg viewBox="0 0 108 80" className="pointer-events-none absolute inset-1.5 h-[calc(100%-0.75rem)] w-[calc(100%-0.75rem)]">
              <polyline
                points="12,12 40,12 40,40 68,40"
                fill="none"
                stroke="hsl(var(--ink))"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.45"
                className="gv-path-draw"
              />
            </svg>
          </div>
          <div className="flex flex-col gap-1">
            <StampChip
              className="gv-stamp-pop bg-kelly text-on-kelly"
              style={{ '--r': '-3deg' } as CSSProperties}
            >
              CARE
            </StampChip>
            <span className="text-[0.6rem] font-black text-ink-soft">Swipe path</span>
          </div>
        </div>
      );

    case 'splice':
      return (
        <div className="flex flex-col items-center gap-2">
          <div className="relative flex h-14 w-44 items-center justify-center rounded-lg border-2 border-ink bg-card px-3 shadow-print-sm">
            <div className="flex items-center gap-1">
              <span className="flex overflow-hidden rounded-md border-2 border-ink shadow-print-sm">
                <span className="grid h-8 w-7 place-items-center bg-cobalt font-display text-sm font-black text-on-cobalt">P</span>
                <span className="grid h-8 w-7 place-items-center border-l border-ink/40 bg-cobalt font-display text-sm font-black text-on-cobalt">L</span>
              </span>
              <span className="gv-splice-snap flex overflow-hidden rounded-md border-2 border-ink shadow-print-sm">
                <span className="grid h-8 w-7 place-items-center bg-kelly font-display text-sm font-black text-on-kelly">A</span>
                <span className="grid h-8 w-7 place-items-center border-l border-ink/40 bg-kelly font-display text-sm font-black text-on-kelly">Y</span>
              </span>
            </div>
          </div>
          <span className="text-[0.6rem] font-black uppercase tracking-wider text-ink-soft">Snap blocks into words</span>
        </div>
      );

    case 'asks':
      return (
        <div className="flex w-52 flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <div className="flex gap-1">
              {'?????'.split('').map((c, i) => (
                <span
                  key={i}
                  className="gv-float grid h-6 w-5 place-items-center rounded-[4px] border-[1.5px] border-ink bg-card font-display text-xs font-black text-ink"
                  style={{ '--r': `${i % 2 ? 4 : -4}deg`, '--d': `${i * 140}ms` } as CSSProperties}
                >
                  {c}
                </span>
              ))}
            </div>
            <StampChip
              className="gv-stamp-pop bg-pink text-on-pink"
              style={{ '--r': '3deg' } as CSSProperties}
            >
              21 Left
            </StampChip>
          </div>
          <div className="flex flex-col gap-1 text-[0.62rem] font-bold">
            <span className="gv-bubble-1 self-start rounded-xl rounded-bl-sm border-[1.5px] border-ink bg-card px-2 py-0.5 text-ink shadow-print-sm">
              “Is it alive?”
            </span>
            <span className="gv-bubble-2 self-end rounded-xl rounded-br-sm border-[1.5px] border-ink bg-cobalt px-2 py-0.5 text-on-cobalt shadow-print-sm">
              Sometimes
            </span>
          </div>
        </div>
      );
  }
}
