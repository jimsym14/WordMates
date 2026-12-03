'use client';

import { memo, useState } from 'react';

import { useLooks } from '@/components/cosmetics/use-looks';
import { cn } from '@/lib/utils';

/**
 * Initials badge with an unlockable SVG frame. Pure SVG, no images, so it scales
 * crisply from a 28px friends-list dot to a 112px profile header.
 */

const initialsOf = (name?: string | null) =>
  (name ?? '')
    .replace(/[^a-z0-9 ]/gi, '')
    .split(/\s+/)
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || (name ?? '?').slice(0, 2).toUpperCase() || '?';

const ring = (n: number, r: number, fn: (x: number, y: number, a: number, i: number) => JSX.Element) =>
  Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n - Math.PI / 2;
    return fn(50 + r * Math.cos(a), 50 + r * Math.sin(a), (a * 180) / Math.PI + 90, i);
  });

function FrameArt({ frame }: { frame: string }) {
  switch (frame) {
    case 'postmark':
      return (
        <>
          <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(var(--cobalt))" strokeWidth="3" strokeDasharray="5 3.5" />
          <circle cx="50" cy="50" r="40" fill="none" stroke="hsl(var(--cobalt))" strokeWidth="1.2" />
        </>
      );
    case 'halftone':
      return (
        <>
          {ring(28, 45, (x, y, _a, i) => <circle key={i} cx={x} cy={y} r={i % 2 ? 2 : 3} fill="hsl(var(--pink))" />)}
          {ring(20, 40.5, (x, y, _a, i) => <circle key={`b${i}`} cx={x} cy={y} r={1.3} fill="hsl(var(--pink))" />)}
        </>
      );
    case 'laurel':
      return (
        <>
          {ring(18, 44, (x, y, a, i) =>
            i === 0 || i === 9 ? (
              <g key={i} />
            ) : (
              <ellipse key={i} cx={x} cy={y} rx="3" ry="6.5" fill="hsl(var(--kelly))" transform={`rotate(${a + (i < 9 ? 35 : -35)} ${x} ${y})`} />
            )
          )}
        </>
      );
    case 'sunburst':
      return <>{ring(20, 44, (x, y, a, i) => <rect key={i} x={x - 1.6} y={y - 5} width="3.2" height="10" rx="1.6" fill="hsl(var(--sun))" transform={`rotate(${a} ${x} ${y})`} />)}</>;
    case 'champion':
      return (
        <>
          <circle cx="50" cy="50" r="46" fill="none" stroke="#C9971A" strokeWidth="4" />
          <circle cx="50" cy="50" r="40.5" fill="none" stroke="hsl(var(--ink))" strokeWidth="1.5" />
          <path d="M50 -1 l3.2 6.6 7.2 1 -5.2 5 1.3 7.2 -6.5 -3.4 -6.5 3.4 1.3 -7.2 -5.2 -5 7.2 -1z" fill="#C9971A" stroke="hsl(var(--ink))" strokeWidth="1.2" />
        </>
      );
    case 'hearts':
      return (
        <>
          {ring(12, 44, (x, y, a, i) => (
            <path
              key={i}
              d="M0 2.2 C -3.2 -1.6 -6.4 1.6 0 6 C 6.4 1.6 3.2 -1.6 0 2.2z"
              fill="hsl(var(--pink))"
              transform={`translate(${x} ${y}) rotate(${a + 180}) scale(${i % 2 ? 0.9 : 1.2})`}
            />
          ))}
        </>
      );
    default:
      return null;
  }
}

export const ProfileFrame = memo(function ProfileFrame({
  name,
  frame = 'none',
  size = 40,
  online,
  className,
  tone = 'card',
  src,
  uid,
}: {
  name?: string | null;
  /** Real account id: finds the player's picture when no `src` is given. */
  uid?: string | null;
  /** Uploaded picture (data URL or https). Falls back to initials. */
  src?: string | null;
  frame?: string;
  size?: number;
  /** true/false shows a status dot; undefined hides it. */
  online?: boolean;
  className?: string;
  tone?: 'card' | 'pink' | 'cobalt' | 'ink';
}) {
  const looks = useLooks(src ? null : uid);
  const picture = src || looks?.photo || null;
  const [broken, setBroken] = useState<string | null>(null);
  const framed = frame && frame !== 'none';
  const inner = framed ? size * 0.72 : size;
  return (
    <span className={cn('relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      {framed && (
        <svg viewBox="-2 -2 104 104" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <FrameArt frame={frame} />
        </svg>
      )}
      <span
        className={cn(
          'grid place-items-center overflow-hidden rounded-full border-2 border-ink font-display font-black leading-none',
          tone === 'card' && 'bg-card text-ink',
          tone === 'pink' && 'bg-pink text-on-pink',
          tone === 'cobalt' && 'bg-cobalt text-on-cobalt',
          tone === 'ink' && 'bg-ink text-paper'
        )}
        style={{ width: inner, height: inner, fontSize: Math.max(10, inner * 0.36) }}
      >
        {picture && picture !== broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture} alt="" className="h-full w-full rounded-full object-cover" draggable={false} referrerPolicy="no-referrer" onError={() => setBroken(picture)} />
        ) : (
          initialsOf(name)
        )}
      </span>
      {online !== undefined && (
        <span
          className={cn('absolute rounded-full border-2 border-card', online ? 'bg-kelly' : 'bg-ink/30')}
          style={{ width: Math.max(9, size * 0.26), height: Math.max(9, size * 0.26), right: framed ? size * 0.08 : -1, bottom: framed ? size * 0.08 : -1 }}
          aria-label={online ? 'Online' : 'Offline'}
        />
      )}
    </span>
  );
});
