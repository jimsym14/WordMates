'use client';

import { useMemo, type CSSProperties } from 'react';
import { usePathname } from 'next/navigation';

import { useRewards } from '@/components/rewards-provider';
import { getActiveSeasonalEvents } from '@/lib/rewards/events';

interface Flake {
  id: number;
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  swaySec: number;
  swayPx: number;
  opacity: number;
  crystal: boolean;
}

/** Deterministic flake field (no hydration mismatch, zero JS animation loop). */
const SNOWFLAKES: Flake[] = Array.from({ length: 28 }, (_, i) => {
  // Golden-ratio distribution across viewport width
  const leftPct = +(((i * 37.6 + (i % 3) * 7.4) % 98) + 1).toFixed(2);
  const crystal = i % 3 === 0;
  const sizePx = crystal ? 9 + (i % 4) * 2.5 : 4 + (i % 4) * 1.6;
  const durationSec = +(9.5 + (i % 7) * 1.9 + (crystal ? 1.4 : 0)).toFixed(2);
  const delaySec = +-((i * 1.37) % durationSec).toFixed(2);
  const swaySec = +(3.4 + (i % 5) * 0.85).toFixed(2);
  const swayPx = (i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 5);
  const opacity = +(crystal ? 0.52 + (i % 3) * 0.14 : 0.42 + (i % 4) * 0.12).toFixed(2);
  return { id: i, leftPct, sizePx, durationSec, delaySec, swaySec, swayPx, opacity, crystal };
});

function isSnowRoute(pathname: string | null): 'home' | 'game' | null {
  if (!pathname) return null;
  if (pathname === '/') return 'home';
  if (
    pathname.startsWith('/game/') ||
    pathname.startsWith('/play/') ||
    pathname === '/daily' ||
    pathname === '/speed'
  ) {
    return 'game';
  }
  return null;
}

/**
 * Cute, purely decorative snowfall overlay for the home screen and active games
 * during the Christmas season (or whenever the Christmas theme is equipped).
 * Uses `pointer-events: none` and CSS transforms so it never intercepts taps or clicks.
 */
export function SeasonalAmbient() {
  const pathname = usePathname();
  const { equipped } = useRewards();

  const routeKind = isSnowRoute(pathname);
  const christmasLive = useMemo(
    () => getActiveSeasonalEvents().some(({ event }) => event.id === 'christmas'),
    []
  );
  const showSnow = Boolean(routeKind && (christmasLive || equipped?.theme === 'christmas'));

  if (!showSnow) return null;

  // Gentler flake count & opacity inside active games so boards & keys stay razor-clear.
  const flakes = routeKind === 'game' ? SNOWFLAKES.slice(0, 16) : SNOWFLAKES;

  return (
    <div
      aria-hidden="true"
      className="seasonal-snow pointer-events-none fixed inset-0 z-30 select-none overflow-hidden"
      data-surface={routeKind}
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snow-drop"
          style={
            {
              left: `${f.leftPct}%`,
              '--fall-dur': `${f.durationSec}s`,
              '--fall-delay': `${f.delaySec}s`,
              '--sway-dur': `${f.swaySec}s`,
              '--sway-x': `${f.swayPx}px`,
              '--flake-op': routeKind === 'game' ? +(f.opacity * 0.72).toFixed(2) : f.opacity,
            } as CSSProperties
          }
        >
          {f.crystal ? (
            <svg
              width={f.sizePx}
              height={f.sizePx}
              viewBox="0 0 16 16"
              className="snow-flake snow-crystal"
              aria-hidden="true"
            >
              <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none">
                <line x1="8" y1="1.5" x2="8" y2="14.5" />
                <line x1="2.4" y1="4.75" x2="13.6" y2="11.25" />
                <line x1="13.6" y1="4.75" x2="2.4" y2="11.25" />
                <path d="M6.2 3.4 L8 5.1 L9.8 3.4 M6.2 12.6 L8 10.9 L9.8 12.6" strokeWidth="1.15" />
              </g>
            </svg>
          ) : (
            <span
              className="snow-flake snow-puff block rounded-full"
              style={{ width: f.sizePx, height: f.sizePx }}
            />
          )}
        </span>
      ))}
    </div>
  );
}
