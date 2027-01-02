'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Heart, Swords } from 'lucide-react';

import type { CatalogAccent, CatalogGameId } from '@/lib/play/catalog';
import {
  GreekFlagStamp,
  GreekMeanderBand,
  SpanishAzulejoBand,
  SpanishFlagStamp,
  WordMatesBuddy,
} from '@/components/play/phrasebook-art';
import { cn } from '@/lib/utils';

const STAGE_TINT: Record<CatalogAccent, string> = {
  pink: 'bg-pink/[0.11]',
  cobalt: 'bg-cobalt/[0.11]',
  kelly: 'bg-kelly/[0.11]',
  sun: 'bg-sun/[0.16]',
  tomato: 'bg-tomato/[0.11]',
};

const FLAG_ROTATION = [
  { src: '/flags/jp.svg', name: 'Japan' },
  { src: '/flags/br.svg', name: 'Brazil' },
  { src: '/flags/fr.svg', name: 'France' },
] as const;

/**
 * Clean, iconic, animated mini-visual for each game.
 * Kept intentionally simple (2-3 bold visual elements max, zero tiny micro-text)
 * so every game reads in a fraction of a second on both mobile and desktop.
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
        id === 'greek'
          ? 'bg-[#EAF3FD] dark:bg-[#0D1E33]'
          : id === 'spanish'
            ? 'bg-[#FFF3CF] dark:bg-[#261611]'
            : STAGE_TINT[accent],
        size === 'compact' && 'h-[5.75rem] px-3 py-2',
        size === 'card' && 'h-[8rem] px-4 py-3 sm:h-[8.75rem]',
        size === 'hero' && 'h-[9.75rem] px-4 py-4 sm:h-[10.75rem]',
        className
      )}
    >
      {id === 'greek' && (
        <span
          className="absolute inset-0 opacity-45"
          style={{
            backgroundImage:
              'repeating-linear-gradient(180deg, transparent 0px, transparent 10px, rgba(13,94,175,0.16) 10px, rgba(13,94,175,0.16) 20px)',
          }}
        />
      )}
      {id === 'spanish' && (
        <span
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(198,11,30,0.22) 0%, rgba(198,11,30,0.22) 18%, rgba(245,192,0,0.26) 18%, rgba(245,192,0,0.26) 82%, rgba(198,11,30,0.22) 82%, rgba(198,11,30,0.22) 100%)',
          }}
        />
      )}
      <span
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: 'radial-gradient(hsl(var(--ink)) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />
      <div
        className={cn(
          'relative z-10 flex items-center justify-center transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.5,.5,1)] group-hover:scale-[1.04]',
          size === 'compact' && 'scale-[0.88]',
          size === 'hero' && 'scale-[1.1] sm:scale-[1.18]'
        )}
      >
        {renderScene(id)}
      </div>
      {id === 'greek' && (
        <GreekMeanderBand className="absolute inset-x-0 bottom-0 border-t-[1.5px] border-ink" />
      )}
      {id === 'spanish' && (
        <SpanishAzulejoBand className="absolute inset-x-0 bottom-0 border-t-[1.5px] border-ink" />
      )}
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
        'rounded-md border-2 border-ink px-2 py-0.5 font-display text-xs font-black uppercase leading-none shadow-[2px_2px_0_var(--shadow-ink)]',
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
    <div className="flex items-center gap-3.5">
      <div
        key={item.src}
        className="gv-float overflow-hidden rounded-lg border-2 border-ink bg-card shadow-print-sm"
        style={{ '--r': '-2deg' } as CSSProperties}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.src} alt="" className="block h-[4.2rem] w-[6.3rem] object-cover" draggable={false} />
      </div>
      <StampChip
        className="gv-stamp-pop bg-kelly px-2.5 py-1 text-on-kelly"
        style={{ '--r': '3deg' } as CSSProperties}
      >
        {item.name} ✓
      </StampChip>
    </div>
  );
}

function renderScene(id: CatalogGameId): ReactNode {
  switch (id) {
    case 'solo':
      return (
        <div className="flex gap-1.5">
          {(['correct', 'present', 'absent', 'correct', 'correct'] as const).map((s, i) => (
            <span
              key={i}
              className="gv-tile-wave tile h-9 w-9 rounded-[6px] border-2 text-base"
              data-state={s}
              style={{ '--d': `${i * 110}ms` } as CSSProperties}
            >
              {'WORDS'[i]}
            </span>
          ))}
        </div>
      );

    case 'multiplayer':
      return (
        <div className="flex items-center gap-3">
          <div
            className="gv-float flex gap-1 rounded-lg border-2 border-ink bg-card p-1.5 shadow-print-sm"
            style={{ '--r': '-2deg', '--d': '0ms' } as CSSProperties}
          >
            {(['correct', 'correct', 'present'] as const).map((s, i) => (
              <span key={i} className="tile h-6 w-6 rounded-[4px] border-[1.5px] text-[0px]" data-state={s} />
            ))}
          </div>
          <span className="gv-clash grid h-9 w-9 place-items-center rounded-full border-2 border-ink bg-cobalt text-on-cobalt shadow-print-sm">
            <Swords className="h-4 w-4" />
          </span>
          <div
            className="gv-float flex gap-1 rounded-lg border-2 border-ink bg-card p-1.5 shadow-print-sm"
            style={{ '--r': '2deg', '--d': '900ms' } as CSSProperties}
          >
            {(['absent', 'present', 'correct'] as const).map((s, i) => (
              <span key={i} className="tile h-6 w-6 rounded-[4px] border-[1.5px] text-[0px]" data-state={s} />
            ))}
          </div>
        </div>
      );

    case 'speed':
      return (
        <div className="flex flex-col items-center gap-2.5">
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
            <StampChip className="gv-stamp-pop bg-sun text-on-sun" style={{ '--r': '-6deg' } as CSSProperties}>
              +16s
            </StampChip>
          </div>
          <div className="h-2.5 w-44 overflow-hidden rounded-full border-2 border-ink bg-card">
            <div className="gv-drain h-full w-full bg-tomato" />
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
            <div className="space-y-1.5 pt-0.5">
              <div className="gv-redact-sweep h-2.5 w-24 rounded-[2px] bg-ink" style={{ '--d': '0ms' } as CSSProperties} />
              <div className="gv-redact-sweep h-2.5 w-20 rounded-[2px] bg-ink/85" style={{ '--d': '220ms' } as CSSProperties} />
              <div className="gv-redact-sweep h-2.5 w-[6.5rem] rounded-[2px] bg-ink/75" style={{ '--d': '440ms' } as CSSProperties} />
            </div>
          </div>
          <StampChip
            className="gv-stamp-pop bg-tomato px-2.5 py-1 text-on-tomato"
            style={{ '--r': '6deg' } as CSSProperties}
          >
            DON’T SAY
          </StampChip>
        </div>
      );

    case 'wavelength':
      return (
        <div className="flex flex-col items-center gap-1">
          <div className="relative">
            <svg viewBox="0 0 180 96" className="h-[5.2rem] w-[10.2rem]">
              <path d="M18 86 A72 72 0 0 1 162 86 Z" fill="hsl(var(--paper-raised))" stroke="hsl(var(--ink))" strokeWidth="3.5" />
              <path d="M90 86 L111 17 A72 72 0 0 1 152 49 Z" fill="hsl(var(--sun))" />
              <path d="M90 86 L119 20 A72 72 0 0 1 144 41 Z" fill="hsl(var(--cobalt))" />
              <path d="M90 86 L127 24 A72 72 0 0 1 138 34 Z" fill="hsl(var(--kelly))" />
              <line x1="12" y1="86" x2="168" y2="86" stroke="hsl(var(--ink))" strokeWidth="3.5" strokeLinecap="round" />
              <g className="gv-dial-needle">
                <line x1="90" y1="86" x2="132" y2="29" stroke="hsl(var(--tomato))" strokeWidth="4.5" strokeLinecap="round" />
                <circle cx="132" cy="29" r="5.5" fill="hsl(var(--tomato))" stroke="hsl(var(--ink))" strokeWidth="2" />
              </g>
              <circle cx="90" cy="86" r="10" fill="hsl(var(--ink))" stroke="hsl(var(--paper-raised))" strokeWidth="2.5" />
            </svg>
            <StampChip
              className="gv-stamp-pop absolute -right-1 top-1 bg-kelly text-on-kelly"
              style={{ '--r': '6deg', '--d': '600ms' } as CSSProperties}
            >
              +4
            </StampChip>
          </div>
          <div className="flex w-40 items-center justify-between text-[0.65rem] font-black uppercase">
            <span className="text-cobalt">Cold</span>
            <span className="text-pink">Hot</span>
          </div>
        </div>
      );

    case 'spymaster':
      return (
        <div className="flex items-center gap-4">
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
            {(
              [
                { cls: 'bg-cobalt text-on-cobalt gv-card-pulse', b: 'C', d: 0 },
                { cls: 'bg-paper-sunk text-ink-soft', b: '·', d: 0 },
                { cls: 'bg-pink text-on-pink', b: 'P', d: 0 },
                { cls: 'bg-paper-sunk text-ink-soft', b: '·', d: 0 },
                { cls: 'bg-tomato text-on-tomato gv-wiggle', b: '✕', d: 300 },
                { cls: 'bg-cobalt text-on-cobalt gv-card-pulse', b: 'C', d: 350 },
                { cls: 'bg-pink text-on-pink', b: 'P', d: 0 },
                { cls: 'bg-cobalt text-on-cobalt gv-card-pulse', b: 'C', d: 700 },
                { cls: 'bg-paper-sunk text-ink-soft', b: '·', d: 0 },
              ] as const
            ).map((tile, i) => (
              <span
                key={i}
                style={{ '--d': `${tile.d}ms`, '--r': '0deg' } as CSSProperties}
                className={cn(
                  'grid h-6 w-8 place-items-center rounded-[4px] border-[1.5px] border-ink font-display text-xs font-black',
                  tile.cls
                )}
              >
                {tile.b}
              </span>
            ))}
          </div>
          <StampChip className="gv-stamp-pop bg-cobalt px-2.5 py-1 text-on-cobalt" style={{ '--r': '-3deg' } as CSSProperties}>
            OCEAN · 3
          </StampChip>
        </div>
      );

    case 'bomb':
      return (
        <div className="flex flex-col items-center gap-2.5">
          <div className="flex items-center gap-3.5">
            <div className="gv-sizzle rounded-xl border-2 border-ink bg-ink px-4 py-1.5 font-display text-xl font-black tracking-[0.22em] text-paper shadow-[3px_3px_0_hsl(var(--tomato))]">
              STR
            </div>
            <div className="flex items-center gap-1 text-tomato">
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className="gv-heartbeat h-5 w-5 fill-current stroke-ink stroke-[2]"
                  style={{ '--d': `${i * 180}ms` } as CSSProperties}
                />
              ))}
            </div>
          </div>
          <div className="h-2.5 w-44 overflow-hidden rounded-full border-2 border-ink bg-card">
            <div className="gv-drain h-full w-full bg-tomato" />
          </div>
        </div>
      );

    case 'connections':
      return (
        <div className="flex w-48 flex-col gap-1.5">
          <div
            className="gv-stamp-pop game-band-0 rounded-lg border-2 py-1.5 text-center font-display text-xs font-black uppercase tracking-wide"
            style={{ '--r': '0deg' } as CSSProperties}
          >
            Coffee Orders
          </div>
          <div className="grid grid-cols-4 gap-1">
            {['LION', 'BEAR', 'WOLF', 'DEER'].map((w, i) => (
              <span
                key={w}
                style={{ '--d': `${i * 120}ms` } as CSSProperties}
                className={cn(
                  'rounded-md border-[1.5px] border-ink py-1.5 text-center font-display text-[0.58rem] font-black',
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
        <div className="relative flex items-center gap-3.5">
          <div className="grid w-36 grid-cols-2 gap-1.5 rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
            <span className="rounded-md border-[1.5px] border-ink/25 bg-ink/80 py-1.5 text-center font-display text-xs font-black text-paper/35 line-through">
              A
            </span>
            <span className="gv-card-pulse rounded-md border-2 border-ink bg-kelly py-1.5 text-center font-display text-xs font-black text-on-kelly">
              B ✓
            </span>
            <span className="rounded-md border-[1.5px] border-ink/50 bg-paper py-1.5 text-center font-display text-xs font-black text-ink">
              C
            </span>
            <span className="rounded-md border-[1.5px] border-ink/25 bg-ink/80 py-1.5 text-center font-display text-xs font-black text-paper/35 line-through">
              D
            </span>
          </div>
          <StampChip
            className="gv-wiggle bg-sun px-2.5 py-1 text-on-sun"
            style={{ '--r': '-5deg' } as CSSProperties}
          >
            2×
          </StampChip>
        </div>
      );

    case 'flags':
      return <FlagScene />;

    case 'outline':
      return (
        <div className="flex items-center gap-3.5">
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
          <StampChip className="gv-nudge-ne bg-sun px-2.5 py-1 text-on-sun">
            ↗ NE · 92%
          </StampChip>
        </div>
      );

    case 'imposter':
      return (
        <div className="flex items-center gap-2.5">
          <div
            className="gv-float grid h-[4.8rem] w-12 place-items-center rounded-lg border-2 border-ink bg-card font-display text-sm font-black text-ink shadow-print-sm"
            style={{ '--r': '-4deg', '--d': '0ms' } as CSSProperties}
          >
            TEA
          </div>
          <div
            className="gv-wiggle grid h-[5.2rem] w-14 place-items-center rounded-lg border-2 border-ink bg-tomato font-display text-2xl font-black text-on-tomato shadow-print"
            style={{ '--r': '4deg', '--d': '200ms' } as CSSProperties}
          >
            ?!
          </div>
          <div
            className="gv-float grid h-[4.8rem] w-12 place-items-center rounded-lg border-2 border-ink bg-card font-display text-sm font-black text-ink shadow-print-sm"
            style={{ '--r': '-3deg', '--d': '700ms' } as CSSProperties}
          >
            TEA
          </div>
        </div>
      );

    case 'crossword':
      return (
        <div className="grid grid-cols-4 gap-[3px] rounded-lg border-2 border-ink bg-ink p-1 shadow-print-sm">
          {['W', 'O', 'R', 'D', '#', 'A', '#', 'A', 'P', 'L', 'A', 'Y'].map((c, i) => (
            <span
              key={i}
              style={i < 4 ? ({ '--d': `${i * 110}ms` } as CSSProperties) : undefined}
              className={cn(
                'grid h-6 w-6 place-items-center rounded-[3px] font-display text-xs font-black leading-none',
                c === '#' ? 'bg-ink' : i < 4 ? 'gv-tile-wave bg-kelly text-on-kelly' : 'bg-paper text-ink'
              )}
            >
              {c === '#' ? '' : c}
            </span>
          ))}
        </div>
      );

    case 'rack':
      return (
        <div className="flex items-center gap-3">
          <div className="flex items-end">
            {'PLANET'.split('').map((c, i) => (
              <span
                key={i}
                className="gv-float -ml-1 grid h-10 w-8 place-items-center rounded-lg border-2 border-ink bg-card font-display text-base font-black text-ink shadow-print-sm first:ml-0"
                style={{ '--r': `${(i - 2.5) * 4.5}deg`, '--d': `${i * 140}ms` } as CSSProperties}
              >
                {c}
              </span>
            ))}
          </div>
          <StampChip className="gv-stamp-pop bg-sun text-on-sun" style={{ '--r': '5deg' } as CSSProperties}>
            +800
          </StampChip>
        </div>
      );

    case 'trail':
      return (
        <div className="relative rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
          <div className="grid grid-cols-3 gap-1.5">
            {['W', 'O', 'T', 'A', 'R', 'D', 'L', 'N', 'E'].map((ch, i) => {
              const order = i === 0 ? 0 : i === 1 ? 1 : i === 4 ? 2 : i === 5 ? 3 : -1;
              return (
                <span
                  key={i}
                  style={order >= 0 ? ({ '--d': `${order * 150}ms` } as CSSProperties) : undefined}
                  className={cn(
                    'grid h-7 w-7 place-items-center rounded-[5px] border-2 border-ink font-display text-xs font-black',
                    order >= 0 ? 'gv-tile-wave bg-kelly text-on-kelly' : 'bg-paper text-ink'
                  )}
                >
                  {ch}
                </span>
              );
            })}
          </div>
          <svg viewBox="0 0 96 96" className="pointer-events-none absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)]">
            <polyline
              points="14,14 48,14 48,48 82,48"
              fill="none"
              stroke="hsl(var(--ink))"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.4"
              className="gv-path-draw"
            />
          </svg>
        </div>
      );

    case 'splice':
      return (
        <div className="flex h-16 w-44 items-center justify-center rounded-xl border-2 border-ink bg-card px-3 shadow-print-sm">
          <div className="flex items-center gap-1">
            <span className="flex overflow-hidden rounded-md border-2 border-ink shadow-print-sm">
              <span className="grid h-9 w-8 place-items-center bg-cobalt font-display text-base font-black text-on-cobalt">P</span>
              <span className="grid h-9 w-8 place-items-center border-l border-ink/40 bg-cobalt font-display text-base font-black text-on-cobalt">L</span>
            </span>
            <span className="gv-splice-snap flex overflow-hidden rounded-md border-2 border-ink shadow-print-sm">
              <span className="grid h-9 w-8 place-items-center bg-kelly font-display text-base font-black text-on-kelly">A</span>
              <span className="grid h-9 w-8 place-items-center border-l border-ink/40 bg-kelly font-display text-base font-black text-on-kelly">Y</span>
            </span>
          </div>
        </div>
      );

    case 'asks':
      return (
        <div className="flex w-48 flex-col gap-2">
          <span className="gv-bubble-1 self-start rounded-xl rounded-bl-sm border-2 border-ink bg-card px-2.5 py-1 text-xs font-extrabold text-ink shadow-print-sm">
            “Is it alive?”
          </span>
          <div className="flex items-center justify-between gap-2">
            <StampChip className="gv-stamp-pop bg-pink text-on-pink" style={{ '--r': '-4deg' } as CSSProperties}>
              21?
            </StampChip>
            <span className="gv-bubble-2 rounded-xl rounded-br-sm border-2 border-ink bg-cobalt px-2.5 py-1 text-xs font-extrabold text-on-cobalt shadow-print-sm">
              Sometimes
            </span>
          </div>
        </div>
      );

    case 'atlas':
      return (
        <div className="flex items-center gap-3.5">
          <div className="relative grid h-[5rem] w-[5rem] place-items-center overflow-hidden rounded-full border-2 border-ink bg-cobalt/25 shadow-print-sm">
            <svg viewBox="0 0 80 80" className="gv-float h-full w-full" style={{ '--r': '0deg' } as CSSProperties}>
              <path d="M16 28 Q26 14 40 20 Q46 32 34 40 Q28 52 22 48 Q12 40 16 28 Z" className="fill-kelly stroke-ink" strokeWidth="2" />
              <path d="M48 36 Q62 28 68 42 Q64 58 50 56 Q44 48 48 36 Z" className="fill-kelly stroke-ink" strokeWidth="2" />
            </svg>
            <span className="gv-stamp-pop absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-tomato" />
          </div>
          <StampChip className="gv-stamp-pop bg-sun px-2.5 py-1 text-on-sun" style={{ '--r': '5deg' } as CSSProperties}>
            ★ +150
          </StampChip>
        </div>
      );

    case 'etymology':
      return (
        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-2">
            <span className="gv-float rounded-lg border-2 border-ink bg-sun px-2.5 py-1 font-display text-xs font-black text-on-sun shadow-print-sm" style={{ '--r': '-3deg' } as CSSProperties}>
              🐐 GOAT
            </span>
            <span className="font-display text-base font-black text-ink">+</span>
            <span className="gv-float rounded-lg border-2 border-ink bg-cobalt px-2.5 py-1 font-display text-xs font-black text-on-cobalt shadow-print-sm" style={{ '--r': '3deg', '--d': '400ms' } as CSSProperties}>
              🎵 SONG
            </span>
          </div>
          <StampChip className="gv-stamp-pop bg-kelly px-3 py-1 text-on-kelly" style={{ '--r': '-1deg' } as CSSProperties}>
            TRAGEDY
          </StampChip>
        </div>
      );

    case 'language':
      return (
        <div className="flex items-center gap-2">
          {(['Ω', 'ñ', '字', 'ش'] as const).map((glyph, i) => (
            <span
              key={glyph}
              style={{ '--d': `${i * 150}ms`, '--r': `${i % 2 ? 3 : -3}deg` } as CSSProperties}
              className={cn(
                'gv-float grid h-11 w-10 place-items-center rounded-xl border-2 border-ink font-display text-xl font-black shadow-print-sm',
                i === 0 ? 'bg-pink text-on-pink' : i === 1 ? 'bg-sun text-on-sun' : i === 2 ? 'bg-cobalt text-on-cobalt' : 'bg-card text-ink'
              )}
            >
              {glyph}
            </span>
          ))}
        </div>
      );

    case 'greek':
      return (
        <div className="flex items-center gap-2.5 pb-1.5">
          <div
            className="gv-float h-[3.2rem] w-[4.6rem] overflow-hidden rounded-lg border-2 border-ink bg-white p-0.5 shadow-print-sm"
            style={{ '--r': '-4deg' } as CSSProperties}
          >
            <GreekFlagStamp className="rounded-[4px]" />
          </div>
          <WordMatesBuddy mood="idle" lang="el" size={58} />
          <StampChip className="gv-stamp-pop bg-[#0D5EAF] px-2.5 py-1 text-white" style={{ '--r': '3deg' } as CSSProperties}>
            γεια σου
          </StampChip>
        </div>
      );

    case 'spanish':
      return (
        <div className="flex items-center gap-2.5 pb-1.5">
          <div
            className="gv-float h-[3.2rem] w-[4.6rem] overflow-hidden rounded-lg border-2 border-ink bg-white p-0.5 shadow-print-sm"
            style={{ '--r': '-4deg' } as CSSProperties}
          >
            <SpanishFlagStamp className="rounded-[4px]" />
          </div>
          <WordMatesBuddy mood="idle" lang="es" size={58} />
          <StampChip className="gv-stamp-pop bg-[#C60B1E] px-2.5 py-1 text-white" style={{ '--r': '3deg' } as CSSProperties}>
            ¡hola!
          </StampChip>
        </div>
      );

    case 'wordsearch':
      return (
        <div className="flex items-center gap-3">
          <div className="relative grid grid-cols-5 gap-1 rounded-xl border-2 border-ink bg-card p-2 shadow-print-sm">
            {'W,O,R,D,S,K,B,I,N,Q,F,I,N,D,A'.split(',').map((ch, i) => {
              const hit = i >= 10 && i <= 13;
              const top = i <= 3;
              return (
                <span
                  key={i}
                  className={cn(
                    'grid h-5 w-5 place-items-center rounded-full font-display text-[0.65rem] font-black leading-none',
                    hit ? 'bg-pink/55 text-ink' : top ? 'bg-sun/65 text-ink' : 'text-ink-soft'
                  )}
                >
                  {ch}
                </span>
              );
            })}
          </div>
          <StampChip className="gv-stamp-pop bg-pink px-2.5 py-1 text-on-pink" style={{ '--r': '-4deg' } as CSSProperties}>
            FIND!
          </StampChip>
        </div>
      );
  }
}
