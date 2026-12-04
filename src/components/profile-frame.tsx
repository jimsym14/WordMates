'use client';

import { memo, useState } from 'react';

import { FrameArtBack, FrameArtFront } from '@/components/cosmetics/frame-art';
import { useLooks } from '@/components/cosmetics/use-looks';
import { resolvePatternColors, type PatternColors } from '@/lib/rewards/palettes';
import { cn } from '@/lib/utils';

/**
 * Initials or photo badge with an unlockable, colour-customisable SVG frame.
 * Pure vector print art, so it scales crisply from a 24px chat badge to a
 * 112px profile header.
 */

const initialsOf = (name?: string | null) =>
  (name ?? '')
    .replace(/[^a-z0-9 ]/gi, '')
    .split(/\s+/)
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || (name ?? '?').slice(0, 2).toUpperCase() || '?';

export const ProfileFrame = memo(function ProfileFrame({
  name,
  frame,
  colors,
  size = 40,
  online,
  className,
  tone = 'card',
  src,
  uid,
}: {
  name?: string | null;
  /** Real account id: loads the player's picture, frame and custom colours when not explicitly passed. */
  uid?: string | null;
  /** Uploaded picture (data URL or https). Falls back to initials. */
  src?: string | null;
  frame?: string;
  /** Custom two-ink palette for this frame; omit to use `uid`'s saved inks or theme defaults. */
  colors?: PatternColors | null;
  size?: number;
  /** true/false shows a status dot; undefined hides it. */
  online?: boolean;
  className?: string;
  tone?: 'card' | 'pink' | 'cobalt' | 'ink';
}) {
  const needsLook = Boolean(uid && (src === undefined || frame === undefined || colors === undefined));
  const looks = useLooks(needsLook ? uid : null);
  const picture = src !== undefined ? src : looks?.photo || null;
  const activeFrame = frame !== undefined ? frame : looks?.frame ?? 'none';
  const activeColors = colors !== undefined ? colors : looks?.frameColors ?? null;

  const [broken, setBroken] = useState<string | null>(null);
  const framed = Boolean(activeFrame && activeFrame !== 'none');
  const inner = framed ? size * 0.72 : size;
  const { c1, c2 } = framed ? resolvePatternColors('frame', activeFrame, activeColors) : { c1: '', c2: '' };

  return (
    <span className={cn('relative inline-grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      {framed && (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <FrameArtBack frame={activeFrame} c1={c1} c2={c2} />
        </svg>
      )}
      <span
        className={cn(
          'relative grid place-items-center overflow-hidden rounded-full border-2 border-ink font-display font-black leading-none',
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
      {framed && (
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <FrameArtFront frame={activeFrame} c1={c1} c2={c2} />
        </svg>
      )}
      {online !== undefined && (
        <span
          className={cn('absolute rounded-full border-2 border-card', online ? 'bg-kelly' : 'bg-ink/30')}
          style={{ width: Math.max(9, size * 0.26), height: Math.max(9, size * 0.26), right: framed ? size * 0.06 : -1, bottom: framed ? size * 0.06 : -1 }}
          aria-label={online ? 'Online' : 'Offline'}
        />
      )}
    </span>
  );
});
