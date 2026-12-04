'use client';

import { useId } from 'react';

/**
 * Hand-crafted WordMates Gazette / Riso Print banner patterns.
 * Every pattern accepts two customisable ink colours (`c1`, `c2`) and uses
 * fixed print-stock ink & cream tones so banners are completely self-contained
 * and never shift when the page colour theme changes.
 */

const INK = '#1B2140';
const PAPER = '#FBF9F3';

export function BannerArt({
  pattern,
  c1,
  c2,
  c3,
  c4,
}: {
  pattern: string;
  c1: string;
  c2: string;
  c3?: string;
  c4?: string;
}) {
  const rawId = useId();
  const id = `wm-ban-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const softC1 = `color-mix(in oklab, ${c1} 18%, ${PAPER})`;
  const softC2 = `color-mix(in oklab, ${c2} 22%, ${PAPER})`;
  const paleC1 = `color-mix(in oklab, ${c1} 36%, ${PAPER})`;
  const paleC2 = `color-mix(in oklab, ${c2} 36%, ${PAPER})`;
  const deepC1 = `color-mix(in oklab, ${c1} 64%, ${INK})`;
  const deepC2 = `color-mix(in oklab, ${c2} 64%, ${INK})`;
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
          <svg className="absolute inset-x-0 top-0 h-[10px] w-full border-b border-[#1B2140]" aria-hidden>
            <defs>
              <pattern id={`${id}-at`} width="40" height="10" patternUnits="userSpaceOnUse">
                <rect width="40" height="10" fill={PAPER} />
                <polygon points="0,10 12,10 18,0 6,0" fill={c1} stroke={INK} strokeWidth="0.9" />
                <polygon points="20,10 32,10 38,0 26,0" fill={c2} stroke={INK} strokeWidth="0.9" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-at)`} />
          </svg>
          <svg className="absolute inset-x-0 bottom-0 h-[10px] w-full border-t border-[#1B2140]" aria-hidden>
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
            backgroundImage: `radial-gradient(rgba(27, 33, 64, 0.16) 1px, transparent 1.3px), repeating-conic-gradient(from -90deg at 50% 115%, ${c1} 0 8deg, ${c2} 8deg 16deg)`,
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

    case 'aero':
      return (
        <div className="relative h-full w-full overflow-hidden">
          <svg
            className="h-full w-full"
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            aria-hidden
          >
            <defs>
              <linearGradient id={`${id}-aero-sky`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={c1} />
                <stop offset="48%" stopColor={midMix} />
                <stop offset="100%" stopColor={c2} />
              </linearGradient>
              <linearGradient id={`${id}-aero-ribbon1`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.08" />
                <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.46" />
                <stop offset="70%" stopColor={c2} stopOpacity="0.34" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id={`${id}-aero-ribbon2`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={c1} stopOpacity="0.16" />
                <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.38" />
                <stop offset="100%" stopColor={c2} stopOpacity="0.18" />
              </linearGradient>
              <linearGradient id={`${id}-aero-sheen`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
                <stop offset="58%" stopColor="#FFFFFF" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="400" height="120" fill={`url(#${id}-aero-sky)`} />
            {/* Luminous translucent aurora ribbons */}
            <path
              d="M-20 82 C70 34, 150 108, 250 56 C320 20, 370 46, 420 28 L420 74 C350 96, 285 68, 210 98 C125 128, 55 82, -20 112 Z"
              fill={`url(#${id}-aero-ribbon1)`}
            />
            <path
              d="M-20 98 C90 66, 175 26, 280 74 C345 102, 385 78, 420 66 L420 104 C355 118, 290 106, 200 76 C125 52, 55 96, -20 118 Z"
              fill={`url(#${id}-aero-ribbon2)`}
            />
            {/* Crisp caustic light-thread along ribbon crest */}
            <path
              d="M-10 82 C75 36, 155 106, 252 56 C320 22, 372 46, 415 30"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.4"
              strokeOpacity="0.68"
            />
            {/* Glossy top glass specular dome */}
            <path d="M0 0 H400 V38 Q200 66 0 34 Z" fill={`url(#${id}-aero-sheen)`} />
          </svg>
          {/* Non-distorted refractive glass bubbles & soft bokeh orbs */}
          <svg className="absolute inset-0 h-full w-full" aria-hidden>
            <defs>
              <radialGradient id={`${id}-aero-bub`} cx="34%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
                <stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.12" />
                <stop offset="78%" stopColor={c2} stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.62" />
              </radialGradient>
              <radialGradient id={`${id}-aero-bokeh`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
                <stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
              <pattern id={`${id}-aero-orbs`} width="148" height="86" patternUnits="userSpaceOnUse">
                {/* Soft luminous bokeh */}
                <circle cx="24" cy="58" r="14" fill={`url(#${id}-aero-bokeh)`} />
                <circle cx="116" cy="24" r="16" fill={`url(#${id}-aero-bokeh)`} />
                <circle cx="78" cy="68" r="9" fill={`url(#${id}-aero-bokeh)`} />
                {/* Crisp refractive glass bubbles */}
                <g transform="translate(46 28)">
                  <circle r="11" fill={`url(#${id}-aero-bub)`} stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.72" />
                  <path d="M-6.5 -3.5 A7.2 7.2 0 0 1 1.5 -7.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.88" />
                  <circle cx="4.5" cy="5" r="1.4" fill="#FFFFFF" opacity="0.52" />
                </g>
                <g transform="translate(106 54)">
                  <circle r="8.2" fill={`url(#${id}-aero-bub)`} stroke="#FFFFFF" strokeWidth="0.8" strokeOpacity="0.68" />
                  <path d="M-4.8 -2.6 A5.4 5.4 0 0 1 1.2 -5.5" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.85" />
                  <circle cx="3.2" cy="3.6" r="1.1" fill="#FFFFFF" opacity="0.48" />
                </g>
                <g transform="translate(132 22)">
                  <circle r="4.8" fill={`url(#${id}-aero-bub)`} stroke="#FFFFFF" strokeWidth="0.7" strokeOpacity="0.65" />
                  <circle cx="-1.6" cy="-1.6" r="1.2" fill="#FFFFFF" opacity="0.85" />
                </g>
                <g transform="translate(16 20)">
                  <circle r="3.4" fill={`url(#${id}-aero-bub)`} stroke="#FFFFFF" strokeWidth="0.6" strokeOpacity="0.6" />
                  <circle cx="-1" cy="-1" r="0.9" fill="#FFFFFF" opacity="0.82" />
                </g>
                <circle cx="72" cy="18" r="2" fill="#FFFFFF" opacity="0.55" />
                <circle cx="64" cy="54" r="1.6" fill="#FFFFFF" opacity="0.45" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-aero-orbs)`} />
          </svg>
        </div>
      );

    case 'win98':
      return (
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            backgroundColor: c2,
            boxShadow: 'inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #404040',
          }}
        >
          <svg className="h-full w-full" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden>
            <defs>
              <pattern id={`${id}-w98-dither`} width="4" height="4" patternUnits="userSpaceOnUse">
                <rect x="0" y="0" width="2" height="2" fill="#FFFFFF" opacity="0.06" />
                <rect x="2" y="2" width="2" height="2" fill="#000000" opacity="0.08" />
              </pattern>
              <linearGradient id={`${id}-w98-title`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={c1} />
                <stop offset="65%" stopColor={midMix} />
                <stop offset="100%" stopColor={paleC1} />
              </linearGradient>
            </defs>
            {/* Classic Win98 teal desktop + dither */}
            <rect width="400" height="120" fill={c2} />
            <rect width="400" height="120" fill={`url(#${id}-w98-dither)`} />
            {/* Classic battleship-grey 3D beveled dialog frame inset */}
            <rect x="6" y="5" width="388" height="96" fill="#C0C0C0" stroke="#000000" strokeWidth="1.5" />
            <path d="M7.5 100 V6.5 H393" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
            <path d="M393 6.5 V100 H7.5" fill="none" stroke="#808080" strokeWidth="1.5" />
            {/* Classic inner sunken work area */}
            <rect x="11" y="26" width="378" height="70" fill="#DFDFDF" />
            <path d="M11 96 V26 H389" fill="none" stroke="#808080" strokeWidth="1.2" />
            <path d="M389 26 V96 H11" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
            {/* Subtle retro pixel grid inside work area */}
            <line x1="11" y1="49" x2="389" y2="49" stroke="#C0C0C0" strokeWidth="1" />
            <line x1="11" y1="73" x2="389" y2="73" stroke="#C0C0C0" strokeWidth="1" />
            {/* Classic Win98 navy-to-sky gradient titlebar */}
            <rect x="9.5" y="8.5" width="381" height="15" fill={`url(#${id}-w98-title)`} />
            {/* Bottom classic grey taskbar */}
            <rect x="0" y="104" width="400" height="16" fill="#C0C0C0" />
            <line x1="0" y1="104.5" x2="400" y2="104.5" stroke="#FFFFFF" strokeWidth="1.2" />
            {/* Tiny beveled Start button */}
            <rect x="4" y="107" width="34" height="11" fill="#C0C0C0" stroke="#000000" strokeWidth="0.9" />
            <path d="M4.8 117.2 V107.8 H37.2" fill="none" stroke="#FFFFFF" strokeWidth="1" />
            <rect x="7" y="109.5" width="3" height="3" fill="#C02020" />
            <rect x="10.5" y="109.5" width="3" height="3" fill="#008040" />
            <rect x="7" y="113" width="3" height="2.5" fill="#000080" />
            <rect x="10.5" y="113" width="3" height="2.5" fill="#E8B818" />
            <rect x="16" y="111.5" width="17" height="2.5" fill="#000000" opacity="0.72" />
          </svg>
          {/* Pixel-sharp beveled 98 caption buttons */}
          <svg className="absolute right-[13px] top-[10px] h-[11px] w-[39px]" viewBox="0 0 39 11" aria-hidden>
            {[0, 13, 26].map((x) => (
              <g key={x} transform={`translate(${x} 0)`}>
                <rect x="0.5" y="0.5" width="11" height="10" fill="#C0C0C0" stroke="#000000" strokeWidth="1" />
                <path d="M1.2 9.8 V1.2 H10.8" fill="none" stroke="#FFFFFF" strokeWidth="1" />
                <path d="M10.8 1.2 V9.8 H1.2" fill="none" stroke="#808080" strokeWidth="1" />
              </g>
            ))}
            <rect x="3" y="7.2" width="5.5" height="1.6" fill="#000000" />
            <rect x="16" y="2.5" width="6" height="5.5" fill="none" stroke="#000000" strokeWidth="1.2" />
            <line x1="16" y1="3.4" x2="22" y2="3.4" stroke="#000000" strokeWidth="1.6" />
            <path d="M29.2 3 L34.8 8 M34.8 3 L29.2 8" stroke="#000000" strokeWidth="1.5" />
          </svg>
        </div>
      );

    case 'luna':
      return (
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            backgroundColor: '#ECE9D8',
            boxShadow: `inset 0 0 0 2px ${c1}`,
          }}
        >
          {/* Redesigned 2001 Windows XP Bliss sky, cumulus clouds, rolling hills & Luna taskbar */}
          <svg className="h-full w-full" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id={`${id}-luna-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c1} stopOpacity="0.88" />
                <stop offset="42%" stopColor={paleC1} />
                <stop offset="72%" stopColor="#E6F4FF" />
                <stop offset="100%" stopColor="#ECE9D8" />
              </linearGradient>
              <linearGradient id={`${id}-luna-hill1`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={paleC2} />
                <stop offset="100%" stopColor={c2} />
              </linearGradient>
              <linearGradient id={`${id}-luna-hill2`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c2} />
                <stop offset="100%" stopColor={deepC2} />
              </linearGradient>
              <linearGradient id={`${id}-luna-task`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={paleC1} />
                <stop offset="22%" stopColor={c1} />
                <stop offset="100%" stopColor={deepC1} />
              </linearGradient>
              <linearGradient id={`${id}-luna-start`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={paleC2} />
                <stop offset="45%" stopColor={c2} />
                <stop offset="100%" stopColor={deepC2} />
              </linearGradient>
            </defs>
            <rect width="400" height="120" fill={`url(#${id}-luna-sky)`} />
            {/* Sunlit Bliss cumulus clouds */}
            <path d="M24 54 Q40 34 68 41 Q88 26 116 38 Q138 35 150 48 Q162 49 166 56 H16 Z" fill="#FFFFFF" opacity="0.86" />
            <path d="M226 48 Q248 30 278 38 Q304 24 334 39 Q356 36 372 49 H214 Z" fill="#FFFFFF" opacity="0.76" />
            <ellipse cx="192" cy="40" rx="22" ry="6" fill="#FFFFFF" opacity="0.5" />
            {/* Distant rolling Bliss meadow */}
            <path d="M-10 86 Q105 52 225 76 T410 62 V114 H-10 Z" fill={`url(#${id}-luna-hill1)`} opacity="0.88" />
            {/* Foreground lush Bliss hill */}
            <path d="M-10 95 Q92 60 208 88 T410 74 V114 H-10 Z" fill={`url(#${id}-luna-hill2)`} />
            <path d="M-10 95 Q92 60 208 88 T410 74" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.55" />
            {/* Iconic XP taskbar + curved green Start pill peeking along bottom */}
            <rect x="0" y="107" width="400" height="13" fill={`url(#${id}-luna-task)`} />
            <line x1="0" y1="107.6" x2="400" y2="107.6" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.65" />
            <path d="M0 107 H46 Q54 113.5 46 120 H0 Z" fill={`url(#${id}-luna-start)`} />
            <path d="M0 107.8 H45.5" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.7" />
            <circle cx="11" cy="113.5" r="3" fill="#FFFFFF" opacity="0.88" />
            <rect x="17" y="112" width="21" height="3" rx="1.5" fill="#FFFFFF" opacity="0.8" />
          </svg>
          {/* Authentic glossy Luna XP rounded blue titlebar */}
          <svg className="absolute inset-x-0 top-0 h-[18px] w-full" aria-hidden>
            <defs>
              <linearGradient id={`${id}-luna-bar`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6BB0FF" />
                <stop offset="16%" stopColor={c1} />
                <stop offset="56%" stopColor={c1} />
                <stop offset="88%" stopColor={deepC1} />
                <stop offset="100%" stopColor={c1} />
              </linearGradient>
            </defs>
            <rect width="100%" height="18" fill={`url(#${id}-luna-bar)`} />
            <rect x="0" y="1" width="100%" height="1.5" fill="#FFFFFF" opacity="0.65" />
            <rect x="0" y="17" width="100%" height="1" fill={INK} opacity="0.4" />
            {/* Classic 4-pane waving XP emblem */}
            <g transform="translate(6 4)">
              <rect x="0" y="0.5" width="4" height="4" rx="0.6" fill="#F25022" />
              <rect x="4.8" y="0" width="4" height="4" rx="0.6" fill="#7FBA00" />
              <rect x="0" y="5.2" width="4" height="4" rx="0.6" fill="#00A4EF" />
              <rect x="4.8" y="4.8" width="4" height="4" rx="0.6" fill="#FFB900" />
            </g>
            <rect x="20" y="7" width="46" height="4" rx="2" fill="#FFFFFF" opacity="0.55" />
          </svg>
          {/* Glossy XP Minimize / Maximize / Fiery-Red Close caption buttons */}
          <svg className="absolute right-[5px] top-[3px] h-[12px] w-[42px]" viewBox="0 0 42 12" aria-hidden>
            <defs>
              <linearGradient id={`${id}-luna-btn`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
                <stop offset="48%" stopColor={c1} stopOpacity="0.95" />
                <stop offset="100%" stopColor={deepC1} />
              </linearGradient>
              <linearGradient id={`${id}-luna-close`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF9E8A" />
                <stop offset="45%" stopColor="#E14626" />
                <stop offset="100%" stopColor="#A6210C" />
              </linearGradient>
            </defs>
            <rect x="0.5" y="0.5" width="11" height="11" rx="2.2" fill={`url(#${id}-luna-btn)`} stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.9" />
            <rect x="3" y="8" width="5" height="1.6" fill="#FFFFFF" />
            <rect x="15.5" y="0.5" width="11" height="11" rx="2.2" fill={`url(#${id}-luna-btn)`} stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.9" />
            <rect x="18" y="3" width="6" height="6" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
            <rect x="18" y="3" width="6" height="1.6" fill="#FFFFFF" />
            <rect x="30.5" y="0.5" width="11" height="11" rx="2.2" fill={`url(#${id}-luna-close)`} stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.95" />
            <path d="M33.5 3.5 L38.5 8.5 M38.5 3.5 L33.5 8.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'vista':
      return (
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            backgroundColor: '#07121A',
            boxShadow: 'inset 0 1px 0 rgba(210, 248, 255, 0.55), inset 0 0 0 1.5px rgba(80, 210, 235, 0.4)',
          }}
        >
          {/* Windows Vista smoky obsidian sky & luminous Aurora Borealis silk waves */}
          <svg className="h-full w-full" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id={`${id}-vista-bg`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#061019" />
                <stop offset="48%" stopColor="#0C2434" />
                <stop offset="100%" stopColor="#051318" />
              </linearGradient>
              <linearGradient id={`${id}-vista-aur1`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={c1} stopOpacity="0.08" />
                <stop offset="32%" stopColor={c1} stopOpacity="0.82" />
                <stop offset="68%" stopColor={c2} stopOpacity="0.72" />
                <stop offset="100%" stopColor={c2} stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id={`${id}-vista-aur2`} x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor={c2} stopOpacity="0.1" />
                <stop offset="45%" stopColor={c2} stopOpacity="0.65" />
                <stop offset="82%" stopColor={c1} stopOpacity="0.55" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.08" />
              </linearGradient>
              <linearGradient id={`${id}-vista-glass`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
                <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.08" />
                <stop offset="50%" stopColor="#000000" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.05" />
              </linearGradient>
            </defs>
            <rect width="400" height="120" fill={`url(#${id}-vista-bg)`} />
            {/* Sweeping Aurora Borealis curtains */}
            <path d="M-20 96 C60 44, 155 18, 255 56 C320 80, 365 44, 420 26 L420 72 C345 104, 245 110, 155 78 C75 50, 20 82, -20 116 Z" fill={`url(#${id}-vista-aur1)`} />
            <path d="M-20 66 C85 96, 175 26, 285 44 C345 54, 380 30, 420 12 L420 44 C360 72, 290 80, 210 62 C135 45, 55 96, -20 88 Z" fill={`url(#${id}-vista-aur2)`} />
            {/* Razor luminous ribbon crest */}
            <path d="M-10 88 C70 40, 165 24, 260 56 C325 78, 370 44, 415 24" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.55" />
            {/* Crisp Vista 50% smoky glass specular reflection */}
            <rect width="400" height="58" fill={`url(#${id}-vista-glass)`} />
            {/* Luminous pearl light motes */}
            <circle cx="88" cy="36" r="2.2" fill="#FFFFFF" opacity="0.65" />
            <circle cx="294" cy="28" r="1.8" fill="#FFFFFF" opacity="0.55" />
            <circle cx="222" cy="76" r="2.6" fill={c2} opacity="0.7" />
          </svg>
          {/* Smoky obsidian Vista Aero Glass top chrome + glowing caption cluster */}
          <svg className="absolute inset-x-0 top-0 h-[16px] w-full" aria-hidden>
            <rect width="100%" height="16" fill="#060D14" opacity="0.68" />
            <rect x="0" y="0" width="100%" height="7" fill="#FFFFFF" opacity="0.18" />
            <rect x="0" y="15" width="100%" height="1" fill="#A0EEFF" opacity="0.38" />
          </svg>
          <svg className="absolute right-[6px] top-[2px] h-[11px] w-[44px]" viewBox="0 0 44 11" aria-hidden>
            <rect x="0.5" y="0.5" width="12" height="9.5" rx="2" fill="#183044" fillOpacity="0.78" stroke="#FFFFFF" strokeWidth="0.75" strokeOpacity="0.55" />
            <rect x="4" y="6.8" width="5" height="1.3" fill="#FFFFFF" opacity="0.9" />
            <rect x="13.5" y="0.5" width="12" height="9.5" rx="2" fill="#183044" fillOpacity="0.78" stroke="#FFFFFF" strokeWidth="0.75" strokeOpacity="0.55" />
            <rect x="16.8" y="2.8" width="5.4" height="4.8" fill="none" stroke="#FFFFFF" strokeWidth="1.1" opacity="0.9" />
            <rect x="26.5" y="0.5" width="17" height="9.5" rx="2" fill="#CC2E2B" fillOpacity="0.9" stroke="#FFFFFF" strokeWidth="0.8" strokeOpacity="0.8" />
            <path d="M32.5 3 L37.5 7.5 M37.5 3 L32.5 7.5" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'win7':
      return (
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            backgroundColor: '#C8E6FA',
            boxShadow: 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.85)',
          }}
        >
          {/* Windows 7 Aero Crystal Sky, glowing Harmony light ribbons & 45° diagonal glass streaks */}
          <svg className="h-full w-full" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden>
            <defs>
              <linearGradient id={`${id}-w7-sky`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={c1} />
                <stop offset="48%" stopColor={midMix} />
                <stop offset="100%" stopColor={c2} />
              </linearGradient>
              <radialGradient id={`${id}-w7-glow`} cx="52%" cy="32%" r="58%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
                <stop offset="55%" stopColor={paleC2} stopOpacity="0.22" />
                <stop offset="100%" stopColor={c1} stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`${id}-w7-streak`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.06" />
              </linearGradient>
            </defs>
            <rect width="400" height="120" fill={`url(#${id}-w7-sky)`} />
            <rect width="400" height="120" fill={`url(#${id}-w7-glow)`} />
            {/* Signature Windows 7 flowing sunlit light ribbons */}
            <path d="M-20 84 Q95 28 210 66 T420 34" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeOpacity="0.24" strokeLinecap="round" />
            <path d="M-20 96 Q115 44 235 78 T420 52" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeOpacity="0.5" strokeLinecap="round" />
            <path d="M-10 42 Q125 84 260 32 T415 62" fill="none" stroke={paleC2} strokeWidth="2.2" strokeOpacity="0.55" />
            {/* Signature 45° frosted Aero Glass diagonal reflection bands */}
            <polygon points="48,0 112,0 52,120 -12,120" fill={`url(#${id}-w7-streak)`} />
            <polygon points="132,0 156,0 96,120 72,120" fill="#FFFFFF" opacity="0.22" />
            <polygon points="274,0 322,0 262,120 214,120" fill={`url(#${id}-w7-streak)`} opacity="0.7" />
            {/* Translucent Windows 7 Superbar glass strip along bottom */}
            <rect x="0" y="106" width="400" height="14" fill="#0B223B" opacity="0.34" />
            <line x1="0" y1="106.6" x2="400" y2="106.6" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.72" />
            <circle cx="14" cy="113" r="5" fill={c1} stroke="#FFFFFF" strokeWidth="1.2" />
            <circle cx="12.5" cy="111.5" r="1.8" fill="#FFFFFF" opacity="0.82" />
          </svg>
          {/* Frosted crystal Aero top strip + glass caption cluster */}
          <svg className="absolute right-[6px] top-[3px] h-[11px] w-[44px]" viewBox="0 0 44 11" aria-hidden>
            <rect x="0.5" y="0.5" width="12" height="9.5" rx="2.2" fill="#FFFFFF" fillOpacity="0.32" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.85" />
            <rect x="4" y="6.8" width="5" height="1.3" fill="#0B223B" />
            <rect x="13.5" y="0.5" width="12" height="9.5" rx="2.2" fill="#FFFFFF" fillOpacity="0.32" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.85" />
            <rect x="16.8" y="2.8" width="5.4" height="4.8" fill="none" stroke="#0B223B" strokeWidth="1.1" />
            <rect x="26.5" y="0.5" width="17" height="9.5" rx="2.2" fill="#D93F36" fillOpacity="0.92" stroke="#FFFFFF" strokeWidth="0.9" strokeOpacity="0.92" />
            <path d="M32.5 3 L37.5 7.5 M37.5 3 L32.5 7.5" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'heian':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Kasane no Irome silk gradient ground */}
            <linearGradient id={`${id}-heian-silk`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={softC1} />
              <stop offset="50%" stopColor="#F8F2E4" />
              <stop offset="100%" stopColor={softC2} />
            </linearGradient>
            {/* Gilded Kikko hexagonal tortoise-shell micro-lattice */}
            <pattern id={`${id}-heian-kikko`} width="24" height="41.57" patternUnits="userSpaceOnUse">
              <path
                d="M12 0 L24 6.93 V20.78 L12 27.71 L0 20.78 V6.93 Z M12 27.71 V41.57"
                fill="none"
                stroke="#C79F46"
                strokeWidth="0.65"
                opacity="0.4"
              />
              <polygon
                points="12,3.8 20.6,8.8 20.6,18.9 12,23.9 3.4,18.9 3.4,8.8"
                fill="none"
                stroke="#C79F46"
                strokeWidth="0.45"
                opacity="0.26"
              />
              <polyline
                points="0,24.6 8.6,29.6 8.6,39.7 0,44.7"
                fill="none"
                stroke="#C79F46"
                strokeWidth="0.45"
                opacity="0.26"
              />
              <polyline
                points="24,24.6 15.4,29.6 15.4,39.7 24,44.7"
                fill="none"
                stroke="#C79F46"
                strokeWidth="0.45"
                opacity="0.26"
              />
            </pattern>
            {/* Tatewaku rising-steam sinusoidal ribbons & Kinpaku gold leaf */}
            <pattern id={`${id}-heian-tatewaku`} width="72" height="96" patternUnits="userSpaceOnUse">
              {/* Primary Tatewaku left/right opposing silk wave-ribbons */}
              <path
                d="M18 0 C6 24, 6 24, 18 48 C30 72, 30 72, 18 96 L28 96 C40 72, 40 72, 28 48 C16 24, 16 24, 28 0 Z"
                fill={c1}
                opacity="0.46"
              />
              <path
                d="M54 0 C66 24, 66 24, 54 48 C42 72, 42 72, 54 96 L44 96 C32 72, 32 72, 44 48 C56 24, 56 24, 44 0 Z"
                fill={c2}
                opacity="0.44"
              />
              {/* Fine gilt edge threads along Tatewaku silk curves */}
              <path
                d="M18 0 C6 24, 6 24, 18 48 C30 72, 30 72, 18 96 M28 0 C16 24, 16 24, 28 48 C40 72, 40 72, 28 96"
                fill="none"
                stroke="#C79F46"
                strokeWidth="0.85"
                opacity="0.72"
              />
              <path
                d="M54 0 C66 24, 66 24, 54 48 C42 72, 42 72, 54 96 M44 0 C56 24, 56 24, 44 48 C32 72, 32 72, 44 96"
                fill="none"
                stroke={INK}
                strokeWidth="0.7"
                opacity="0.28"
              />
              {/* Auspicious Kumo cloud wisp nestled inside swelled chamber */}
              <path
                d="M27 25 Q31 19 36 21 Q41 19 45 25 Q40 27 36 26 Q32 27 27 25 Z"
                fill="#D4AF52"
                opacity="0.62"
              />
              <path
                d="M-9 73 Q-5 67 0 69 Q5 67 9 73 Q4 75 0 74 Q-4 75 -9 73 Z"
                fill="#D4AF52"
                opacity="0.55"
              />
              <path
                d="M63 73 Q67 67 72 69 Q77 67 81 73 Q76 75 72 74 Q68 75 63 73 Z"
                fill="#D4AF52"
                opacity="0.55"
              />
              {/* Floating Kinpaku gold-leaf square flecks */}
              <rect x="33" y="45" width="4.2" height="4.2" fill="#D9B45A" opacity="0.82" transform="rotate(14 35 47)" />
              <rect x="10" y="14" width="3.2" height="3.2" fill="#E3C471" opacity="0.75" transform="rotate(-18 11.6 15.6)" />
              <rect x="59" y="60" width="3.5" height="3.5" fill="#D9B45A" opacity="0.78" transform="rotate(24 60.7 61.7)" />
              <rect x="2" y="48" width="2.4" height="2.4" fill="#E5C878" opacity="0.7" transform="rotate(8 3.2 49.2)" />
              <rect x="64" y="28" width="2.2" height="2.2" fill="#C99F42" opacity="0.68" transform="rotate(-10 65 29)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-heian-silk)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-heian-kikko)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-heian-tatewaku)`} />
        </svg>
      );

    case 'samurai':
      return (
        <div className="relative h-full w-full overflow-hidden">
          <svg className="h-full w-full" aria-hidden>
            <defs>
              <linearGradient id={`${id}-sam-lacq`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={paleC1} stopOpacity="0.45" />
                <stop offset="18%" stopColor={c1} />
                <stop offset="78%" stopColor={deepC1} />
                <stop offset="100%" stopColor="#0E1018" />
              </linearGradient>
              {/* Overlapping Kozane lacquer scales & Odoshi diagonal silk lacing */}
              <pattern id={`${id}-sam-kozane`} width="44" height="36" patternUnits="userSpaceOnUse">
                <rect width="44" height="36" fill="#0F111A" />
                {/* Row 1 Kozane scales */}
                {[0, 11, 22, 33].map((x) => (
                  <path
                    key={`r1-${x}`}
                    d={`M${x + 0.5} 18 V4 Q${x + 5.5} 0.5 ${x + 10.5} 4 V18 Z`}
                    fill={`url(#${id}-sam-lacq)`}
                    stroke="#0A0C12"
                    strokeWidth="1.1"
                  />
                ))}
                {/* Row 1 Odoshi cross-lacing silk cords */}
                {[0, 11, 22, 33].map((x) => (
                  <g key={`o1-${x}`}>
                    <path
                      d={`M${x + 1.5} 12 L${x + 9.5} 17 M${x + 9.5} 12 L${x + 1.5} 17`}
                      stroke="#090B11"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M${x + 1.5} 12 L${x + 9.5} 17 M${x + 9.5} 12 L${x + 1.5} 17`}
                      stroke={c2}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
                {/* Urushi lacquer tier seam */}
                <line x1="0" y1="18" x2="44" y2="18" stroke="#08090E" strokeWidth="1.8" />
                <line x1="0" y1="18.8" x2="44" y2="18.8" stroke="#D1B064" strokeWidth="0.55" opacity="0.42" />
                {/* Row 2 staggered Kozane scales */}
                {[-5.5, 5.5, 16.5, 27.5, 38.5].map((x) => (
                  <path
                    key={`r2-${x}`}
                    d={`M${x + 0.5} 36 V22 Q${x + 5.5} 18.5 ${x + 10.5} 22 V36 Z`}
                    fill={`url(#${id}-sam-lacq)`}
                    stroke="#0A0C12"
                    strokeWidth="1.1"
                  />
                ))}
                {/* Row 2 Odoshi cross-lacing silk cords */}
                {[-5.5, 5.5, 16.5, 27.5, 38.5].map((x) => (
                  <g key={`o2-${x}`}>
                    <path
                      d={`M${x + 1.5} 30 L${x + 9.5} 35 M${x + 9.5} 30 L${x + 1.5} 35`}
                      stroke="#090B11"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M${x + 1.5} 30 L${x + 9.5} 35 M${x + 9.5} 30 L${x + 1.5} 35`}
                      stroke={c2}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </g>
                ))}
                <line x1="0" y1="35.8" x2="44" y2="35.8" stroke="#D1B064" strokeWidth="0.5" opacity="0.35" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-sam-kozane)`} />
          </svg>
          {/* Subtle forged Hamon tempered steel wave glint */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 400 100"
            preserveAspectRatio="none"
            aria-hidden
          >
            <defs>
              <linearGradient id={`${id}-sam-hamon`} x1="0" y1="0" x2="1" y2="0.4">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.22" />
                <stop offset="62%" stopColor={c2} stopOpacity="0.16" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 68 Q34 46 68 64 T136 56 T204 66 T272 50 T340 62 T400 48 V64 Q340 78 272 64 T136 70 T0 82 Z"
              fill={`url(#${id}-sam-hamon)`}
            />
          </svg>
        </div>
      );

    case 'matrix':
      return (
        <svg className="h-full w-full" shapeRendering="crispEdges" aria-hidden>
          <defs>
            <radialGradient id={`${id}-mtx-glow`} cx="50%" cy="50%" r="70%">
              <stop offset="0%" stopColor={c1} stopOpacity="0.18" />
              <stop offset="100%" stopColor="#07100A" stopOpacity="0" />
            </radialGradient>
            {/* Falling geometric terminal rain columns */}
            <pattern id={`${id}-mtx-rain`} width="128" height="88" patternUnits="userSpaceOnUse">
              {[
                { x: 6, headY: 70, len: 6 },
                { x: 22, headY: 36, len: 5 },
                { x: 38, headY: 82, len: 7 },
                { x: 54, headY: 22, len: 4 },
                { x: 70, headY: 60, len: 6 },
                { x: 86, headY: 46, len: 5 },
                { x: 102, headY: 78, len: 6 },
                { x: 118, headY: 30, len: 5 },
              ].map((col, ci) => (
                <g key={ci}>
                  {Array.from({ length: col.len }, (_, step) => {
                    const y = ((col.headY - (step + 1) * 10) % 88 + 88) % 88;
                    const op = Math.max(0.1, 0.74 - step * 0.12);
                    const variant = (ci + step) % 4;
                    return (
                      <g key={step} fill={c1} opacity={op}>
                        {variant === 0 && (
                          <>
                            <rect x={col.x} y={y} width="6" height="2" />
                            <rect x={col.x + 2} y={y + 3} width="4" height="3" />
                          </>
                        )}
                        {variant === 1 && (
                          <>
                            <rect x={col.x} y={y} width="2" height="6" />
                            <rect x={col.x + 4} y={y + 1} width="2" height="4" />
                          </>
                        )}
                        {variant === 2 && (
                          <>
                            <rect x={col.x + 1} y={y} width="4" height="2" />
                            <rect x={col.x} y={y + 3} width="6" height="2" />
                          </>
                        )}
                        {variant === 3 && (
                          <>
                            <rect x={col.x} y={y} width="3" height="3" />
                            <rect x={col.x + 4} y={y + 4} width="2" height="2" />
                          </>
                        )}
                      </g>
                    );
                  })}
                  {/* Bright leading phosphor head in c2 */}
                  <rect x={col.x - 2} y={col.headY - 2} width="10" height="10" fill={c2} opacity="0.24" />
                  <rect x={col.x} y={col.headY} width="6" height="6" fill={c2} opacity="0.96" />
                  <rect x={col.x + 1.5} y={col.headY + 1.5} width="3" height="3" fill="#FFFFFF" opacity="0.82" />
                </g>
              ))}
            </pattern>
            {/* Subtle horizontal CRT scanlines */}
            <pattern id={`${id}-mtx-scan`} width="4" height="4" patternUnits="userSpaceOnUse">
              <rect width="4" height="1.5" fill="#000000" opacity="0.4" />
              <rect y="2" width="4" height="0.5" fill={c1} opacity="0.06" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="#07100A" />
          <rect width="100%" height="100%" fill={`url(#${id}-mtx-glow)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-mtx-rain)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-mtx-scan)`} />
        </svg>
      );

    case 'royal':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-roy-velvet`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={deepC1} />
              <stop offset="48%" stopColor={c1} />
              <stop offset="100%" stopColor={deepC1} />
            </linearGradient>
            <pattern id={`${id}-roy-damask`} width="56" height="68" patternUnits="userSpaceOnUse">
              {/* Subtle quilted velvet facet light & shadow */}
              <polygon points="28,0 56,34 28,34" fill="#FFFFFF" opacity="0.07" />
              <polygon points="28,34 56,34 28,68" fill="#0A0D1A" opacity="0.16" />
              <polygon points="0,34 28,0 28,34" fill="#0A0D1A" opacity="0.08" />
              <polygon points="0,34 28,34 28,68" fill="#FFFFFF" opacity="0.04" />
              {/* Fine gilt double-stitch diamond seams */}
              <path
                d="M28 0 L56 34 L28 68 L0 34 Z"
                fill="none"
                stroke={c2}
                strokeWidth="1.15"
                opacity="0.72"
              />
              <path
                d="M28 4.2 L52.4 34 L28 63.8 L3.6 34 Z"
                fill="none"
                stroke={c2}
                strokeWidth="0.75"
                strokeDasharray="2.5 2.5"
                opacity="0.58"
              />
              {/* Quilted tuft studs at diamond vertices */}
              {[
                [28, 0],
                [56, 34],
                [28, 68],
                [0, 34],
              ].map(([cx, cy], idx) => (
                <g key={idx} transform={`translate(${cx} ${cy})`}>
                  <circle r="3.4" fill={deepC1} stroke={c2} strokeWidth="0.9" />
                  <circle r="1.4" fill={c2} />
                </g>
              ))}
              {/* Center diamond heraldic fleur-de-lis medallion */}
              <g transform="translate(28 34)">
                <path
                  d="M0 -11 C2.2 -7 2.8 -3 1.4 1.5 L-1.4 1.5 C-2.8 -3 -2.2 -7 0 -11 Z"
                  fill={c2}
                  stroke={INK}
                  strokeWidth="0.7"
                />
                <path
                  d="M-1.5 1.5 C-5.5 -4.5 -10.5 -2.5 -8 2.5 C-6.5 4.5 -3.5 3.5 -1.5 2 Z"
                  fill={c2}
                  stroke={INK}
                  strokeWidth="0.7"
                />
                <path
                  d="M1.5 1.5 C5.5 -4.5 10.5 -2.5 8 2.5 C6.5 4.5 3.5 3.5 1.5 2 Z"
                  fill={c2}
                  stroke={INK}
                  strokeWidth="0.7"
                />
                <rect x="-5.5" y="1.5" width="11" height="2" rx="0.8" fill={c2} stroke={INK} strokeWidth="0.65" />
                <path d="M-2.2 3.8 L0 9.5 L2.2 3.8 Z" fill={c2} stroke={INK} strokeWidth="0.65" />
              </g>
              {/* Alternating corner diamonds: crown-rosette medallions */}
              {[
                [0, 0],
                [56, 0],
                [0, 68],
                [56, 68],
              ].map(([cx, cy], idx) => (
                <g key={`cr-${idx}`} transform={`translate(${cx} ${cy})`}>
                  <path
                    d="M0 -8 L2.4 -2.4 L8 0 L2.4 2.4 L0 8 L-2.4 2.4 L-8 0 L-2.4 -2.4 Z"
                    fill={c2}
                    stroke={INK}
                    strokeWidth="0.7"
                    opacity="0.92"
                  />
                  <circle r="2.2" fill={deepC1} stroke={c2} strokeWidth="0.8" />
                </g>
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-roy-velvet)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-roy-damask)`} />
        </svg>
      );

    case 'neumorph':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-neu-ext1`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
              <stop offset="48%" stopColor={softC1} />
              <stop offset="100%" stopColor={paleC1} />
            </linearGradient>
            <linearGradient id={`${id}-neu-ext2`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.52" />
              <stop offset="52%" stopColor={softC2} />
              <stop offset="100%" stopColor={paleC2} />
            </linearGradient>
            <linearGradient id={`${id}-neu-deb`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(27,33,64,0.16)" />
              <stop offset="52%" stopColor={softC1} />
              <stop offset="100%" stopColor="rgba(255,255,255,0.68)" />
            </linearGradient>
            <pattern id={`${id}-neu-grid`} width="108" height="68" patternUnits="userSpaceOnUse">
              {/* Extruded square clay pillow */}
              <g transform="translate(8 8)">
                <rect x="2.6" y="2.8" width="26" height="26" rx="8" fill="rgba(27,33,64,0.16)" />
                <rect x="-2" y="-2" width="26" height="26" rx="8" fill="rgba(255,255,255,0.65)" />
                <rect width="26" height="26" rx="8" fill={`url(#${id}-neu-ext1)`} stroke="rgba(255,255,255,0.55)" strokeWidth="0.7" />
                <circle cx="13" cy="13" r="4.5" fill={c1} opacity="0.55" />
                <circle cx="12" cy="12" r="1.4" fill="#FFFFFF" opacity="0.65" />
              </g>
              {/* Debossed slider channel with extruded thumb */}
              <g transform="translate(46 12)">
                <rect width="52" height="18" rx="9" fill={`url(#${id}-neu-deb)`} stroke="rgba(27,33,64,0.08)" strokeWidth="0.7" />
                <rect x="1" y="1" width="50" height="16" rx="8" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.8" />
                {/* Raised circular thumb */}
                <circle cx="37.8" cy="10.2" r="6.4" fill="rgba(27,33,64,0.16)" />
                <circle cx="35.2" cy="7.8" r="6.4" fill="rgba(255,255,255,0.65)" />
                <circle cx="36.5" cy="9" r="6.2" fill={`url(#${id}-neu-ext2)`} />
                <circle cx="36.5" cy="9" r="2.6" fill={c2} opacity="0.78" />
              </g>
              {/* Extruded matte capsule */}
              <g transform="translate(8 44)">
                <rect x="2.4" y="2.4" width="48" height="16" rx="8" fill="rgba(27,33,64,0.16)" />
                <rect x="-1.8" y="-1.8" width="48" height="16" rx="8" fill="rgba(255,255,255,0.65)" />
                <rect width="48" height="16" rx="8" fill={`url(#${id}-neu-ext2)`} stroke="rgba(255,255,255,0.55)" strokeWidth="0.7" />
                {[14, 24, 34].map((cx) => (
                  <circle key={cx} cx={cx} cy="8" r="2" fill="rgba(27,33,64,0.16)" />
                ))}
              </g>
              {/* Debossed circular dial well with raised center */}
              <g transform="translate(80 51)">
                <circle r="12.5" fill={`url(#${id}-neu-deb)`} stroke="rgba(27,33,64,0.08)" strokeWidth="0.7" />
                <circle cx="1.6" cy="1.8" r="6.8" fill="rgba(27,33,64,0.16)" />
                <circle cx="-1.3" cy="-1.3" r="6.8" fill="rgba(255,255,255,0.65)" />
                <circle r="6.6" fill={`url(#${id}-neu-ext1)`} />
                <circle r="2.4" fill={c1} opacity="0.75" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={softC1} />
          <rect width="100%" height="100%" fill={`url(#${id}-neu-grid)`} />
        </svg>
      );

    case 'vectordelia':
      return (
        <div className="relative h-full w-full overflow-hidden">
          {/* Energetic Frutiger Metro swooping S-curve ribbons */}
          <svg
            className="h-full w-full"
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            aria-hidden
          >
            <rect width="400" height="120" fill={softC1} />
            <path
              d="M-20 96 C60 12, 140 118, 235 44 C305 -10, 360 56, 420 18 L420 52 C355 92, 300 28, 232 76 C140 140, 58 46, -20 122 Z"
              fill={c1}
            />
            <path
              d="M-20 110 C68 34, 152 126, 244 58 C312 8, 366 66, 420 34 L420 48 C364 80, 310 24, 242 72 C152 138, 66 50, -20 124 Z"
              fill={PAPER}
            />
            <path
              d="M-20 44 C55 96, 130 8, 215 62 C292 110, 350 30, 420 74 L420 102 C348 56, 288 134, 210 84 C128 32, 54 114, -20 68 Z"
              fill={c2}
              opacity="0.92"
            />
            <path
              d="M-20 56 C55 104, 132 22, 214 72 C290 118, 350 44, 420 84 L420 90 C350 50, 290 124, 214 78 C132 28, 55 110, -20 62 Z"
              fill={midMix}
            />
          </svg>
          {/* Non-distorted CS2 pop-art sunbursts, concentric circles & vector blossoms */}
          <svg className="absolute inset-0 h-full w-full" aria-hidden>
            <defs>
              <pattern id={`${id}-vec-pop`} width="144" height="84" patternUnits="userSpaceOnUse">
                {/* Flat pop-art 12-ray sunburst */}
                <g transform="translate(30 26)">
                  {Array.from({ length: 12 }, (_, i) => (
                    <polygon
                      key={i}
                      points="0,0 -2.6,-16 2.6,-16"
                      fill={i % 2 === 0 ? c2 : INK}
                      opacity={i % 2 === 0 ? 0.92 : 0.78}
                      transform={`rotate(${i * 30})`}
                    />
                  ))}
                  <circle r="7.5" fill={PAPER} stroke={INK} strokeWidth="1.3" />
                  <circle r="4" fill={c1} />
                </g>
                {/* Layered concentric bullseye rings */}
                <g transform="translate(108 54)">
                  <circle r="15" fill={c1} stroke={INK} strokeWidth="1.2" />
                  <circle r="10.5" fill={PAPER} />
                  <circle r="6.5" fill={c2} />
                  <circle r="2.8" fill={INK} />
                  <circle cx="-13" cy="-9" r="5" fill={midMix} stroke={INK} strokeWidth="1.1" />
                </g>
                {/* Crisp stylized 5-petal vector blossom silhouette */}
                <g transform="translate(76 22)">
                  {[0, 72, 144, 216, 288].map((a) => (
                    <path
                      key={a}
                      d="M0 0 C-4.2 -4.5 -3.6 -11 0 -12.5 C3.6 -11 4.2 -4.5 0 0 Z"
                      fill={PAPER}
                      stroke={INK}
                      strokeWidth="1.15"
                      transform={`rotate(${a})`}
                    />
                  ))}
                  <circle r="3.4" fill={c2} stroke={INK} strokeWidth="1.1" />
                </g>
                {/* Dynamic vector flourish dots & teardrops */}
                <path
                  d="M14 66 Q26 52 44 62"
                  fill="none"
                  stroke={INK}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="52" cy="64" r="2.8" fill={PAPER} stroke={INK} strokeWidth="1.1" />
                <circle cx="128" cy="18" r="3.4" fill={c1} stroke={INK} strokeWidth="1.1" />
                <circle cx="136" cy="26" r="2" fill={INK} />
                <circle cx="58" cy="46" r="2.2" fill={c2} />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-vec-pop)`} />
          </svg>
        </div>
      );

    case 'morute':
      return (
        <div className="relative h-full w-full overflow-hidden">
          {/* Antique dotted blush wallpaper & Victorian cameo silhouettes */}
          <svg className="h-full w-full" aria-hidden>
            <defs>
              <pattern id={`${id}-mor-wall`} width="64" height="64" patternUnits="userSpaceOnUse">
                <rect width="64" height="64" fill="#F8F3EC" />
                {/* Soft faded blush vertical stripe */}
                <rect x="0" y="0" width="28" height="64" fill={c1} opacity="0.16" />
                {/* Antique dotted wallpaper pin-stripes */}
                {[2, 26, 36, 60].map((x) => (
                  <line
                    key={x}
                    x1={x}
                    y1="0"
                    x2={x}
                    y2="64"
                    stroke={INK}
                    strokeWidth="1.1"
                    strokeDasharray="1 4"
                    strokeLinecap="round"
                    opacity="0.28"
                  />
                ))}
                {/* Silhouetted Victorian keyhole cameo */}
                <g transform="translate(14 32)">
                  <ellipse rx="7.5" ry="10.5" fill="none" stroke={c2} strokeWidth="0.9" strokeDasharray="1.8 1.4" opacity="0.72" />
                  <circle cy="-2.2" r="2.4" fill={INK} opacity="0.68" />
                  <path d="M-1.2 -0.6 L-2.4 5.2 H2.4 L1.2 -0.6 Z" fill={INK} opacity="0.68" />
                </g>
                {/* Delicate crescent moon & rosebud sprig */}
                <g transform="translate(48 20)">
                  <path
                    d="M1 -6.5 A6.2 6.2 0 1 0 6.2 2.4 A4.9 4.9 0 1 1 1 -6.5 Z"
                    fill={c2}
                    stroke={INK}
                    strokeWidth="0.7"
                    opacity="0.82"
                  />
                  <circle cx="3.5" cy="-2.5" r="1.1" fill={INK} opacity="0.6" />
                </g>
                {/* Tiny silhouetted rosebud on slender stem */}
                <g transform="translate(48 48)">
                  <path d="M0 7 Q-1 1 0 -4" fill="none" stroke={INK} strokeWidth="1" opacity="0.62" />
                  <ellipse cx="-3" cy="2" rx="2.6" ry="1.2" fill={INK} opacity="0.52" transform="rotate(-28 -3 2)" />
                  <ellipse cx="3" cy="3" rx="2.4" ry="1.1" fill={INK} opacity="0.52" transform="rotate(24 3 3)" />
                  <path d="M-3 -3.5 C-3 -7.5 3 -7.5 3 -3.5 C3 -1.2 1.2 0 0 0 C-1.2 0 -3 -1.2 -3 -3.5 Z" fill={c2} stroke={INK} strokeWidth="0.7" opacity="0.88" />
                </g>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-mor-wall)`} />
          </svg>
          {/* Top scalloped crochet doily lacework */}
          <svg className="absolute inset-x-0 top-0 h-[14px] w-full" aria-hidden>
            <defs>
              <pattern id={`${id}-mor-lt`} width="28" height="14" patternUnits="userSpaceOnUse">
                <path
                  d="M0 0 H28 V5.5 Q21 13.5 14 5.5 Q7 13.5 0 5.5 Z"
                  fill={PAPER}
                  stroke={INK}
                  strokeWidth="0.85"
                  strokeOpacity="0.4"
                />
                <circle cx="7" cy="5.2" r="1.4" fill={c1} opacity="0.45" />
                <circle cx="21" cy="5.2" r="1.4" fill={c1} opacity="0.45" />
                <circle cx="14" cy="2.6" r="0.9" fill={INK} opacity="0.32" />
                <path d="M2 2.2 H26" stroke={c2} strokeWidth="0.7" strokeDasharray="2 2" opacity="0.55" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-mor-lt)`} />
          </svg>
          {/* Bottom scalloped crochet doily lacework */}
          <svg className="absolute inset-x-0 bottom-0 h-[14px] w-full" aria-hidden>
            <defs>
              <pattern id={`${id}-mor-lb`} width="28" height="14" patternUnits="userSpaceOnUse">
                <path
                  d="M0 14 H28 V8.5 Q21 0.5 14 8.5 Q7 0.5 0 8.5 Z"
                  fill={PAPER}
                  stroke={INK}
                  strokeWidth="0.85"
                  strokeOpacity="0.4"
                />
                <circle cx="7" cy="8.8" r="1.4" fill={c1} opacity="0.45" />
                <circle cx="21" cy="8.8" r="1.4" fill={c1} opacity="0.45" />
                <circle cx="14" cy="11.4" r="0.9" fill={INK} opacity="0.32" />
                <path d="M2 11.8 H26" stroke={c2} strokeWidth="0.7" strokeDasharray="2 2" opacity="0.55" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-mor-lb)`} />
          </svg>
        </div>
      );

    case 'softclub':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Cool desaturated frosted 1999 lounge gradient */}
            <linearGradient id={`${id}-sc-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={softC1} />
              <stop offset="52%" stopColor="#EFF3F6" />
              <stop offset="100%" stopColor={softC2} />
            </linearGradient>
            <linearGradient id={`${id}-sc-pill`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={c1} stopOpacity="0.45" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="100%" stopColor={c2} stopOpacity="0.48" />
            </linearGradient>
            {/* Subtle Swiss technical grid & cross-processed registration ticks */}
            <pattern id={`${id}-sc-grid`} width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M48 0 H0 V48" fill="none" stroke={INK} strokeWidth="0.55" opacity="0.1" />
              <path d="M-3 0 H3 M0 -3 V3 M45 0 H48 M0 45 V48" stroke={INK} strokeWidth="0.85" opacity="0.3" />
              <circle cx="24" cy="24" r="1.1" fill={c1} opacity="0.28" />
            </pattern>
            {/* Large overlapping frosted architectural rings & quiet transit-bar pill */}
            <pattern id={`${id}-sc-arch`} width="220" height="96" patternUnits="userSpaceOnUse">
              <circle cx="54" cy="48" r="36" fill={c1} fillOpacity="0.12" stroke="#FFFFFF" strokeWidth="1.4" strokeOpacity="0.7" />
              <circle cx="54" cy="48" r="24" fill="none" stroke={c1} strokeWidth="0.9" strokeOpacity="0.42" />
              <circle cx="96" cy="40" r="30" fill={c2} fillOpacity="0.14" stroke={INK} strokeWidth="0.75" strokeOpacity="0.26" />
              <circle cx="176" cy="54" r="28" fill="#FFFFFF" fillOpacity="0.32" stroke={c2} strokeWidth="1" strokeOpacity="0.45" />
              {/* Thin Swiss technical hairlines & ticks */}
              <line x1="0" y1="68" x2="220" y2="68" stroke={INK} strokeWidth="0.65" opacity="0.24" />
              <line x1="126" y1="0" x2="126" y2="96" stroke={INK} strokeWidth="0.55" strokeDasharray="3 4" opacity="0.22" />
              {/* Quiet glowing transit-bar pill */}
              <rect x="132" y="22" width="54" height="10" rx="5" fill="#FFFFFF" opacity="0.45" />
              <rect x="134" y="23.5" width="50" height="7" rx="3.5" fill={`url(#${id}-sc-pill)`} stroke={INK} strokeWidth="0.65" strokeOpacity="0.25" />
              <circle cx="141" cy="27" r="1.7" fill={c1} opacity="0.8" />
              <circle cx="148" cy="27" r="1.7" fill={c2} opacity="0.75" />
              <rect x="155" y="26.2" width="22" height="1.6" rx="0.8" fill={INK} opacity="0.28" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-sc-bg)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-sc-grid)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-sc-arch)`} />
        </svg>
      );

    case 'weirdcore':
      return (
        <div className="relative h-full w-full overflow-hidden">
          {/* Washed-out pastel sky & receding perspective checkerboard floor */}
          <svg
            className="h-full w-full"
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            aria-hidden
          >
            <defs>
              <linearGradient id={`${id}-wc-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={paleC1} />
                <stop offset="52%" stopColor="#F3F0EA" />
                <stop offset="100%" stopColor={paleC2} />
              </linearGradient>
              <linearGradient id={`${id}-wc-fog`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F4F1EC" stopOpacity="0.92" />
                <stop offset="55%" stopColor="#F4F1EC" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#F4F1EC" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="400" height="66" fill={`url(#${id}-wc-sky)`} />
            <rect y="66" width="400" height="54" fill="#ECEAE4" />
            {/* Mathematically receding 1-point perspective checkerboard floor (VP 200, 56) */}
            {[
              { y0: 66, y1: 71, row: 0 },
              { y0: 71, y1: 78, row: 1 },
              { y0: 78, y1: 88, row: 2 },
              { y0: 88, y1: 102, row: 3 },
              { y0: 102, y1: 120, row: 4 },
            ].map(({ y0, y1, row }) =>
              Array.from({ length: 12 }, (_, col) => {
                if ((row + col) % 2 !== 0) return null;
                const xBase0 = -200 + col * 66.67;
                const xBase1 = xBase0 + 66.67;
                const t0 = (y0 - 56) / (120 - 56);
                const t1 = (y1 - 56) / (120 - 56);
                const x00 = 200 + (xBase0 - 200) * t0;
                const x01 = 200 + (xBase1 - 200) * t0;
                const x11 = 200 + (xBase1 - 200) * t1;
                const x10 = 200 + (xBase0 - 200) * t1;
                return (
                  <polygon
                    key={`${row}-${col}`}
                    points={`${x00},${y0} ${x01},${y0} ${x11},${y1} ${x10},${y1}`}
                    fill={row % 2 === 0 ? c1 : INK}
                    opacity={row % 2 === 0 ? 0.34 : 0.22}
                  />
                );
              }),
            )}
            {/* Horizon atmospheric haze */}
            <rect y="62" width="400" height="22" fill={`url(#${id}-wc-fog)`} />
            <line x1="0" y1="66" x2="400" y2="66" stroke={INK} strokeWidth="0.7" opacity="0.24" />
          </svg>
          {/* Floating minimalist geometric portal frames, arches & VHS scanline grain */}
          <svg className="absolute inset-0 h-full w-full" aria-hidden>
            <defs>
              <linearGradient id={`${id}-wc-void`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c2} stopOpacity="0.75" />
                <stop offset="100%" stopColor={INK} stopOpacity="0.82" />
              </linearGradient>
              <pattern id={`${id}-wc-portals`} width="196" height="92" patternUnits="userSpaceOnUse">
                {/* Floating liminal doorway arch */}
                <g transform="translate(36 14)">
                  <path
                    d="M0 44 V14 A12 12 0 0 1 24 14 V44 Z"
                    fill={`url(#${id}-wc-void)`}
                    stroke={PAPER}
                    strokeWidth="1.5"
                  />
                  <path
                    d="M-3 46 V14 A15 15 0 0 1 27 14 V46"
                    fill="none"
                    stroke={INK}
                    strokeWidth="0.9"
                    opacity="0.52"
                  />
                  {/* Tiny inner horizon slit */}
                  <line x1="3" y1="30" x2="21" y2="30" stroke={PAPER} strokeWidth="0.8" opacity="0.65" />
                </g>
                {/* Floating geometric wireframe portal frame */}
                <g transform="translate(114 16)">
                  <rect width="38" height="26" fill={PAPER} fillOpacity="0.28" stroke={INK} strokeWidth="1.1" opacity="0.65" />
                  <rect x="4" y="4" width="30" height="18" fill="none" stroke={c1} strokeWidth="1" opacity="0.75" />
                  <circle cx="19" cy="13" r="4.5" fill={c2} stroke={INK} strokeWidth="0.85" />
                </g>
                {/* Detached floating geometric diamond */}
                <polygon points="174,24 180,31 174,38 168,31" fill={PAPER} stroke={INK} strokeWidth="0.9" opacity="0.7" />
              </pattern>
              <pattern id={`${id}-wc-vhs`} width="16" height="4" patternUnits="userSpaceOnUse">
                <rect width="16" height="1" fill={INK} opacity="0.09" />
                <rect x="2" y="2" width="4" height="0.8" fill={c1} opacity="0.08" />
                <rect x="10" y="3" width="3" height="0.8" fill={c2} opacity="0.08" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${id}-wc-portals)`} />
            <rect width="100%" height="100%" fill={`url(#${id}-wc-vhs)`} />
          </svg>
        </div>
      );

    case 'vaporwave':
      return (
        <div className="relative h-full w-full overflow-hidden">
          {/* Twilight sky & receding wireframe horizon grid */}
          <svg
            className="h-full w-full"
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            aria-hidden
          >
            <defs>
              <linearGradient id={`${id}-vap-sky`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={deepC1} />
                <stop offset="46%" stopColor={c1} />
                <stop offset="82%" stopColor={midMix} />
                <stop offset="100%" stopColor={c2} />
              </linearGradient>
              <linearGradient id={`${id}-vap-floor`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={deepC1} />
                <stop offset="100%" stopColor="#120E24" />
              </linearGradient>
              <linearGradient id={`${id}-vap-glow`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c2} stopOpacity="0.52" />
                <stop offset="100%" stopColor={c2} stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="400" height="68" fill={`url(#${id}-vap-sky)`} />
            <rect y="68" width="400" height="52" fill={`url(#${id}-vap-floor)`} />
            <rect y="68" width="400" height="18" fill={`url(#${id}-vap-glow)`} />
            {/* Perspective wireframe horizon grid */}
            <g stroke={c2} strokeWidth="0.95" strokeOpacity="0.78">
              {[68, 71, 75, 81, 89, 100, 114].map((y) => (
                <line key={y} x1="0" y1={y} x2="400" y2={y} />
              ))}
              {[-220, -140, -60, 20, 100, 160, 200, 240, 300, 380, 460, 540, 620].map((x) => (
                <line key={x} x1="200" y1="54" x2={x} y2="120" strokeOpacity="0.65" />
              ))}
            </g>
            {/* Mask horizon over grid convergence above y=68 */}
            <rect width="400" height="68" fill={`url(#${id}-vap-sky)`} />
            <line x1="0" y1="68" x2="400" y2="68" stroke={PAPER} strokeWidth="1.2" strokeOpacity="0.82" />
          </svg>
          {/* Crisp non-distorted striped retro sun centered over horizon */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 120 120"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden
          >
            <defs>
              <linearGradient id={`${id}-vap-sun`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={PAPER} />
                <stop offset="45%" stopColor={c2} />
                <stop offset="100%" stopColor={c1} />
              </linearGradient>
              <mask id={`${id}-vap-sunmask`}>
                <rect width="120" height="120" fill="#FFFFFF" />
                <rect x="20" y="45" width="80" height="1.8" fill="#000000" />
                <rect x="20" y="51" width="80" height="2.4" fill="#000000" />
                <rect x="20" y="57.5" width="80" height="3.1" fill="#000000" />
                <rect x="20" y="64.5" width="80" height="4" fill="#000000" />
                <rect x="20" y="68" width="80" height="52" fill="#000000" />
              </mask>
            </defs>
            <circle cx="60" cy="48" r="31" fill={`url(#${id}-vap-sun)`} mask={`url(#${id}-vap-sunmask)`} />
          </svg>
          {/* Subtle classical fluted-column edge rhythm */}
          <svg className="pointer-events-none absolute inset-y-0 left-0 h-full w-[18px]" aria-hidden>
            <rect width="18" height="100%" fill={PAPER} opacity="0.22" />
            <line x1="4" y1="0" x2="4" y2="100%" stroke={PAPER} strokeWidth="1.2" opacity="0.45" />
            <line x1="9" y1="0" x2="9" y2="100%" stroke={INK} strokeWidth="1.1" opacity="0.28" />
            <line x1="14" y1="0" x2="14" y2="100%" stroke={PAPER} strokeWidth="1.2" opacity="0.45" />
            <line x1="17.5" y1="0" x2="17.5" y2="100%" stroke={INK} strokeWidth="1" opacity="0.38" />
          </svg>
          <svg className="pointer-events-none absolute inset-y-0 right-0 h-full w-[18px]" aria-hidden>
            <rect width="18" height="100%" fill={PAPER} opacity="0.22" />
            <line x1="0.5" y1="0" x2="0.5" y2="100%" stroke={INK} strokeWidth="1" opacity="0.38" />
            <line x1="4" y1="0" x2="4" y2="100%" stroke={PAPER} strokeWidth="1.2" opacity="0.45" />
            <line x1="9" y1="0" x2="9" y2="100%" stroke={INK} strokeWidth="1.1" opacity="0.28" />
            <line x1="14" y1="0" x2="14" y2="100%" stroke={PAPER} strokeWidth="1.2" opacity="0.45" />
          </svg>
        </div>
      );

    case 'cyberpunk':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Technical micro-grid */}
            <pattern id={`${id}-cyb-grid`} width="16" height="16" patternUnits="userSpaceOnUse">
              <path d="M16 0 H0 V16" fill="none" stroke="#FFFFFF" strokeWidth="0.55" opacity="0.065" />
              <circle cx="0" cy="0" r="0.8" fill={c1} opacity="0.28" />
            </pattern>
            {/* Chamfered HUD data blocks, glowing circuit traces & micro-chevron hazard strips */}
            <pattern id={`${id}-cyb-hud`} width="152" height="84" patternUnits="userSpaceOnUse">
              {/* Chamfered diagonal HUD block 1 */}
              <polygon
                points="10,12 58,12 66,20 66,42 18,42 10,34"
                fill={c1}
                fillOpacity="0.16"
                stroke={c1}
                strokeWidth="1.2"
              />
              <rect x="16" y="18" width="24" height="3.2" fill={c1} opacity="0.85" />
              <rect x="16" y="24" width="38" height="2" fill={c1} opacity="0.45" />
              <rect x="16" y="29" width="16" height="2" fill={c2} opacity="0.9" />
              <rect x="35" y="29" width="12" height="2" fill={c1} opacity="0.45" />
              {/* Chamfered diagonal HUD block 2 */}
              <polygon
                points="88,46 138,46 144,52 144,74 96,74 88,66"
                fill={c1}
                fillOpacity="0.14"
                stroke={c1}
                strokeWidth="1.15"
              />
              <rect x="95" y="53" width="30" height="2.8" fill={c1} opacity="0.8" />
              <rect x="95" y="59" width="40" height="1.8" fill={c2} opacity="0.72" />
              <rect x="95" y="64" width="20" height="2" fill={c1} opacity="0.4" />
              {/* Glowing neon PCB circuit traces in c2 */}
              <path
                d="M66 26 H86 L96 16 H134 M18 42 V58 L30 70 H78 L88 60"
                fill="none"
                stroke={c2}
                strokeWidth="3.2"
                strokeOpacity="0.22"
                strokeLinejoin="round"
              />
              <path
                d="M66 26 H86 L96 16 H134 M18 42 V58 L30 70 H78 L88 60"
                fill="none"
                stroke={c2}
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
              {/* Circuit terminal solder pads */}
              {[
                [134, 16],
                [86, 26],
                [30, 70],
                [78, 70],
              ].map(([cx, cy], idx) => (
                <g key={idx}>
                  <circle cx={cx} cy={cy} r="3" fill="#0D0F18" stroke={c2} strokeWidth="1.2" />
                  <circle cx={cx} cy={cy} r="1.1" fill={c2} />
                </g>
              ))}
              {/* Micro-chevron hazard strip */}
              <g transform="translate(86 24)">
                {[0, 7, 14, 21, 28, 35].map((x) => (
                  <polygon
                    key={x}
                    points={`${x},8 ${x + 4},8 ${x + 8},0 ${x + 4},0`}
                    fill={c2}
                    opacity="0.88"
                  />
                ))}
              </g>
              {/* Small targeting bracket */}
              <path d="M12 60 V54 H18 M54 74 H60 V68" fill="none" stroke={c1} strokeWidth="1.1" opacity="0.7" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="#0D0F18" />
          <rect width="100%" height="100%" fill={`url(#${id}-cyb-grid)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-cyb-hud)`} />
        </svg>
      );

    case 'nihon':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Traditional Asanoha (hemp-leaf) exact geometric six-pointed star lattice */}
            <pattern id={`${id}-nih-asanoha`} width="32" height="55.43" patternUnits="userSpaceOnUse">
              {/* Subtle alternating facet wash */}
              <polygon points="16,27.71 16,9.24 32,0" fill={c1} opacity="0.09" />
              <polygon points="16,27.71 32,36.95 32,55.43" fill={c1} opacity="0.09" />
              <polygon points="16,27.71 0,36.95 0,18.48" fill={c1} opacity="0.07" />
              {/* Primary equilateral triangle lattice */}
              <path
                d="M0 0 H32 M0 27.71 H32 M0 55.43 H32 M0 0 L32 55.43 M32 0 L0 55.43"
                fill="none"
                stroke={c1}
                strokeWidth="1.05"
                strokeLinejoin="round"
              />
              {/* Internal centroid spokes forming the 6-pointed hemp-leaf stars */}
              <path
                d="M16 9.24 L0 0 M16 9.24 L32 0 M16 9.24 L16 27.71 M0 18.48 L0 0 M0 18.48 L16 27.71 M32 18.48 L32 0 M32 18.48 L16 27.71 M16 46.19 L0 55.43 M16 46.19 L32 55.43 M16 46.19 L16 27.71 M0 36.95 L0 55.43 M0 36.95 L16 27.71 M32 36.95 L32 55.43 M32 36.95 L16 27.71"
                fill="none"
                stroke={c1}
                strokeWidth="0.9"
                strokeLinejoin="round"
                opacity="0.82"
              />
            </pattern>
            {/* Crisp Hanko square chop seals in secondary ink */}
            <pattern id={`${id}-nih-hanko`} width="192" height="110.86" patternUnits="userSpaceOnUse">
              {[
                { x: 48, y: 27.71, r: -4 },
                { x: 144, y: 83.14, r: 3 },
              ].map((seal, idx) => (
                <g key={idx} transform={`translate(${seal.x} ${seal.y}) rotate(${seal.r})`}>
                  <rect x="-8.5" y="-8.5" width="17" height="17" rx="1.8" fill={c2} opacity="0.92" />
                  <rect x="-6.5" y="-6.5" width="13" height="13" rx="0.8" fill="none" stroke={PAPER} strokeWidth="0.95" />
                  {/* Carved geometric tensho seal-script emblem */}
                  <path
                    d="M-3.5 -3.5 H3.5 M0 -3.5 V3.5 M-3.5 0 H3.5 M-3.5 3.5 H3.5 M-3.5 -1.8 V1.8 M3.5 -1.8 V1.8"
                    fill="none"
                    stroke={PAPER}
                    strokeWidth="1.05"
                    strokeLinecap="square"
                  />
                </g>
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="#F8F4EA" />
          <rect width="100%" height="100%" fill={`url(#${id}-nih-asanoha)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-nih-hanko)`} />
        </svg>
      );

    case 'y2k':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* 1999 liquid-metal brushed diagonal chrome sheen */}
            <linearGradient id={`${id}-y2k-metal`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={c1} />
              <stop offset="22%" stopColor={PAPER} />
              <stop offset="44%" stopColor={midMix} />
              <stop offset="56%" stopColor="#FFFFFF" />
              <stop offset="76%" stopColor={c2} />
              <stop offset="100%" stopColor={deepC1} />
            </linearGradient>
            <linearGradient id={`${id}-y2k-star`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor={PAPER} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
            <pattern id={`${id}-y2k-brush`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)">
              <line x1="0" y1="2" x2="14" y2="2" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.2" />
              <line x1="0" y1="7" x2="14" y2="7" stroke={INK} strokeWidth="0.6" opacity="0.07" />
              <line x1="0" y1="11" x2="14" y2="11" stroke="#FFFFFF" strokeWidth="0.5" opacity="0.14" />
            </pattern>
            {/* Tilted elliptical orbital rings, razor 4-point chrome flares & micro-beads */}
            <pattern id={`${id}-y2k-orbit`} width="164" height="86" patternUnits="userSpaceOnUse">
              {/* Primary tilted chrome orbital ring */}
              <g transform="translate(64 44) rotate(-18)">
                <ellipse rx="46" ry="14" fill="none" stroke={INK} strokeWidth="2.4" opacity="0.25" transform="translate(1 1.4)" />
                <ellipse rx="46" ry="14" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.9" />
                <ellipse rx="34" ry="9" fill="none" stroke={c1} strokeWidth="1.1" opacity="0.72" />
              </g>
              {/* Secondary counter-tilted thin orbital ellipse */}
              <g transform="translate(132 28) rotate(22)">
                <ellipse rx="24" ry="8.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.75" />
                <ellipse rx="24" ry="8.5" fill="none" stroke={INK} strokeWidth="0.6" opacity="0.28" transform="translate(0.7 0.7)" />
              </g>
              {/* Razor-sharp 4-point chrome star flares */}
              <g transform="translate(106 30)">
                <path
                  d="M0 -17 C1.4 -3.2 3.2 -1.4 17 0 C3.2 1.4 1.4 3.2 0 17 C-1.4 3.2 -3.2 1.4 -17 0 C-3.2 -1.4 -1.4 -3.2 0 -17 Z"
                  fill={`url(#${id}-y2k-star)`}
                  stroke={INK}
                  strokeWidth="0.85"
                />
                <circle r="2.2" fill="#FFFFFF" />
              </g>
              <g transform="translate(24 22)">
                <path
                  d="M0 -10 C0.9 -2 2 -0.9 10 0 C2 0.9 0.9 2 0 10 C-0.9 2 -2 0.9 -10 0 C-2 -0.9 -0.9 -2 0 -10 Z"
                  fill="#FFFFFF"
                  stroke={INK}
                  strokeWidth="0.7"
                />
              </g>
              <g transform="translate(142 66)">
                <path
                  d="M0 -8 C0.7 -1.6 1.6 -0.7 8 0 C1.6 0.7 0.7 1.6 0 8 C-0.7 1.6 -1.6 0.7 -8 0 C-1.6 -0.7 -0.7 -1.6 0 -8 Z"
                  fill="#FFFFFF"
                  opacity="0.92"
                />
              </g>
              {/* Liquid chrome micro-beads */}
              {[
                { x: 22, y: 58, r: 3.6 },
                { x: 74, y: 20, r: 2.8 },
                { x: 94, y: 66, r: 2.2 },
                { x: 150, y: 34, r: 3.1 },
              ].map((b, i) => (
                <g key={i} transform={`translate(${b.x} ${b.y})`}>
                  <circle r={b.r} fill={c1} stroke="#FFFFFF" strokeWidth="0.9" />
                  <circle cx={-b.r * 0.3} cy={-b.r * 0.3} r={b.r * 0.34} fill="#FFFFFF" />
                </g>
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-y2k-metal)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-y2k-brush)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-y2k-orbit)`} />
        </svg>
      );

    case 'bauhaus':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* 1920s Weimar Bauhaus archival 32x32 modular geometric grid */}
            <pattern id={`${id}-bau-grid`} width="128" height="64" patternUnits="userSpaceOnUse">
              <rect width="128" height="64" fill="#F5F0E3" />
              {/* Row 1, Cell 0: interlocking quarter-circle fan in c1 */}
              <path d="M0 32 V0 A32 32 0 0 1 32 32 Z" fill={c1} />
              <path d="M0 32 V14 A18 18 0 0 1 18 32 Z" fill="#F5F0E3" />
              <path d="M0 32 V22 A10 10 0 0 1 10 32 Z" fill={INK} />
              {/* Row 1, Cell 1: split primary block & semicircle */}
              <rect x="32" y="0" width="16" height="32" fill={c2} />
              <path d="M48 0 A16 16 0 0 1 48 32 Z" fill={INK} />
              <circle cx="40" cy="16" r="4.5" fill="#F5F0E3" />
              {/* Row 1, Cell 2: concentric compass arcs */}
              <path d="M96 0 A32 32 0 0 1 64 32" fill="none" stroke={INK} strokeWidth="2.2" />
              <path d="M96 0 A22 22 0 0 1 74 22" fill="none" stroke={c1} strokeWidth="3.5" />
              <path d="M96 0 A12 12 0 0 1 84 12" fill="none" stroke={c2} strokeWidth="2.4" />
              <circle cx="72" cy="8" r="4" fill={c2} />
              {/* Row 1, Cell 3: diagonal modernist triangle & black disc */}
              <polygon points="96,0 128,0 128,32" fill={c1} />
              <circle cx="112" cy="16" r="7.5" fill={INK} />
              <circle cx="112" cy="16" r="3" fill="#F5F0E3" />
              {/* Row 2, Cell 0: solid ink square with paper & c2 quarter-circles */}
              <rect x="0" y="32" width="32" height="32" fill={INK} />
              <path d="M32 32 V64 A32 32 0 0 1 0 32 Z" fill={c2} />
              <path d="M32 32 V48 A16 16 0 0 1 16 32 Z" fill="#F5F0E3" />
              {/* Row 2, Cell 1: horizontal structural bars */}
              <rect x="32" y="36" width="32" height="4.5" fill={INK} />
              <rect x="32" y="45" width="32" height="6" fill={c1} />
              <rect x="32" y="55.5" width="32" height="4.5" fill={INK} />
              {/* Row 2, Cell 2: inscribed circle with quadrant split */}
              <circle cx="80" cy="48" r="13" fill={c1} stroke={INK} strokeWidth="1.6" />
              <path d="M80 48 L80 35 A13 13 0 0 1 93 48 Z" fill={c2} />
              <line x1="64" y1="48" x2="96" y2="48" stroke={INK} strokeWidth="1.4" />
              {/* Row 2, Cell 3: opposing quarter-circle in c2 */}
              <path d="M128 64 H96 A32 32 0 0 1 128 32 Z" fill={c2} />
              <path d="M128 64 H110 A18 18 0 0 1 128 46 Z" fill="#F5F0E3" />
              <line x1="96" y1="32" x2="128" y2="64" stroke={INK} strokeWidth="1.6" />
              {/* Bold black structural archival grid rules */}
              <path
                d="M0 0 H128 M0 32 H128 M0 0 V64 M32 0 V64 M64 0 V64 M96 0 V64"
                fill="none"
                stroke={INK}
                strokeWidth="1.6"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-bau-grid)`} />
        </svg>
      );

    case 'solarpunk':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Sunlit conservatory glasshouse sky wash */}
            <linearGradient id={`${id}-sol-bg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDF9EC" />
              <stop offset="50%" stopColor={softC2} />
              <stop offset="100%" stopColor={softC1} />
            </linearGradient>
            <linearGradient id={`${id}-sol-pane1`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={c1} stopOpacity="0.72" />
              <stop offset="100%" stopColor={paleC1} stopOpacity="0.45" />
            </linearGradient>
            <linearGradient id={`${id}-sol-pane2`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c2} stopOpacity="0.76" />
              <stop offset="100%" stopColor={midMix} stopOpacity="0.5" />
            </linearGradient>
            {/* Art Nouveau stained-glass whiplash arches & botanical leaf-fan mullions */}
            <pattern id={`${id}-sol-glass`} width="84" height="96" patternUnits="userSpaceOnUse">
              {/* Outer ogee conservatory arch glass panes */}
              <path
                d="M0 96 V44 C0 22, 22 14, 42 0 C62 14, 84 22, 84 44 V96 Z"
                fill={`url(#${id}-sol-pane1)`}
              />
              {/* Inner luminous botanical rose-window arch */}
              <path
                d="M12 96 V50 C12 32, 26 24, 42 12 C58 24, 72 32, 72 50 V96 Z"
                fill="#FFFDF5"
                fillOpacity="0.52"
              />
              {/* Central sunlit ginkgo / leaf-fan stained-glass medallion */}
              <path d="M42 54 C30 42, 20 34, 24 24 C32 28, 38 38, 42 54 Z" fill={`url(#${id}-sol-pane2)`} />
              <path d="M42 54 C54 42, 64 34, 60 24 C52 28, 46 38, 42 54 Z" fill={`url(#${id}-sol-pane2)`} />
              <path d="M42 54 C35 38, 35 24, 42 16 C49 24, 49 38, 42 54 Z" fill={c2} fillOpacity="0.82" />
              {/* Lower whiplash botanical leaf panes */}
              <path d="M42 96 C28 84, 18 72, 18 58 C28 62, 36 74, 42 96 Z" fill={c1} fillOpacity="0.62" />
              <path d="M42 96 C56 84, 66 72, 66 58 C56 62, 48 74, 42 96 Z" fill={c1} fillOpacity="0.62" />
              {/* Corner spandrel jewels */}
              <path d="M0 0 H42 C22 14, 0 22, 0 44 Z" fill={c2} fillOpacity="0.34" />
              <path d="M84 0 H42 C62 14, 84 22, 84 44 Z" fill={c2} fillOpacity="0.34" />
              {/* Subtle glass specular sheen diagonal */}
              <path d="M16 74 L68 22" stroke="#FFFFFF" strokeWidth="4" strokeOpacity="0.24" />
              {/* Crisp bronze-patina Art Nouveau leadlight mullions */}
              <g fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
                <path d="M0 96 V44 C0 22, 22 14, 42 0 C62 14, 84 22, 84 44 V96" strokeWidth="1.9" />
                <path d="M12 96 V50 C12 32, 26 24, 42 12 C58 24, 72 32, 72 50 V96" strokeWidth="1.25" />
                <path d="M42 0 V96" strokeWidth="1.2" />
                <path d="M42 54 C30 42, 20 34, 24 24 C32 28, 38 38, 42 54 C54 42, 64 34, 60 24 C52 28, 46 38, 42 54" strokeWidth="1.15" />
                <path d="M42 54 C35 38, 35 24, 42 16 C49 24, 49 38, 42 54" strokeWidth="1.15" />
                <path d="M42 96 C28 84, 18 72, 18 58 C28 62, 36 74, 42 96 C56 84, 66 72, 66 58 C56 62, 48 74, 42 96" strokeWidth="1.15" />
                <path d="M0 54 H12 M72 54 H84 M0 95.5 H84" strokeWidth="1.1" />
              </g>
              {/* Sunlit apex leaded bead */}
              <circle cx="42" cy="12" r="2.6" fill={c2} stroke={INK} strokeWidth="1" />
              <circle cx="42" cy="54" r="2.8" fill={PAPER} stroke={INK} strokeWidth="1.1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-sol-bg)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-sol-glass)`} />
        </svg>
      );

    case 'cassette':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Dieter Rams 1978 warm matte console anodized plate */}
            <linearGradient id={`${id}-brn-plate`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F0EDE5" />
              <stop offset="50%" stopColor="#E7E3D9" />
              <stop offset="100%" stopColor="#DDD8CC" />
            </linearGradient>
            <pattern id={`${id}-brn-hw`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Precision-drilled Braun speaker-vent dot-matrix grille (8x6) */}
              {Array.from({ length: 6 }, (_, row) =>
                Array.from({ length: 8 }, (_, col) => {
                  const cx = 14 + col * 7.5;
                  const cy = 15 + row * 8.2;
                  return (
                    <g key={`${row}-${col}`}>
                      <circle cx={cx + 0.5} cy={cy + 0.6} r="1.75" fill="#FFFFFF" opacity="0.72" />
                      <circle cx={cx} cy={cy} r="1.75" fill="#23252C" />
                    </g>
                  );
                }),
              )}
              {/* Crisp technical hairline division & calibration rule */}
              <line x1="78" y1="10" x2="78" y2="62" stroke={INK} strokeWidth="0.75" opacity="0.24" />
              <line x1="88" y1="15" x2="134" y2="15" stroke={INK} strokeWidth="0.75" opacity="0.34" />
              {[88, 97.2, 106.4, 115.6, 124.8, 134].map((x, idx) => (
                <line
                  key={x}
                  x1={x}
                  y1={idx % 2 === 0 ? 12 : 13.5}
                  x2={x}
                  y2="15"
                  stroke={INK}
                  strokeWidth="0.75"
                  opacity="0.4"
                />
              ))}
              {/* Recessed horizontal slider track 1 */}
              <rect x="88" y="23" width="46" height="5" rx="2.5" fill="#262932" />
              <line x1="90" y1="28.4" x2="132" y2="28.4" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.75" />
              {/* Tactile Braun fader cap 1 with c1 notch */}
              <rect x="108" y="20" width="9" height="11" rx="1.4" fill="#F8F6F0" stroke={INK} strokeWidth="0.85" />
              <line x1="112.5" y1="21.5" x2="112.5" y2="29.5" stroke={c1} strokeWidth="1.8" />
              {/* Recessed horizontal slider track 2 */}
              <rect x="88" y="38" width="46" height="5" rx="2.5" fill="#262932" />
              <line x1="90" y1="43.4" x2="132" y2="43.4" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.75" />
              {/* Tactile Braun fader cap 2 with c2 notch */}
              <rect x="96" y="35" width="9" height="11" rx="1.4" fill="#F8F6F0" stroke={INK} strokeWidth="0.85" />
              <line x1="100.5" y1="36.5" x2="100.5" y2="44.5" stroke={c2} strokeWidth="1.8" />
              {/* Bold Dieter Rams circular indicator pips */}
              <g transform="translate(94 56)">
                <circle cx="0.6" cy="0.8" r="4.6" fill="rgba(27,33,64,0.22)" />
                <circle r="4.6" fill={c1} stroke={INK} strokeWidth="0.8" />
                <circle cx="-1.3" cy="-1.3" r="1.2" fill="#FFFFFF" opacity="0.45" />
              </g>
              <g transform="translate(110 56)">
                <circle cx="0.6" cy="0.8" r="4.6" fill="rgba(27,33,64,0.22)" />
                <circle r="4.6" fill={c2} stroke={INK} strokeWidth="0.8" />
                <circle cx="-1.3" cy="-1.3" r="1.2" fill="#FFFFFF" opacity="0.45" />
              </g>
              <g transform="translate(126 56)">
                <circle cx="0.6" cy="0.8" r="4.6" fill="rgba(27,33,64,0.22)" />
                <circle r="4.6" fill="#2E313B" stroke={INK} strokeWidth="0.8" />
                <circle r="1.4" fill={PAPER} opacity="0.72" />
              </g>
              {/* Subtle vertical panel seam */}
              <line x1="143.5" y1="0" x2="143.5" y2="72" stroke={INK} strokeWidth="0.6" opacity="0.14" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-brn-plate)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-brn-hw)`} />
          {/* Precision chassis top & bottom bevel hairlines */}
          <rect x="0" y="0" width="100%" height="1.5" fill="#FFFFFF" opacity="0.75" />
          <rect x="0" y="98%" width="100%" height="2%" fill={INK} opacity="0.12" />
        </svg>
      );

    /* ── Seasonal Holiday & Voxel Craft Banners ─────────────────────────── */

    case 'christmas':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-xmas-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0E261C" />
              <stop offset="65%" stopColor="#143D2B" />
              <stop offset="100%" stopColor="#1D593C" />
            </linearGradient>
            <pattern id={`${id}-xmas-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Snowy pine tree silhouettes along the bottom */}
              <path d="M18 72 L29 44 L40 72 Z M23 55 L29 40 L35 55 Z" fill={c2} stroke={INK} strokeWidth="0.9" />
              <path d="M25 46 L29 40 L33 46 Z" fill="#FFFDF8" />
              <path d="M88 72 L102 38 L116 72 Z M94 52 L102 32 L110 52 Z" fill={c2} stroke={INK} strokeWidth="0.9" />
              <path d="M97 40 L102 32 L107 40 Z" fill="#FFFDF8" />
              {/* Draped string of glowing fairy lights across the top */}
              <path d="M0 10 Q36 28 72 10 Q108 28 144 10" fill="none" stroke="#0A1A12" strokeWidth="1.6" />
              {[
                { x: 18, y: 17, col: '#FFE066' },
                { x: 36, y: 20, col: c1 },
                { x: 54, y: 17, col: '#66D9FF' },
                { x: 90, y: 17, col: '#FFE066' },
                { x: 108, y: 20, col: c1 },
                { x: 126, y: 17, col: '#5EEAD4' },
              ].map((b, i) => (
                <g key={i} transform={`translate(${b.x} ${b.y})`}>
                  <circle r="6" fill={b.col} opacity="0.28" />
                  <ellipse cy="2.6" rx="2.6" ry="3.8" fill={b.col} stroke={INK} strokeWidth="0.8" />
                </g>
              ))}
              {/* Gentle falling snowflakes & golden Bethlehem star */}
              <g stroke="#FFFDF8" strokeWidth="1" strokeLinecap="round" opacity="0.85">
                <path d="M56 42 H64 M60 38 V46 M57 39 L63 45 M63 39 L57 45" />
                <path d="M128 34 H134 M131 31 V37" />
              </g>
              <circle cx="14" cy="36" r="1.4" fill="#FFFDF8" opacity="0.7" />
              <circle cx="74" cy="32" r="1.8" fill="#FFE066" />
              <circle cx="136" cy="54" r="1.5" fill="#FFFDF8" opacity="0.65" />
            </pattern>
            <pattern id={`${id}-xmas-cane`} width="24" height="6" patternUnits="userSpaceOnUse">
              <rect width="24" height="6" fill="#FFFDF8" />
              <path d="M0 6 L6 0 H14 L8 6 Z" fill={c1} />
              <path d="M16 6 L22 0 H24 V6 Z" fill={c2} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-xmas-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-xmas-pat)`} />
          <rect x="0" y="0" width="100%" height="5" fill={`url(#${id}-xmas-cane)`} />
          <rect x="0" y="calc(100% - 5px)" width="100%" height="5" fill={`url(#${id}-xmas-cane)`} />
        </svg>
      );

    case 'halloween':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-hal-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#140A24" />
              <stop offset="55%" stopColor="#261142" />
              <stop offset="100%" stopColor="#3B1940" />
            </linearGradient>
            <pattern id={`${id}-hal-pat`} width="160" height="72" patternUnits="userSpaceOnUse">
              {/* Glowing full harvest moon */}
              <circle cx="122" cy="24" r="17" fill="#FFF1B8" opacity="0.22" />
              <circle cx="122" cy="24" r="12" fill="#FFE28A" stroke={INK} strokeWidth="0.9" />
              {/* Spooky corner spiderweb */}
              <g stroke="#E9D8FD" strokeWidth="0.7" opacity="0.35" fill="none">
                <path d="M0 0 L28 12 M0 0 L18 26 M0 0 L6 30" />
                <path d="M10 4 Q8 10 3 12 M18 8 Q14 17 5 20 M26 11 Q20 24 6 28" />
              </g>
              {/* Swooping bats across the harvest moon */}
              <path d="M104 20 C102 17 98 17 96 20 C99 20 101 21 104 23 C107 21 109 20 112 20 C110 17 106 17 104 20 Z" fill="#12081F" />
              <path d="M52 16 C49 12 44 12 42 16 C46 16 49 18 52 20 C55 18 58 16 62 16 C60 12 55 12 52 16 Z" fill="#12081F" />
              {/* Crooked gravestone & glowing jack-o'-lantern along the foggy hill */}
              <path d="M0 72 Q40 58 80 66 Q120 56 160 66 V72 Z" fill="#12081F" />
              <path d="M22 66 V50 C22 44 34 44 34 50 V66 Z" fill="#4B445C" stroke="#12081F" strokeWidth="1.2" />
              <path d="M28 49 V58 M25 53 H31" stroke="#12081F" strokeWidth="1" opacity="0.55" />
              {/* Glowing carved pumpkin */}
              <g transform="translate(76 61)">
                <rect x="-1.4" y="-9.5" width="2.8" height="3.5" fill="#2B8A3E" />
                <ellipse rx="9.5" ry="7.2" fill={c1} stroke="#12081F" strokeWidth="1.2" />
                <polygon points="-4.5,-1 -2,-2.8 -2,0.5" fill="#FFF3B0" />
                <polygon points="4.5,-1 2,-2.8 2,0.5" fill="#FFF3B0" />
                <path d="M-4.8 2.2 L-2.4 3.8 L0 2.4 L2.4 3.8 L4.8 2.2 L3 4.6 L-3 4.6 Z" fill="#FFF3B0" />
              </g>
              {/* Bubbling green potion glow orb */}
              <circle cx="142" cy="56" r="4" fill="#4ADE80" opacity="0.32" />
              <circle cx="142" cy="56" r="2" fill="#4ADE80" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-hal-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-hal-pat)`} />
        </svg>
      );

    case 'summer':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-sum-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2BB9E8" />
              <stop offset="62%" stopColor="#6CE0F5" />
              <stop offset="100%" stopColor={c1} />
            </linearGradient>
            <pattern id={`${id}-sum-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Striped cabana awning scallops across the top */}
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <path
                  key={i}
                  d={`M${i * 18} 0 H${(i + 1) * 18} V12 A9 6 0 0 1 ${i * 18} 12 Z`}
                  fill={i % 2 === 0 ? c2 : '#FFFDF8'}
                  stroke={INK}
                  strokeWidth="0.8"
                />
              ))}
              {/* Radiant golden sun */}
              <circle cx="116" cy="34" r="13" fill="#FAD046" opacity="0.3" />
              <circle cx="116" cy="34" r="8.5" fill="#FAD046" stroke={INK} strokeWidth="0.9" />
              {/* Sparkling pool wave bands */}
              <path d="M0 54 Q18 48 36 54 T72 54 T108 54 T144 54 V72 H0 Z" fill={c1} opacity="0.85" />
              <path d="M0 60 Q18 55 36 60 T72 60 T108 60 T144 60" fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.65" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-sum-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-sum-pat)`} />
        </svg>
      );

    case 'pascha':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-pas-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0A3A8C" />
              <stop offset="65%" stopColor={c1} />
              <stop offset="100%" stopColor="#4895EF" />
            </linearGradient>
            <pattern id={`${id}-pas-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Santorini whitewashed blue-dome chapel silhouette */}
              <rect x="86" y="42" width="38" height="30" fill="#FFFFFF" stroke={INK} strokeWidth="1" />
              <path d="M90 42 A15 15 0 0 1 120 42 Z" fill={c1} stroke={INK} strokeWidth="1" />
              <path d="M105 20 V27 M102 23 H108" stroke="#F5C742" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M99 54 A6 7 0 0 1 111 54 V72 H99 Z" fill={c1} opacity="0.85" />
              {/* Golden Anastasi fireworks & candle sparkles */}
              {[
                { x: 34, y: 24 },
                { x: 66, y: 18 },
              ].map((fw, i) => (
                <g key={i} transform={`translate(${fw.x} ${fw.y})`} stroke="#FFE066" strokeWidth="1.1" strokeLinecap="round">
                  <line x1="-8" y1="0" x2="8" y2="0" />
                  <line x1="0" y1="-8" x2="0" y2="8" />
                  <line x1="-6" y1="-6" x2="6" y2="6" />
                  <line x1="-6" y1="6" x2="6" y2="-6" />
                </g>
              ))}
              {/* Crimson Kokkina Avga egg accent + Greek meander fret along bottom */}
              <ellipse cx="44" cy="58" rx="5.5" ry="7" fill={c2} stroke={INK} strokeWidth="1" />
              <path d="M0 67 H12 V63 H6 V65 H10 M18 67 H30 V63 H24 V65 H28 M126 67 H138 V63 H132 V65 H136" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-pas-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-pas-pat)`} />
        </svg>
      );

    case 'apokries':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-apo-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={c1} />
              <stop offset="55%" stopColor="#9D4EDD" />
              <stop offset="100%" stopColor="#D63384" />
            </linearGradient>
            <pattern id={`${id}-apo-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Soaring hexagonal Clean Monday Kites (Chartaetos) with ribbon tails */}
              <g transform="translate(36 28) rotate(-14)">
                <polygon points="0,-13 11,-4 8,10 -8,10 -11,-4" fill={c2} stroke={INK} strokeWidth="1.1" />
                <path d="M0 -13 V10 M-11 -4 L11 -4" stroke={INK} strokeWidth="0.9" />
                <path d="M0 10 Q10 22 4 36" fill="none" stroke="#FFFDF9" strokeWidth="1.4" strokeDasharray="3 3" />
              </g>
              <g transform="translate(110 24) rotate(12) scale(0.85)">
                <polygon points="0,-13 11,-4 8,10 -8,10 -11,-4" fill="#38BDF8" stroke={INK} strokeWidth="1.1" />
                <path d="M0 -13 V10 M-11 -4 L11 -4" stroke={INK} strokeWidth="0.9" />
                <path d="M0 10 Q-8 24 -2 36" fill="none" stroke={c2} strokeWidth="1.4" strokeDasharray="3 3" />
              </g>
              {/* Carnival confetti streamers */}
              <path d="M0 54 Q24 44 48 56 T96 52 T144 58" fill="none" stroke={c2} strokeWidth="2.2" opacity="0.8" />
              <circle cx="72" cy="18" r="2.6" fill="#FACC15" />
              <circle cx="82" cy="40" r="2.2" fill="#38BDF8" />
              <circle cx="18" cy="48" r="2.4" fill="#FF6BB5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-apo-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-apo-pat)`} />
        </svg>
      );

    case 'muertos':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-mue-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1B0E2E" />
              <stop offset="100%" stopColor="#321452" />
            </linearGradient>
            <pattern id={`${id}-mue-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* String of colorful Mexican Papel Picado cut-paper banners across top */}
              <path d="M0 4 Q72 16 144 4" fill="none" stroke="#FFF8EB" strokeWidth="1.2" />
              {[
                { x: 6, col: c1 },
                { x: 42, col: c2 },
                { x: 78, col: '#14B8C4' },
                { x: 114, col: '#FACC15' },
              ].map((p, i) => (
                <g key={i} transform={`translate(${p.x} 8)`}>
                  <path d="M0 0 H26 V22 Q20 27 13 22 Q6 27 0 22 Z" fill={p.col} stroke={INK} strokeWidth="0.9" />
                  <circle cx="13" cy="11" r="4.2" fill="#1B0E2E" opacity="0.65" />
                  <circle cx="13" cy="11" r="1.8" fill="#FFF8EB" />
                </g>
              ))}
              {/* Blooming marigold rosettes & glowing altar candles along bottom */}
              {[24, 72, 120].map((cx, i) => (
                <g key={i} transform={`translate(${cx} 56)`}>
                  <circle r="7.5" fill={c1} stroke={INK} strokeWidth="0.9" />
                  <circle r="3.8" fill="#FFD166" />
                </g>
              ))}
              <circle cx="48" cy="48" r="2.2" fill="#FACC15" />
              <circle cx="96" cy="48" r="2.2" fill="#FACC15" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-mue-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-mue-pat)`} />
        </svg>
      );

    case 'vivamexico':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-vm-bg`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={c1} />
              <stop offset="34%" stopColor={c1} />
              <stop offset="34%" stopColor="#FFFDF8" />
              <stop offset="66%" stopColor="#FFFDF8" />
              <stop offset="66%" stopColor={c2} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
            <pattern id={`${id}-vm-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Festive tricolor bunting triangles */}
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <polygon
                  key={i}
                  points={`${i * 24},0 ${(i + 1) * 24},0 ${i * 24 + 12},15`}
                  fill={i % 3 === 0 ? c1 : i % 3 === 1 ? '#F5C43D' : c2}
                  stroke={INK}
                  strokeWidth="0.8"
                />
              ))}
              {/* Hanging festive star piñata in the center */}
              <g transform="translate(72 42)">
                <line x1="0" y1="-28" x2="0" y2="-11" stroke={INK} strokeWidth="1" />
                <polygon points="0,-13 4,-4 13,-4 6,2 9,11 0,6 -9,11 -6,2 -13,-4 -4,-4" fill="#F5C43D" stroke={INK} strokeWidth="1" />
                <circle r="5.5" fill={c2} stroke={INK} strokeWidth="0.9" />
              </g>
              {/* Bursting golden fireworks */}
              <g transform="translate(24 44)" stroke="#F5C43D" strokeWidth="1.2" strokeLinecap="round">
                <line x1="-8" y1="0" x2="8" y2="0" />
                <line x1="0" y1="-8" x2="0" y2="8" />
                <line x1="-5" y1="-5" x2="5" y2="5" />
                <line x1="-5" y1="5" x2="5" y2="-5" />
              </g>
              <g transform="translate(120 44)" stroke="#FFFDF8" strokeWidth="1.2" strokeLinecap="round">
                <line x1="-8" y1="0" x2="8" y2="0" />
                <line x1="0" y1="-8" x2="0" y2="8" />
                <line x1="-5" y1="-5" x2="5" y2="5" />
                <line x1="-5" y1="5" x2="5" y2="-5" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-vm-bg)`} opacity="0.92" />
          <rect width="100%" height="100%" fill={`url(#${id}-vm-pat)`} />
        </svg>
      );

    case 'americana':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={`${id}-usa-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Bold 50s retro diner red-and-white stripes */}
              <rect width="144" height="72" fill="#FFFFFF" />
              <rect y="0" width="144" height="12" fill={c1} />
              <rect y="24" width="144" height="12" fill={c1} />
              <rect y="48" width="144" height="12" fill={c1} />
              {/* Star-spangled cobalt canton & neon diner starburst */}
              <rect width="62" height="38" fill={c2} stroke={INK} strokeWidth="1" />
              {[
                [12, 10], [31, 10], [50, 10],
                [21, 20], [41, 20],
                [12, 30], [31, 30], [50, 30],
              ].map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r="2.2" fill="#FFFFFF" />
              ))}
              {/* Loud kitsch gold 4th-of-July firework burst */}
              <g transform="translate(106 34)">
                <polygon
                  points="0,-16 4,-5 16,-5 6,2 10,14 0,7 -10,14 -6,2 -16,-5 -4,-5"
                  fill="#FACC15"
                  stroke={INK}
                  strokeWidth="1.2"
                />
                <circle r="4.5" fill={c2} />
              </g>
              {/* Retro 50s diner black-and-white checkerboard floor strip */}
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
                <rect key={i} x={i * 12} y="62" width="12" height="10" fill={i % 2 === 0 ? INK : '#FFFFFF'} />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-usa-pat)`} />
        </svg>
      );

    case 'newyear':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-ny-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#090C1A" />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
            <pattern id={`${id}-ny-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Art Deco sunburst rays */}
              <g stroke={c1} strokeWidth="0.9" opacity="0.32">
                <line x1="72" y1="72" x2="0" y2="0" />
                <line x1="72" y1="72" x2="36" y2="0" />
                <line x1="72" y1="72" x2="72" y2="0" />
                <line x1="72" y1="72" x2="108" y2="0" />
                <line x1="72" y1="72" x2="144" y2="0" />
              </g>
              {/* Glowing midnight crystal ball drop */}
              <line x1="72" y1="0" x2="72" y2="20" stroke={c1} strokeWidth="1.8" />
              <circle cx="72" cy="30" r="13" fill={c1} opacity="0.24" />
              <circle cx="72" cy="30" r="9" fill={c1} stroke="#FFFDF8" strokeWidth="1.1" />
              {/* Champagne fireworks & falling gold confetti */}
              <g transform="translate(26 24)" stroke="#FFFDF8" strokeWidth="1.1" strokeLinecap="round">
                <line x1="-9" y1="0" x2="9" y2="0" />
                <line x1="0" y1="-9" x2="0" y2="9" />
                <line x1="-6" y1="-6" x2="6" y2="6" />
                <line x1="-6" y1="6" x2="6" y2="-6" />
              </g>
              <g transform="translate(118 22)" stroke={c1} strokeWidth="1.2" strokeLinecap="round">
                <line x1="-9" y1="0" x2="9" y2="0" />
                <line x1="0" y1="-9" x2="0" y2="9" />
                <line x1="-6" y1="-6" x2="6" y2="6" />
                <line x1="-6" y1="6" x2="6" y2="-6" />
              </g>
              <rect x="44" y="52" width="4" height="4" fill={c1} transform="rotate(24 46 54)" />
              <rect x="102" y="48" width="4" height="4" fill="#FFFDF8" transform="rotate(-18 104 50)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-ny-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-ny-pat)`} />
        </svg>
      );

    case 'valentine':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <pattern id={`${id}-val-pat`} width="96" height="72" patternUnits="userSpaceOnUse">
              <rect width="96" height="72" fill={softC2} />
              {/* Scalloped lace border along top & bottom */}
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <circle key={i} cx={i * 16 + 8} cy="2" r="7" fill="#FFFDF9" stroke={c1} strokeWidth="0.9" />
              ))}
              {/* Floating vintage letterpress hearts & love-note stamp */}
              <path d="M24 32 C20 26 14 30 18 36 L24 42 L30 36 C34 30 28 26 24 32 Z" fill={c1} stroke={INK} strokeWidth="1" />
              <path d="M72 24 C69 20 65 23 68 27 L72 31 L76 27 C79 23 75 20 72 24 Z" fill={c2} stroke={INK} strokeWidth="0.9" />
              <g transform="translate(64 46) rotate(-8)">
                <rect x="-12" y="-8" width="24" height="16" rx="2" fill="#FFFDF9" stroke={INK} strokeWidth="1" />
                <path d="M-12 -8 L0 1 L12 -8" fill="none" stroke={c1} strokeWidth="1.2" />
                <circle cy="1" r="2.2" fill={c1} />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-val-pat)`} />
        </svg>
      );

    case 'lunar':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-lun-bg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8E1117" />
              <stop offset="100%" stopColor={c1} />
            </linearGradient>
            <pattern id={`${id}-lun-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Auspicious golden clouds */}
              <path d="M10 56 Q18 46 28 52 Q36 44 46 52 Q54 48 60 56 Z" fill={c2} opacity="0.3" />
              <path d="M88 58 Q98 48 108 54 Q118 46 128 54 Q136 50 142 58 Z" fill={c2} opacity="0.3" />
              {/* Strung palace silk lanterns with gold tassels */}
              <path d="M0 10 Q72 20 144 10" fill="none" stroke={c2} strokeWidth="1.3" />
              {[36, 108].map((lx, i) => (
                <g key={i} transform={`translate(${lx} 28)`}>
                  <line x1="0" y1="-15" x2="0" y2="-9" stroke={c2} strokeWidth="1.4" />
                  <rect x="-5" y="-9" width="10" height="3" fill={c2} stroke={INK} strokeWidth="0.8" />
                  <ellipse rx="11" ry="9" fill={c1} stroke={c2} strokeWidth="1.5" />
                  <ellipse rx="5" ry="9" fill="none" stroke={c2} strokeWidth="0.9" />
                  <rect x="-4" y="8" width="8" height="3" fill={c2} stroke={INK} strokeWidth="0.8" />
                  <line x1="0" y1="11" x2="0" y2="20" stroke={c2} strokeWidth="2" strokeLinecap="round" />
                </g>
              ))}
              {/* Golden coin sparkle */}
              <circle cx="72" cy="36" r="5" fill={c2} stroke={INK} strokeWidth="0.9" />
              <rect x="70" y="34" width="4" height="4" fill={c1} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-lun-bg)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-lun-pat)`} />
        </svg>
      );

    case 'spring':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-spr-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FCE7F0" />
              <stop offset="100%" stopColor="#E4F5E8" />
            </linearGradient>
            <pattern id={`${id}-spr-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Sweeping sakura branch with 5-petal blossoms */}
              <path d="M0 16 Q48 8 92 26 Q118 36 144 22" fill="none" stroke="#5C3D2E" strokeWidth="2.4" strokeLinecap="round" />
              {[
                [24, 14], [56, 16], [88, 25], [122, 27],
              ].map(([bx, by], i) => (
                <g key={i} transform={`translate(${bx} ${by})`}>
                  <circle cx="-4" cy="-2" r="3.4" fill={c1} opacity="0.85" />
                  <circle cx="4" cy="-2" r="3.4" fill={c1} opacity="0.85" />
                  <circle cx="0" cy="-5" r="3.4" fill="#FFFDF9" />
                  <circle cx="-2.5" cy="3.5" r="3.4" fill="#FFFDF9" />
                  <circle cx="2.5" cy="3.5" r="3.4" fill={c1} opacity="0.85" />
                  <circle r="2" fill="#FACC15" />
                </g>
              ))}
              {/* Drifting petals & meadow tufts */}
              <ellipse cx="42" cy="48" rx="3.8" ry="2.2" fill={c1} opacity="0.7" transform="rotate(28 42 48)" />
              <ellipse cx="106" cy="54" rx="3.4" ry="2" fill={c1} opacity="0.7" transform="rotate(-20 106 54)" />
              <path d="M0 72 Q36 58 72 68 Q108 58 144 68 V72 Z" fill={c2} opacity="0.45" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-spr-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-spr-pat)`} />
        </svg>
      );

    case 'minecraft':
      return (
        <svg className="h-full w-full" style={{ imageRendering: 'pixelated' }} aria-hidden>
          <defs>
            <linearGradient id={`${id}-mc-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6BA8FF" />
              <stop offset="100%" stopColor="#B8DBFF" />
            </linearGradient>
            <pattern id={`${id}-mc-pat`} width="144" height="72" patternUnits="userSpaceOnUse">
              {/* Blocky white pixel clouds & square yellow sun */}
              <rect x="14" y="10" width="28" height="8" fill="#FFFFFF" opacity="0.9" />
              <rect x="20" y="6" width="16" height="4" fill="#FFFFFF" opacity="0.9" />
              <rect x="116" y="8" width="14" height="14" fill="#FFF3A1" stroke="#F5C43D" strokeWidth="2" />
              {/* Pixelated Oak Tree */}
              <rect x="94" y="34" width="8" height="18" fill="#6D4C33" />
              <rect x="82" y="18" width="32" height="16" fill="#2E7D22" />
              <rect x="88" y="12" width="20" height="8" fill="#449930" />
              {/* Stepped green grass hills */}
              <rect x="0" y="48" width="144" height="8" fill={c1} />
              <rect x="44" y="42" width="36" height="8" fill="#549E30" />
              {/* Dirt & underground stone with diamond ore pixels */}
              <rect x="0" y="56" width="144" height="16" fill="#866043" />
              <rect x="0" y="64" width="144" height="8" fill="#6E6E6E" />
              <rect x="22" y="65" width="5" height="5" fill={c2} />
              <rect x="28" y="67" width="4" height="4" fill={c2} />
              <rect x="112" y="65" width="5" height="5" fill="#F7C948" />
              {/* Crisp subtle 8px voxel grid */}
              <path d="M0 48 H144 M0 56 H144 M0 64 H144" stroke="#1E1E1E" strokeWidth="0.9" opacity="0.35" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-mc-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-mc-pat)`} />
        </svg>
      );

    case 'cat': {
      const cat1Coat = c1;
      const cat1Spots = c2;
      const cat2Coat = c3 ?? '#4A4554';
      const cat2Spots = c4 ?? '#FFFDF9';
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-cat-wall`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF7EE" />
              <stop offset="76%" stopColor="#FBECE0" />
              <stop offset="76%" stopColor="#EBD5C1" />
              <stop offset="100%" stopColor="#DEC0A6" />
            </linearGradient>
            <clipPath id={`${id}-c1-head`}>
              <ellipse cx="0" cy="-2" rx="16.5" ry="13.5" />
            </clipPath>
            <clipPath id={`${id}-c2-body`}>
              <ellipse cx="4" cy="5" rx="17" ry="10.5" />
            </clipPath>
            <clipPath id={`${id}-c2-head`}>
              <ellipse cx="0" cy="-1" rx="12.5" ry="10.2" />
            </clipPath>
            <pattern id={`${id}-cat-pat`} width="176" height="72" patternUnits="userSpaceOnUse">
              <rect width="176" height="72" fill={`url(#${id}-cat-wall)`} />
              {/* Subtle cozy cafe wallpaper stripes & sunlit window sill rule */}
              <path d="M22 0 V55 M66 0 V55 M110 0 V55 M154 0 V55" stroke="#E8C9B0" strokeWidth="1" opacity="0.4" />
              <line x1="0" y1="55" x2="176" y2="55" stroke={INK} strokeWidth="1.1" opacity="0.22" />

              {/* Soft floating hearts, sparkles & dainty paw prints */}
              <path d="M84 19 C81.6 15.8 77.8 18 80 21.5 L84 25.5 L88 21.5 C90.2 18 86.4 15.8 84 19 Z" fill="#FF7EA8" stroke={INK} strokeWidth="0.7" opacity="0.9" />
              <g transform="translate(14 16) rotate(-14)" opacity="0.42">
                <ellipse cy="1.2" rx="2.8" ry="2" fill="#C47864" />
                <circle cx="-2.4" cy="-1.6" r="1.1" fill="#C47864" />
                <circle cx="0" cy="-2.4" r="1.1" fill="#C47864" />
                <circle cx="2.4" cy="-1.6" r="1.1" fill="#C47864" />
              </g>
              <g transform="translate(158 17) rotate(16)" opacity="0.42">
                <ellipse cy="1.2" rx="2.8" ry="2" fill="#C47864" />
                <circle cx="-2.4" cy="-1.6" r="1.1" fill="#C47864" />
                <circle cx="0" cy="-2.4" r="1.1" fill="#C47864" />
                <circle cx="2.4" cy="-1.6" r="1.1" fill="#C47864" />
              </g>

              {/* ── CAT 1 (Left): Playful peeking kitty — Coat (c1) + Spots (c2, default black) ── */}
              <g transform="translate(42 46)">
                {/* Playful swishing tail with spotted tip */}
                <path d="M16 11 C25 6 27 -5 21 -9" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
                <path d="M16 11 C25 6 27 -5 21 -9" fill="none" stroke={cat1Coat} strokeWidth="3.8" strokeLinecap="round" />
                <circle cx="21.2" cy="-8.6" r="2.1" fill={cat1Spots} />

                {/* Cozy shoulders peeking over the sill */}
                <path d="M-16 14 C-16 4 16 4 16 14 Z" fill={cat1Coat} stroke={INK} strokeWidth="1.3" />
                <ellipse cx="-8" cy="11" rx="5.5" ry="3.5" fill={cat1Spots} opacity="0.95" />

                {/* Pointy ears (left ear dipped in Cat 1's spot color!) */}
                <polygon points="-15,-7 -13,-23 -2,-13" fill={cat1Spots} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
                <polygon points="-12.5,-9 -11.5,-18.5 -5.5,-13" fill="#FFA6C2" />
                <polygon points="15,-7 13,-23 2,-13" fill={cat1Coat} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
                <polygon points="12.5,-9 11.5,-18.5 5.5,-13" fill="#FFA6C2" />

                {/* Plump kitty head + clipped organic spots in c2 */}
                <ellipse cx="0" cy="-2" rx="16.5" ry="13.5" fill={cat1Coat} />
                <g clipPath={`url(#${id}-c1-head)`}>
                  {/* Cute forehead patch & cheek spot in c2 (black by default) */}
                  <ellipse cx="-9.5" cy="-10.5" rx="9" ry="7.2" fill={cat1Spots} />
                  <ellipse cx="12" cy="4.5" rx="6.5" ry="5.5" fill={cat1Spots} />
                  <circle cx="4.5" cy="-12.5" r="3.6" fill={cat1Spots} />
                </g>
                <ellipse cx="0" cy="-2" rx="16.5" ry="13.5" fill="none" stroke={INK} strokeWidth="1.35" />

                {/* Expressive glossy eyes with soft sclera halo so they read clearly on dark coats too */}
                <circle cx="-6" cy="-2.8" r="2.9" fill="#FFFDF9" />
                <circle cx="-6" cy="-2.8" r="2.2" fill="#18161F" />
                <circle cx="-6.8" cy="-3.6" r="0.85" fill="#FFFFFF" />
                <circle cx="6" cy="-2.8" r="2.9" fill="#FFFDF9" />
                <circle cx="6" cy="-2.8" r="2.2" fill="#18161F" />
                <circle cx="5.2" cy="-3.6" r="0.85" fill="#FFFFFF" />

                {/* Rosy cheeks, tiny pink nose & :3 smile */}
                <ellipse cx="-10.5" cy="1.2" rx="2.6" ry="1.35" fill="#FF99B8" opacity="0.72" />
                <ellipse cx="10.5" cy="1.2" rx="2.6" ry="1.35" fill="#FF99B8" opacity="0.72" />
                <polygon points="-2,-0.2 2,-0.2 0,1.8" fill="#FF84AA" stroke={INK} strokeWidth="0.6" />
                <path d="M-3.6 2.8 Q-1.8 4.8 0 2.5 Q1.8 4.8 3.6 2.8" fill="none" stroke={INK} strokeWidth="1.15" strokeLinecap="round" />

                {/* Dainty whiskers */}
                <path d="M-13.5 -0.8 L-20.5 -2.4 M-13.5 2 L-20.5 3 M13.5 -0.8 L20.5 -2.4 M13.5 2 L20.5 3" stroke={INK} strokeWidth="0.95" strokeLinecap="round" opacity="0.75" />

                {/* Cute resting paws (one spotted!) */}
                <ellipse cx="-8.5" cy="13" rx="4.4" ry="3" fill={cat1Coat} stroke={INK} strokeWidth="1.15" />
                <ellipse cx="8.5" cy="13" rx="4.4" ry="3" fill={cat1Spots} stroke={INK} strokeWidth="1.15" />
              </g>

              {/* Rolling pastel yarn ball between the two kitties */}
              <g transform="translate(86 55)">
                <circle r="6.8" fill="#FF84AA" stroke={INK} strokeWidth="1.15" />
                <path d="M-5.5 -2 Q0 2 5.5 -2.5 M-4.5 2.5 Q1 -1 4.5 3.5 M-2 -6 Q2 0 -2 6" fill="none" stroke="#FFFDF9" strokeWidth="0.95" opacity="0.8" />
                <path d="M5.5 3 Q10 6 13 3" fill="none" stroke="#FF84AA" strokeWidth="1.3" strokeLinecap="round" />
              </g>

              {/* ── CAT 2 (Right): Cozy snuggled kitty — Coat (c3) + Spots (c4, default white) ── */}
              <g transform="translate(128 48)">
                {/* Curled tail with c4 (white) tip */}
                <path d="M16 5 C25 3 27 -8 20 -11 C17 -12 16 -8 19 -6" fill="none" stroke={INK} strokeWidth="5.8" strokeLinecap="round" />
                <path d="M16 5 C25 3 27 -8 20 -11 C17 -12 16 -8 19 -6" fill="none" stroke={cat2Coat} strokeWidth="3.6" strokeLinecap="round" />
                <circle cx="19.5" cy="-7" r="2.2" fill={cat2Spots} />

                {/* Snuggled loaf body + c4 (white) saddle & belly spots */}
                <ellipse cx="4" cy="5" rx="17" ry="10.5" fill={cat2Coat} />
                <g clipPath={`url(#${id}-c2-body)`}>
                  <ellipse cx="11" cy="2.5" rx="7.5" ry="5.5" fill={cat2Spots} />
                  <ellipse cx="-2" cy="11" rx="9" ry="5" fill={cat2Spots} />
                </g>
                <ellipse cx="4" cy="5" rx="17" ry="10.5" fill="none" stroke={INK} strokeWidth="1.3" />

                {/* Cozy head tucked left */}
                <g transform="translate(-8 -4)">
                  <polygon points="-11,-5 -9.5,-17.5 -2,-9.5" fill={cat2Coat} stroke={INK} strokeWidth="1.25" strokeLinejoin="round" />
                  <polygon points="-9,-7 -8.4,-14 -4,-9" fill="#FFA6C2" />
                  <polygon points="11,-5 9.5,-17.5 2,-9.5" fill={cat2Spots} stroke={INK} strokeWidth="1.25" strokeLinejoin="round" />
                  <polygon points="9,-7 8.4,-14 4,-9" fill="#FFA6C2" />

                  <ellipse cx="0" cy="-1" rx="12.5" ry="10.2" fill={cat2Coat} />
                  <g clipPath={`url(#${id}-c2-head)`}>
                    {/* Cute tuxedo/blaze muzzle & forehead patch in c4 (white by default) */}
                    <ellipse cx="0" cy="5.5" rx="8.5" ry="5.6" fill={cat2Spots} />
                    <ellipse cx="7.5" cy="-7.5" rx="6.5" ry="5.5" fill={cat2Spots} />
                  </g>
                  <ellipse cx="0" cy="-1" rx="12.5" ry="10.2" fill="none" stroke={INK} strokeWidth="1.3" />

                  {/* Happy cozy eyes with soft halo for dark-coat visibility */}
                  <path d="M-7 -1.2 Q-4.8 -4 -2.6 -1.2 M2.6 -1.2 Q4.8 -4 7 -1.2" fill="none" stroke="#FFFDF9" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
                  <path d="M-7 -1.2 Q-4.8 -4 -2.6 -1.2 M2.6 -1.2 Q4.8 -4 7 -1.2" fill="none" stroke="#18161F" strokeWidth="1.35" strokeLinecap="round" />
                  <polygon points="-1.6,1.2 1.6,1.2 0,2.8" fill="#FF84AA" stroke={INK} strokeWidth="0.55" />
                  <path d="M-2.8 3.6 Q-1.4 5.2 0 3.4 Q1.4 5.2 2.8 3.6" fill="none" stroke={INK} strokeWidth="1" strokeLinecap="round" />
                </g>

                {/* Cute c4 (white) front mittens tucked neatly */}
                <ellipse cx="-9" cy="13.5" rx="4" ry="2.6" fill={cat2Spots} stroke={INK} strokeWidth="1.1" />
                <ellipse cx="-1" cy="14" rx="4" ry="2.6" fill={cat2Spots} stroke={INK} strokeWidth="1.1" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-cat-pat)`} />
        </svg>
      );
    }

    default:
      return <div className="h-full w-full" style={{ background: c1 }} />;
  }
}
