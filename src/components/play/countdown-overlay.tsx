'use client';

import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import type { Accent } from './mode-kit';

const noopSubscribe = () => () => {};

const SHADOW_VAR: Record<Accent, string> = {
  pink: 'var(--pink)',
  cobalt: 'var(--cobalt)',
  kelly: 'var(--kelly)',
  sun: 'var(--sun)',
  tomato: 'var(--tomato)',
};

/**
 * Full-viewport 3-2-1-Go countdown overlay rendered in a portal on `document.body`.
 * Portaling prevents parent `space-y-*` margins, max-width containers, or CSS transforms
 * from leaving gaps along the edges or trapping `position: fixed`.
 */
export function CountdownOverlay({
  count,
  accent = 'pink',
}: {
  count: number | null;
  accent?: Accent;
}) {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  if (!mounted || count === null) return null;

  return createPortal(
    <div
      className="no-pan fixed inset-0 z-[100] !m-0 grid h-[100dvh] w-[100vw] place-items-center overflow-hidden bg-ink/80 backdrop-blur-[2px]"
      aria-live="assertive"
      role="status"
    >
      <span
        key={count}
        className="numeral animate-stamp-in text-[clamp(6.5rem,24vw,10rem)] font-black leading-none text-paper"
        style={{ filter: `drop-shadow(6px 6px 0 hsl(${SHADOW_VAR[accent]}))` }}
      >
        {count === 0 ? 'Go' : count}
      </span>
    </div>,
    document.body
  );
}
