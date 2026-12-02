'use client';

import { memo, useMemo, type CSSProperties } from 'react';

const INKS = ['var(--pink)', 'var(--cobalt)', 'var(--sun)', 'var(--kelly)', 'var(--ink)'];

/**
 * Newsprint confetti: torn paper scraps in the four riso inks. 26 elements,
 * transform/opacity only, one pass (no infinite loops burning battery).
 */
export const PaperConfetti = memo(function PaperConfetti({ count = 26 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (n: number) => {
          const x = Math.sin((i + 1) * 9301 + n * 49297) * 233280;
          return x - Math.floor(x);
        };
        return {
          left: r(1) * 100,
          w: 6 + r(2) * 8,
          h: 9 + r(3) * 12,
          delay: r(4) * 420,
          dur: 1500 + r(5) * 1100,
          dx: (r(6) - 0.5) * 140,
          rot: (r(7) > 0.5 ? 1 : -1) * (360 + r(8) * 540),
          ink: INKS[i % INKS.length],
          round: r(9) > 0.7,
        };
      }),
    [count]
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-[55] overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.round ? p.w : p.h,
              borderRadius: p.round ? 999 : 1,
              background: `hsl(${p.ink})`,
              animation: `paper-fall ${p.dur}ms cubic-bezier(.25,.6,.45,1) ${p.delay}ms both`,
              '--dx': `${p.dx}px`,
              '--rot': `${p.rot}deg`,
              willChange: 'transform',
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
});
