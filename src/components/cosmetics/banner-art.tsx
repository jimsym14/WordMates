'use client';

import { useId } from 'react';

/**
 * Hand-crafted WordMates Gazette / Riso Print banner patterns.
 * Every pattern accepts two customisable ink colours (`c1`, `c2`) and harmonises
 * with the active theme's `ink` and `paper-raised` tokens. Inline SVG `<pattern>`
 * elements use React `useId()` so dozens of banners can live on the same screen
 * with zero ID collisions and instant live recolouring.
 */

const INK = 'hsl(var(--ink))';
const PAPER = 'hsl(var(--paper-raised))';

export function BannerArt({ pattern, c1, c2 }: { pattern: string; c1: string; c2: string }) {
  const rawId = useId();
  const id = `wm-ban-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const softC1 = `color-mix(in oklab, ${c1} 18%, ${PAPER})`;
  const softC2 = `color-mix(in oklab, ${c2} 22%, ${PAPER})`;
  const midMix = `color-mix(in oklab, ${c1} 52%, ${c2})`;

  switch (pattern) {
    case 'plain':
    case 'none':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="9" height="9" patternUnits="userSpaceOnUse">
              <circle cx="2.5" cy="2.5" r="1.2" fill={c2} opacity="0.28" />
              <circle cx="7" cy="7" r="0.9" fill={c2} opacity="0.18" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={c1} />
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'halftone':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse">
              {/* Misregistered secondary plate */}
              <circle cx="7.2" cy="7.2" r="4.2" fill={c2} opacity="0.82" />
              <circle cx="18.2" cy="18.2" r="4.2" fill={c2} opacity="0.82" />
              {/* Primary riso halftone dots */}
              <circle cx="5.5" cy="5.5" r="4.2" fill={c1} stroke={INK} strokeWidth="0.7" opacity="0.92" />
              <circle cx="16.5" cy="16.5" r="4.2" fill={c1} stroke={INK} strokeWidth="0.7" opacity="0.92" />
              <circle cx="16.5" cy="5.5" r="1.8" fill={INK} opacity="0.22" />
              <circle cx="5.5" cy="16.5" r="1.8" fill={INK} opacity="0.22" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={softC1} />
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'checker':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="32" height="32" patternUnits="userSpaceOnUse" patternTransform="rotate(-11)">
              <rect width="32" height="32" fill={c2} />
              <rect x="0" y="0" width="16" height="16" fill={c1} />
              <rect x="16" y="16" width="16" height="16" fill={c1} />
              {/* Crisp print seam & subtle inner dot */}
              <path d="M16 0 V32 M0 16 H32" stroke={INK} strokeWidth="1.1" opacity="0.45" />
              <circle cx="8" cy="8" r="1.6" fill={c2} opacity="0.45" />
              <circle cx="24" cy="24" r="1.6" fill={c2} opacity="0.45" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'crossword':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="88" height="66" patternUnits="userSpaceOnUse">
              <rect width="88" height="66" fill={c1} />
              {/* Highlighted clue run in secondary ink */}
              <rect x="22" y="0" width="44" height="22" fill={c2} opacity="0.75" />
              <rect x="44" y="22" width="22" height="44" fill={c2} opacity="0.55" />
              {/* Classic blacked-out crossword blocks */}
              <rect x="0" y="0" width="22" height="22" fill={INK} />
              <rect x="66" y="22" width="22" height="22" fill={INK} />
              <rect x="22" y="44" width="22" height="22" fill={INK} />
              {/* Crisp crossword grid lines */}
              <path d="M0 0 H88 M0 22 H88 M0 44 H88 M0 0 V66 M22 0 V66 M44 0 V66 M66 0 V66" fill="none" stroke={INK} strokeWidth="1.5" />
              {/* Tiny clue numbers */}
              <text x="25" y="9" fontSize="6.5" fontWeight="800" fontFamily="monospace" fill={INK}>1</text>
              <text x="47" y="9" fontSize="6.5" fontWeight="800" fontFamily="monospace" fill={INK}>2</text>
              <text x="3" y="31" fontSize="6.5" fontWeight="800" fontFamily="monospace" fill={INK}>4</text>
              <text x="47" y="53" fontSize="6.5" fontWeight="800" fontFamily="monospace" fill={INK}>7</text>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'awning':
      return (
        <div className="relative h-full w-full">
          <svg className="h-full w-full" aria-hidden>
            <defs>
              <pattern id={id} width="44" height="44" patternUnits="userSpaceOnUse">
                <rect x="0" y="0" width="22" height="44" fill={c1} />
                <rect x="22" y="0" width="22" height="44" fill={c2} />
                <line x1="22" y1="0" x2="22" y2="44" stroke={INK} strokeWidth="1.2" opacity="0.35" />
                <line x1="0" y1="0" x2="0" y2="44" stroke={INK} strokeWidth="1.2" opacity="0.35" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
          </svg>
          <svg className="absolute inset-x-0 bottom-0 h-[10px] w-full" aria-hidden>
            <defs>
              <pattern id={`${id}-val`} width="22" height="10" patternUnits="userSpaceOnUse">
                <path d="M0 0 Q11 9 22 0 V10 H0 Z" fill={INK} opacity="0.2" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-val)`} />
          </svg>
        </div>
      );

    case 'waves':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Seigaiha / woodcut print overlapping scalloped waves */}
            <pattern id={id} width="48" height="28" patternUnits="userSpaceOnUse">
              <rect width="48" height="28" fill={c1} />
              {[
                [0, 28],
                [48, 28],
                [24, 14],
                [0, 0],
                [48, 0],
              ].map(([cx, cy], idx) => (
                <g key={idx}>
                  <circle cx={cx} cy={cy} r="22" fill={idx % 2 === 0 ? c1 : c2} stroke={INK} strokeWidth="1.4" />
                  <circle cx={cx} cy={cy} r="15.5" fill="none" stroke={PAPER} strokeWidth="1.5" opacity="0.85" />
                  <circle cx={cx} cy={cy} r="9.5" fill={idx % 2 === 0 ? c2 : c1} stroke={INK} strokeWidth="1.2" />
                  <circle cx={cx} cy={cy} r="3.8" fill={PAPER} stroke={INK} strokeWidth="1" />
                </g>
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'marquee':
      return (
        <div className="relative h-full w-full">
          <svg className="h-full w-full" aria-hidden>
            <defs>
              <pattern id={id} width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
                <rect width="28" height="28" fill={c1} />
                <rect x="0" y="0" width="12" height="28" fill={c2} opacity="0.35" />
                <line x1="12" y1="0" x2="12" y2="28" stroke={INK} strokeWidth="1.1" opacity="0.35" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
          </svg>
          <svg className="absolute inset-x-0 top-0 h-[11px] w-full" aria-hidden>
            <defs>
              <pattern id={`${id}-bt`} width="18" height="11" patternUnits="userSpaceOnUse">
                <rect width="18" height="11" fill={INK} />
                <circle cx="9" cy="5.5" r="3.2" fill={c2} stroke={PAPER} strokeWidth="1.1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-bt)`} />
          </svg>
          <svg className="absolute inset-x-0 bottom-0 h-[11px] w-full" aria-hidden>
            <defs>
              <pattern id={`${id}-bb`} width="18" height="11" patternUnits="userSpaceOnUse">
                <rect width="18" height="11" fill={INK} />
                <circle cx="9" cy="5.5" r="3.2" fill={c2} stroke={PAPER} strokeWidth="1.1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-bb)`} />
          </svg>
        </div>
      );

    case 'stamps':
      return (
        <div className="relative h-full w-full">
          <svg className="h-full w-full" aria-hidden>
            <defs>
              <pattern id={`${id}-wave`} width="64" height="32" patternUnits="userSpaceOnUse">
                <path d="M0 10 Q16 4 32 10 T64 10" fill="none" stroke={INK} strokeWidth="1.1" opacity="0.16" />
                <path d="M0 17 Q16 11 32 17 T64 17" fill="none" stroke={INK} strokeWidth="1.1" opacity="0.16" />
                <path d="M0 24 Q16 18 32 24 T64 24" fill="none" stroke={INK} strokeWidth="1.1" opacity="0.16" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={PAPER} />
            <rect width="100%" height="100%" fill={`url(#${id}-wave)`} />
          </svg>
          <svg className="absolute inset-x-0 top-0 h-[10px] w-full border-b border-ink" aria-hidden>
            <defs>
              <pattern id={`${id}-at`} width="40" height="10" patternUnits="userSpaceOnUse">
                <rect width="40" height="10" fill={PAPER} />
                <polygon points="0,10 12,10 18,0 6,0" fill={c1} stroke={INK} strokeWidth="0.9" />
                <polygon points="20,10 32,10 38,0 26,0" fill={c2} stroke={INK} strokeWidth="0.9" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-at)`} />
          </svg>
          <svg className="absolute inset-x-0 bottom-0 h-[10px] w-full border-t border-ink" aria-hidden>
            <defs>
              <pattern id={`${id}-ab`} width="40" height="10" patternUnits="userSpaceOnUse">
                <rect width="40" height="10" fill={PAPER} />
                <polygon points="0,10 12,10 18,0 6,0" fill={c1} stroke={INK} strokeWidth="0.9" />
                <polygon points="20,10 32,10 38,0 26,0" fill={c2} stroke={INK} strokeWidth="0.9" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-ab)`} />
          </svg>
        </div>
      );

    case 'rules':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="64" height="64" patternUnits="userSpaceOnUse">
              <line x1="63" y1="0" x2="63" y2="64" stroke={INK} strokeWidth="1.4" opacity="0.38" />
              <rect x="8" y="24" width="44" height="3.5" rx="1" fill={c2} opacity="0.65" />
              <rect x="8" y="33" width="38" height="2" rx="1" fill={INK} opacity="0.22" />
              <rect x="8" y="39" width="46" height="2" rx="1" fill={INK} opacity="0.22" />
              <rect x="8" y="45" width="30" height="2" rx="1" fill={INK} opacity="0.22" />
              <rect x="8" y="51" width="42" height="2" rx="1" fill={INK} opacity="0.22" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={c1} />
          <rect width="100%" height="100%" fill={`url(#${id})`} />
          <rect x="0" y="7" width="100%" height="3.5" fill={INK} />
          <rect x="0" y="13" width="100%" height="1.4" fill={c2} />
        </svg>
      );

    case 'zigzag':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="36" height="26" patternUnits="userSpaceOnUse">
              <rect width="36" height="26" fill={softC2} />
              <path d="M0 13 L9 4 L18 13 L27 4 L36 13 L36 22 L27 13 L18 22 L9 13 L0 22 Z" fill={c1} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M0 0 L9 -9 L18 0 L27 -9 L36 0 L36 8 L27 -1 L18 8 L9 -1 L0 8 Z" fill={c2} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M0 26 L9 17 L18 26 L27 17 L36 26 L36 34 L27 25 L18 34 L9 25 L0 34 Z" fill={c2} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'tiles':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="120" height="72" patternUnits="userSpaceOnUse">
              <rect width="120" height="72" fill={softC1} />
              <circle cx="8" cy="8" r="1" fill={INK} opacity="0.2" />
              <circle cx="68" cy="40" r="1" fill={INK} opacity="0.2" />
              {[
                { x: 16, y: 12, r: -10, ch: 'W', fill: c1 },
                { x: 54, y: 34, r: 8, ch: 'O', fill: c2 },
                { x: 90, y: 10, r: 12, ch: 'R', fill: c1 },
                { x: 20, y: 46, r: 6, ch: 'D', fill: c2 },
                { x: 96, y: 44, r: -9, ch: 'S', fill: c1 },
              ].map((t, i) => (
                <g key={i} transform={`translate(${t.x} ${t.y}) rotate(${t.r})`}>
                  <rect x="-8" y="-8" width="19" height="19" rx="3" transform="translate(2 2)" fill={INK} />
                  <rect x="-9" y="-9" width="19" height="19" rx="3" fill={t.fill} stroke={INK} strokeWidth="1.5" />
                  <text x="0.5" y="4.5" textAnchor="middle" fontSize="11" fontWeight="900" fontFamily="system-ui, sans-serif" fill={PAPER}>
                    {t.ch}
                  </text>
                </g>
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'confetti':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="110" height="68" patternUnits="userSpaceOnUse">
              <rect width="110" height="68" fill={softC2} />
              {/* Tilted tickets */}
              <rect x="12" y="14" width="12" height="6" rx="1.5" fill={c1} stroke={INK} strokeWidth="1.2" transform="rotate(-24 18 17)" />
              <rect x="78" y="42" width="11" height="5.5" rx="1.5" fill={c2} stroke={INK} strokeWidth="1.2" transform="rotate(28 83 45)" />
              {/* Dots & rings */}
              <circle cx="48" cy="18" r="4.5" fill={c2} stroke={INK} strokeWidth="1.2" />
              <circle cx="96" cy="18" r="3.5" fill="none" stroke={c1} strokeWidth="2.2" />
              <circle cx="24" cy="52" r="3.2" fill={c1} />
              {/* 4-point sparkles */}
              <path d="M62 46 C63 49 64 50 67 51 C64 52 63 53 62 56 C61 53 60 52 57 51 C60 50 61 49 62 46Z" fill={c1} stroke={INK} strokeWidth="1" />
              <path d="M36 32 L41 27 L46 32 L41 37 Z" fill={c2} stroke={INK} strokeWidth="1.1" />
              {/* Squiggle */}
              <path d="M72 10 Q76 16 82 12 T90 16" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'terrazzo':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="96" height="72" patternUnits="userSpaceOnUse">
              <rect width="96" height="72" fill={PAPER} />
              {/* Organic Matisse / riso paper cutouts */}
              <path d="M8 10 L26 6 L30 22 L12 26 Z" fill={c1} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M52 8 Q68 4 72 18 Q58 24 48 16 Z" fill={c2} stroke={INK} strokeWidth="1.4" />
              <path d="M78 36 L92 32 L88 54 L72 48 Z" fill={c1} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M18 44 Q34 38 40 54 L22 62 Z" fill={c2} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
              <path d="M50 42 L62 36 L65 50 L54 58 Z" fill={midMix} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
              {/* Speckle dots */}
              <circle cx="40" cy="18" r="2.8" fill={INK} />
              <circle cx="84" cy="16" r="2.2" fill={c2} stroke={INK} strokeWidth="1" />
              <circle cx="10" cy="58" r="2.4" fill={c1} stroke={INK} strokeWidth="1" />
              <circle cx="68" cy="62" r="2.2" fill={INK} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'starfield':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="104" height="64" patternUnits="userSpaceOnUse">
              <rect width="104" height="64" fill={c1} />
              {/* Dotted constellation link */}
              <path d="M16 16 L44 28 L76 14 L92 44" fill="none" stroke={c2} strokeWidth="1" strokeDasharray="2.5 3.5" opacity="0.65" />
              {/* 4-point Almanac stars */}
              <path d="M16 9 C17 14 18 15 23 16 C18 17 17 18 16 23 C15 18 14 17 9 16 C14 15 15 14 16 9Z" fill={c2} stroke={INK} strokeWidth="0.9" />
              <path d="M76 9 C76.7 12.5 77.5 13.3 81 14 C77.5 14.7 76.7 15.5 76 19 C75.3 15.5 74.5 14.7 71 14 C74.5 13.3 75.3 12.5 76 9Z" fill={PAPER} />
              {/* Crescent moon */}
              <path d="M46 40 A9 9 0 1 0 58 52 A7.5 7.5 0 1 1 46 40 Z" fill={c2} stroke={INK} strokeWidth="1" />
              {/* Twinkles */}
              <circle cx="44" cy="28" r="2.2" fill={PAPER} />
              <circle cx="92" cy="44" r="2.5" fill={c2} />
              <circle cx="24" cy="50" r="1.5" fill={PAPER} opacity="0.7" />
              <circle cx="62" cy="30" r="1.4" fill={c2} opacity="0.8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'argyle':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="44" height="56" patternUnits="userSpaceOnUse">
              <rect width="44" height="56" fill={softC1} />
              <polygon points="22,0 44,28 22,56 0,28" fill={c1} />
              <polygon points="0,0 22,28 0,56" fill={c2} opacity="0.82" />
              <polygon points="44,0 22,28 44,56" fill={c2} opacity="0.82" />
              {/* Crossed dashed stitch lines */}
              <line x1="0" y1="0" x2="44" y2="56" stroke={INK} strokeWidth="1.2" strokeDasharray="3.5 2.5" opacity="0.75" />
              <line x1="44" y1="0" x2="0" y2="56" stroke={PAPER} strokeWidth="1.2" strokeDasharray="3.5 2.5" opacity="0.85" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'sunrise':
      return (
        <div
          className="h-full w-full"
          style={{
            backgroundImage: `radial-gradient(hsl(var(--ink) / 0.16) 1px, transparent 1.3px), repeating-conic-gradient(from -90deg at 50% 115%, ${c1} 0 8deg, ${c2} 8deg 16deg)`,
            backgroundSize: '8px 8px, 100% 100%',
          }}
        />
      );

    case 'arcade':
      return (
        <svg className="h-full w-full" shapeRendering="crispEdges" aria-hidden>
          <defs>
            {/* Stepped pixel Bayer dither band */}
            <pattern id={id} width="32" height="32" patternUnits="userSpaceOnUse">
              <rect width="32" height="32" fill={c1} />
              {/* Stepped pixel diamonds in c2 */}
              <rect x="8" y="0" width="8" height="8" fill={c2} />
              <rect x="0" y="8" width="8" height="8" fill={c2} />
              <rect x="16" y="8" width="8" height="8" fill={c2} />
              <rect x="8" y="16" width="8" height="8" fill={c2} />
              <rect x="24" y="16" width="8" height="8" fill={c2} />
              <rect x="16" y="24" width="8" height="8" fill={c2} />
              {/* Crisp pixel sparkles */}
              <rect x="10" y="10" width="4" height="4" fill={PAPER} />
              <rect x="26" y="2" width="4" height="4" fill={INK} opacity="0.35" />
              <rect x="2" y="26" width="4" height="4" fill={INK} opacity="0.35" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'topography':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={c1} stopOpacity="0.32" />
              <stop offset="100%" stopColor={c2} stopOpacity="0.38" />
            </linearGradient>
            <pattern id={id} width="120" height="80" patternUnits="userSpaceOnUse">
              <g fill="none" strokeWidth="1.5">
                <path d="M-10 24 Q22 4 50 22 T110 18 T135 28" stroke={c1} />
                <path d="M-10 40 Q26 18 54 38 T112 34 T135 44" stroke={INK} opacity="0.55" />
                <path d="M-10 56 Q28 36 58 54 T114 52 T135 60" stroke={c2} />
                <ellipse cx="32" cy="56" rx="18" ry="10" stroke={c1} />
                <ellipse cx="32" cy="56" rx="9" ry="5" stroke={INK} opacity="0.6" />
                <ellipse cx="92" cy="24" rx="16" ry="9" stroke={c2} />
                {/* Elevation crosshairs */}
                <path d="M30 56 H34 M32 54 V58 M90 24 H94 M92 22 V26" stroke={INK} strokeWidth="1.2" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={PAPER} />
          <rect width="100%" height="100%" fill={`url(#${id}-bg)`} />
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'botanical':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="84" height="64" patternUnits="userSpaceOnUse">
              <rect width="84" height="64" fill={softC1} />
              {/* Leaves & stems */}
              <path d="M18 46 Q24 30 34 22" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
              <ellipse cx="22" cy="34" rx="6" ry="3" fill={c1} stroke={INK} strokeWidth="1.1" transform="rotate(-35 22 34)" />
              <ellipse cx="64" cy="48" rx="6.5" ry="3" fill={c1} stroke={INK} strokeWidth="1.1" transform="rotate(28 64 48)" />
              {/* Pressed 5-petal flowers */}
              {[
                { x: 34, y: 20, s: 1, col: c2, ctr: c1 },
                { x: 70, y: 40, s: 0.85, col: PAPER, ctr: c2 },
              ].map((f, idx) => (
                <g key={idx} transform={`translate(${f.x} ${f.y}) scale(${f.s})`}>
                  {[0, 72, 144, 216, 288].map((a) => (
                    <ellipse key={a} cx="0" cy="-5.8" rx="3.5" ry="5" fill={f.col} stroke={INK} strokeWidth="1.2" transform={`rotate(${a})`} />
                  ))}
                  <circle r="3.4" fill={f.ctr} stroke={INK} strokeWidth="1.2" />
                </g>
              ))}
              <circle cx="12" cy="14" r="2" fill={c2} stroke={INK} strokeWidth="0.9" />
              <circle cx="62" cy="14" r="1.8" fill={c1} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'prism':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Isometric tumbling cubes */}
            <pattern id={id} width="48" height="41.57" patternUnits="userSpaceOnUse">
              <g stroke={INK} strokeWidth="1.3" strokeLinejoin="round">
                {/* Top face */}
                <polygon points="24,0 48,13.86 24,27.71 0,13.86" fill={c1} />
                {/* Left face */}
                <polygon points="0,13.86 24,27.71 24,41.57 0,27.71" fill={c2} />
                {/* Right face */}
                <polygon points="48,13.86 24,27.71 24,41.57 48,27.71" fill={midMix} />
                {/* Upper corner completions */}
                <polygon points="0,0 24,0 0,13.86" fill={midMix} />
                <polygon points="48,0 24,0 48,13.86" fill={c2} />
                <polygon points="0,27.71 24,41.57 0,41.57" fill={c1} />
                <polygon points="48,27.71 24,41.57 48,41.57" fill={c1} />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    case 'hearts':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={id} width="44" height="40" patternUnits="userSpaceOnUse">
              <rect width="44" height="40" fill={softC1} />
              {[
                { x: 12, y: 12, s: 1.05, r: -10 },
                { x: 34, y: 30, s: 0.9, r: 12 },
              ].map((h, i) => (
                <g key={i} transform={`translate(${h.x} ${h.y}) rotate(${h.r}) scale(${h.s})`}>
                  {/* Offset riso shadow heart */}
                  <path d="M0 1.5 C-3.2 -2.6 -7.2 0.6 -3.8 4.4 L0 8 L3.8 4.4 C7.2 0.6 3.2 -2.6 0 1.5Z" transform="translate(2 1.8)" fill={c2} opacity="0.85" />
                  <path d="M0 1.5 C-3.2 -2.6 -7.2 0.6 -3.8 4.4 L0 8 L3.8 4.4 C7.2 0.6 3.2 -2.6 0 1.5Z" fill={c1} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
                </g>
              ))}
              <circle cx="34" cy="10" r="1.8" fill={c2} />
              <circle cx="10" cy="32" r="1.4" fill={c1} opacity="0.6" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      );

    default:
      return <div className="h-full w-full" style={{ background: c1 }} />;
  }
}
