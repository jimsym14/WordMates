'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { cn } from '@/lib/utils';

/** Which pips show on each face, as cells of a 3×3 grid (0 top-left … 8 bottom-right). */
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
/** Cube rotation that brings each face to the front. */
const FACE: Record<number, [number, number]> = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };

/** A player's colour, as CSS for the die body and its pips. */
export type DieInk = { die: string; pip: string };
const INKS: Record<string, DieInk> = {
  pink: { die: 'hsl(var(--pink))', pip: 'hsl(var(--on-pink))' },
  cobalt: { die: 'hsl(var(--cobalt))', pip: 'hsl(var(--on-cobalt))' },
  kelly: { die: 'hsl(var(--kelly))', pip: 'hsl(var(--on-kelly))' },
  tomato: { die: 'hsl(var(--tomato))', pip: 'hsl(var(--on-tomato))' },
  sun: { die: 'hsl(var(--sun))', pip: 'hsl(var(--on-sun))' },
};
/** Name colours from the Styles shop map onto dice; plain names get the seat's colour. */
export function dieInk(ink: string | null | undefined, fallback: keyof typeof INKS): DieInk {
  const key = ink === 'duo' ? 'pink' : ink === 'gilt' ? 'sun' : ink && INKS[ink] ? ink : fallback;
  return INKS[key];
}
export const inkKey = (ink: string | null | undefined, fallback: string) => (ink === 'duo' ? 'pink' : ink === 'gilt' ? 'sun' : ink && INKS[ink] ? ink : fallback);

/**
 * One die. `value` is the face to land on; `spin` counts throws, so each new throw
 * tumbles a couple of extra full turns before it settles.
 */
export function Die({ value, spin, ink, size = 58, tilt = 0 }: { value: number | null; spin: number; ink: DieInk; size?: number; tilt?: number }) {
  const [rx, ry] = FACE[value ?? 1];
  const turns = spin * 2;
  const transform = value
    ? `rotateX(${rx + 360 * turns - 18}deg) rotateY(${ry + 360 * turns + 24}deg) rotateZ(${tilt}deg)`
    : `rotateX(-18deg) rotateY(24deg) rotateZ(${tilt}deg)`;
  return (
    <span className="die" style={{ '--s': `${size}px`, '--die': ink.die, '--pip': ink.pip, transform } as CSSProperties}>
      {[1, 2, 3, 4, 5, 6].map((f) => (
        <span key={f} className="die-face" data-f={f}>
          {Array.from({ length: 9 }, (_, i) => (PIPS[f].includes(i) ? <span key={i} className="die-pip" /> : <span key={i} />))}
        </span>
      ))}
    </span>
  );
}

/**
 * A pair of dice in someone's hand. While `shaking` they rattle; when a new
 * throw arrives they toss up and tumble onto its faces.
 */
export function DicePair({
  roll,
  throwId,
  ink,
  shaking,
  size = 58,
  dim = false,
  label,
}: {
  roll: [number, number] | null;
  /** Changes on every throw (e.g. the round number). */
  throwId: number;
  ink: DieInk;
  shaking: boolean;
  size?: number;
  dim?: boolean;
  label: string;
}) {
  const [toss, setToss] = useState(false);
  const lastThrow = useRef<string | null>(null);
  const key = roll ? `${throwId}:${roll.join(',')}` : null;
  useEffect(() => {
    if (!key || key === lastThrow.current) return;
    const first = lastThrow.current === null;
    lastThrow.current = key;
    if (first) return;
    void Promise.resolve().then(() => setToss(true));
    const t = window.setTimeout(() => setToss(false), 1200);
    return () => window.clearTimeout(t);
  }, [key]);

  return (
    <div className={cn('die-stage flex flex-col items-center transition-opacity duration-300', dim && 'opacity-40')} role="img" aria-label={roll ? `${label}: ${roll[0]} and ${roll[1]}, ${roll[0] + roll[1]}` : `${label}: not thrown`}>
      <div className="die-hand flex gap-3" data-shake={shaking} data-toss={toss}>
        <Die value={roll?.[0] ?? null} spin={throwId} ink={ink} size={size} tilt={-8} />
        <Die value={roll?.[1] ?? null} spin={throwId + 1} ink={ink} size={size} tilt={11} />
      </div>
      <div className="die-shadow" style={{ width: size * 2.1 }} aria-hidden />
    </div>
  );
}
