'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/utils';

export type Accent = 'pink' | 'cobalt' | 'sun' | 'kelly' | 'tomato';

export const ACCENT: Record<Accent, { bg: string; on: string; ring: string; soft: string; text: string }> = {
  pink: { bg: 'bg-pink', on: 'text-on-pink', ring: 'hsl(var(--pink))', soft: 'bg-pink/15', text: 'text-pink' },
  cobalt: { bg: 'bg-cobalt', on: 'text-on-cobalt', ring: 'hsl(var(--cobalt))', soft: 'bg-cobalt/15', text: 'text-cobalt' },
  sun: { bg: 'bg-sun', on: 'text-on-sun', ring: 'hsl(var(--sun))', soft: 'bg-sun/20', text: 'text-[hsl(var(--sun-text))]' },
  kelly: { bg: 'bg-kelly', on: 'text-on-kelly', ring: 'hsl(var(--kelly))', soft: 'bg-kelly/15', text: 'text-kelly' },
  tomato: { bg: 'bg-tomato', on: 'text-on-tomato', ring: 'hsl(var(--tomato))', soft: 'bg-tomato/15', text: 'text-tomato' },
};

export function MiniTile({
  ch,
  state,
  size = 22,
  className,
  style,
}: {
  ch?: string;
  state?: 'correct' | 'present' | 'absent' | 'filled';
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={cn('tile shrink-0 !rounded-[4px] !border-[1.5px] !shadow-none', className)}
      style={{ width: size, height: size, fontSize: size * 0.55, ...style }}
      data-filled={ch ? 'true' : undefined}
      data-state={state && state !== 'filled' ? state : undefined}
    >
      {ch}
    </span>
  );
}

const prefersReduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Cycles through frames on a timer, for looping tutorial demos. */
export function useLoop(frames: number, ms = 700) {
  const [i, setI] = useState(() => (prefersReduced() ? frames - 1 : 0));
  useEffect(() => {
    if (prefersReduced()) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % frames), ms);
    return () => window.clearInterval(id);
  }, [frames, ms]);
  return i;
}
