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
  c5,
  c6,
}: {
  pattern: string;
  c1: string;
  c2: string;
  c3?: string;
  c4?: string;
  c5?: string;
  c6?: string;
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
            {/* Seamless woven holiday Scots Tartan micro-plaid ground */}
            <pattern id={`${id}-xmas-tartan`} width="56" height="56" patternUnits="userSpaceOnUse">
              <rect width="56" height="56" fill={deepC2} />
              <rect x="0" y="0" width="56" height="16" fill={c2} opacity="0.55" />
              <rect x="0" y="0" width="16" height="56" fill={c2} opacity="0.55" />
              <rect x="24" y="0" width="8" height="56" fill={c1} opacity="0.34" />
              <rect x="0" y="24" width="56" height="8" fill={c1} opacity="0.34" />
              <line x1="28" y1="0" x2="28" y2="56" stroke="#F5C742" strokeWidth="1" opacity="0.45" />
              <line x1="0" y1="28" x2="56" y2="28" stroke="#F5C742" strokeWidth="1" opacity="0.45" />
              <line x1="8" y1="0" x2="8" y2="56" stroke="#FFFDF8" strokeWidth="0.6" strokeDasharray="2 3" opacity="0.22" />
              <line x1="0" y1="8" x2="56" y2="8" stroke="#FFFDF8" strokeWidth="0.6" strokeDasharray="2 3" opacity="0.22" />
            </pattern>
            {/* Seamless 112x112 half-drop festive ornament, pine & filigree snowflake wallpaper */}
            <pattern id={`${id}-xmas-pat`} width="112" height="112" patternUnits="userSpaceOnUse">
              {/* Bauble Ornament & Holly Sprigs (half-drop pair) */}
              {[
                [28, 29],
                [84, 85],
              ].map(([cx, cy], idx) => (
                <g key={`orb-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Twin holly leaves behind bauble */}
                  <path d="M-2 -11 C-9 -17 -16 -14 -14 -6 C-10 -8 -6 -7 -2 -11 Z" fill={c2} stroke={INK} strokeWidth="0.95" />
                  <path d="M2 -11 C9 -17 16 -14 14 -6 C10 -8 6 -7 2 -11 Z" fill={c2} stroke={INK} strokeWidth="0.95" />
                  {/* Gilt crown cap & ring */}
                  <circle cx="0" cy="-14.5" r="2.2" fill="none" stroke="#F5C742" strokeWidth="1.2" />
                  <rect x="-3.5" y="-12.5" width="7" height="3.6" rx="1" fill="#F5C742" stroke={INK} strokeWidth="0.9" />
                  {/* Glossy spherical bauble in c1 */}
                  <circle cy="2" r="11.2" fill={c1} stroke={INK} strokeWidth="1.25" />
                  <path d="M-10.2 0 Q0 4.5 10.2 0 M-9.6 5 Q0 9 9.6 5" fill="none" stroke="#F5C742" strokeWidth="1.5" opacity="0.9" />
                  <circle cx="-4" cy="-3.5" r="2.5" fill="#FFFFFF" opacity="0.55" />
                  <circle cx="-6" cy="-0.5" r="1" fill="#FFFFFF" opacity="0.5" />
                  {/* Three scarlet holly berries at top */}
                  <circle cx="-2.4" cy="-10.5" r="1.9" fill="#FF4B5C" stroke={INK} strokeWidth="0.7" />
                  <circle cx="2.4" cy="-10.5" r="1.9" fill="#FF4B5C" stroke={INK} strokeWidth="0.7" />
                  <circle cx="0" cy="-8.8" r="1.9" fill="#FF4B5C" stroke={INK} strokeWidth="0.7" />
                </g>
              ))}

              {/* Snow-Dusted Mini Evergreen Tree with Bethlehem Star (half-drop pair) */}
              {[
                [84, 28],
                [28, 84],
              ].map(([cx, cy], idx) => (
                <g key={`tree-${idx}`} transform={`translate(${cx} ${cy})`}>
                  <rect x="-2.4" y="9" width="4.8" height="6" rx="0.8" fill="#6E4427" stroke={INK} strokeWidth="0.9" />
                  <path d="M0 -11 L13 10 H-13 Z" fill={c2} stroke={INK} strokeWidth="1.15" strokeLinejoin="round" />
                  <path d="M0 -13 L10 3 H-10 Z" fill={c2} stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
                  <path d="M0 -15 L7 -4 H-7 Z" fill={c2} stroke={INK} strokeWidth="1.05" strokeLinejoin="round" />
                  {/* Snow frosting on bough tips */}
                  <path d="M-4.2 -7.2 Q0 -5 4.2 -7.2 M-7 0 Q0 2.6 7 0 M-9.6 7.4 Q0 10 9.6 7.4" fill="none" stroke="#FFFDF8" strokeWidth="1.4" strokeLinecap="round" opacity="0.9" />
                  {/* Tiny twinkling baubles */}
                  <circle cx="-3.5" cy="1" r="1.6" fill={c1} stroke={INK} strokeWidth="0.6" />
                  <circle cx="4.2" cy="5.5" r="1.6" fill="#FFE066" stroke={INK} strokeWidth="0.6" />
                  <circle cx="-5.5" cy="7" r="1.4" fill="#66D9FF" stroke={INK} strokeWidth="0.6" />
                  {/* Golden star finial */}
                  <polygon points="0,-21 1.6,-16.8 6,-16.6 2.5,-14 3.7,-9.8 0,-12.3 -3.7,-9.8 -2.5,-14 -6,-16.6 -1.6,-16.8" fill="#FFE066" stroke={INK} strokeWidth="0.75" />
                </g>
              ))}

              {/* Seamless Edge-Wrapping 6-Point Filigree Snowflakes */}
              {[
                [0, 56],
                [112, 56],
                [56, 0],
                [56, 112],
              ].map(([sx, sy], idx) => (
                <g key={`flk-${idx}`} transform={`translate(${sx} ${sy})`} stroke="#FFFDF8" strokeWidth="1.2" strokeLinecap="round" opacity="0.9">
                  <line x1="-8" y1="0" x2="8" y2="0" />
                  <line x1="-4" y1="-6.9" x2="4" y2="6.9" />
                  <line x1="4" y1="-6.9" x2="-4" y2="6.9" />
                  <circle r="2.2" fill="#FFFDF8" stroke="none" />
                </g>
              ))}

              {/* Twinkling Golden 4-Point Stars at Center & Corners */}
              {[
                [56, 56],
                [0, 0],
                [112, 0],
                [0, 112],
                [112, 112],
              ].map(([gx, gy], idx) => (
                <path
                  key={`st-${idx}`}
                  d={`M${gx} ${gy - 6} L${gx + 1.8} ${gy - 1.8} L${gx + 6} ${gy} L${gx + 1.8} ${gy + 1.8} L${gx} ${gy + 6} L${gx - 1.8} ${gy + 1.8} L${gx - 6} ${gy} L${gx - 1.8} ${gy - 1.8} Z`}
                  fill="#FFE066"
                  stroke={INK}
                  strokeWidth="0.65"
                  opacity="0.92"
                />
              ))}
              {/* Gentle snow flurries */}
              {[
                [12, 50], [45, 14], [100, 50], [67, 100], [12, 102], [100, 10],
              ].map(([dx, dy], idx) => (
                <circle key={`dot-${idx}`} cx={dx} cy={dy} r="1.5" fill="#FFFDF8" opacity="0.72" />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-xmas-tartan)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-xmas-pat)`} />
        </svg>
      );

    case 'halloween':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-hal-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#140924" />
              <stop offset="50%" stopColor="#24103E" />
              <stop offset="100%" stopColor="#190B2D" />
            </linearGradient>
            {/* Seamless 112x112 Haunted Mansion Gothic Ogee Damask: Pumpkins, Green Potions & Bats */}
            <pattern id={`${id}-hal-pat`} width="112" height="112" patternUnits="userSpaceOnUse">
              {/* Interlocking Gothic Ogee Cobweb Lattice wrapping seamlessly on all 4 edges */}
              <path
                d="M0 56 C18 46, 38 18, 56 0 C74 18, 94 46, 112 56 C94 66, 74 94, 56 112 C38 94, 18 66, 0 56 Z"
                fill="none"
                stroke={c2}
                strokeWidth="1.5"
                opacity="0.52"
              />
              <path
                d="M0 0 C18 18, 38 46, 56 56 C74 46, 94 18, 112 0 M0 112 C18 94, 38 66, 56 56 C74 66, 94 94, 112 112"
                fill="none"
                stroke={c2}
                strokeWidth="1.15"
                strokeDasharray="3 3"
                opacity="0.38"
              />
              {/* Delicate spiderweb arcs at wrap vertices */}
              {[
                [56, 56],
                [0, 0],
                [112, 0],
                [0, 112],
                [112, 112],
              ].map(([wx, wy], idx) => (
                <g key={`web-${idx}`} transform={`translate(${wx} ${wy})`} stroke="#E9D8FD" strokeWidth="0.7" opacity="0.28" fill="none">
                  <circle r="7" />
                  <circle r="13" strokeDasharray="3 3" />
                  <path d="M-13 0 H13 M0 -13 V13 M-9 -9 L9 9 M9 -9 L-9 9" />
                </g>
              ))}

              {/* Glowing Carved Jack-o'-Lantern (half-drop pair) */}
              {[
                [28, 30],
                [84, 86],
              ].map(([cx, cy], idx) => (
                <g key={`pum-${idx}`} transform={`translate(${cx} ${cy})`}>
                  <circle r="15" fill={c1} opacity="0.18" />
                  {/* Curled green vine & stem */}
                  <path d="M-1.5 -10 Q0 -15 3.5 -14.5" fill="none" stroke="#22C55E" strokeWidth="2.4" strokeLinecap="round" />
                  <path d="M3 -13 Q8 -15 9 -10" fill="none" stroke="#4ADE80" strokeWidth="1.1" strokeLinecap="round" />
                  {/* Ribbed pumpkin lobes */}
                  <ellipse cx="-6.5" cy="0" rx="6.5" ry="9.5" fill={deepC1} stroke="#12081F" strokeWidth="1.1" />
                  <ellipse cx="6.5" cy="0" rx="6.5" ry="9.5" fill={deepC1} stroke="#12081F" strokeWidth="1.1" />
                  <ellipse cx="0" cy="0" rx="8.2" ry="10.4" fill={c1} stroke="#12081F" strokeWidth="1.2" />
                  {/* Warm glowing carved face */}
                  <polygon points="-5.2,-1.5 -2,-4.2 -1.6,-0.5" fill="#FFF3B0" />
                  <polygon points="5.2,-1.5 2,-4.2 1.6,-0.5" fill="#FFF3B0" />
                  <polygon points="0,-0.4 -1.4,1.6 1.4,1.6" fill="#FFE066" />
                  <path d="M-5.8 3 L-3.2 4.8 L-1.2 3.2 L1.2 4.8 L3.2 3.2 L5.8 3 L3.8 6.4 L-3.8 6.4 Z" fill="#FFF3B0" />
                </g>
              ))}

              {/* Bubbling Green Magic Potion Flask (half-drop pair) */}
              {[
                [84, 30],
                [28, 86],
              ].map(([cx, cy], idx) => (
                <g key={`pot-${idx}`} transform={`translate(${cx} ${cy})`}>
                  <circle cy="2" r="14.5" fill="#22C55E" opacity="0.2" />
                  {/* Rising luminous green bubbles */}
                  <circle cx="-4" cy="-14" r="1.8" fill="#86EFAC" opacity="0.9" />
                  <circle cx="3" cy="-16.5" r="2.3" fill="#4ADE80" stroke="#12081F" strokeWidth="0.65" />
                  <circle cx="5.5" cy="-11" r="1.3" fill="#BBF7D0" />
                  {/* Cork & bottle neck */}
                  <rect x="-3" y="-11.5" width="6" height="3.8" rx="0.8" fill="#B07A48" stroke="#12081F" strokeWidth="0.9" />
                  <rect x="-4.5" y="-8.2" width="9" height="3.5" rx="1" fill="#C4B5FD" stroke="#12081F" strokeWidth="0.95" />
                  {/* Glass bulb filled with glowing magic green elixir */}
                  <circle cy="3.2" r="9.6" fill="#1F1233" stroke="#E9D8FD" strokeWidth="1.2" />
                  <path d="M-8.6 1.5 Q-4 -0.8 0 1.6 Q4 3.8 8.6 1.2 A9 9 0 1 1 -8.6 1.5 Z" fill="#22C55E" />
                  <path d="M-7.8 3.2 Q-2 5.4 7.8 2.8 A8.4 8.4 0 0 1 -7.8 3.2 Z" fill="#4ADE80" opacity="0.7" />
                  <circle cx="-3" cy="5.5" r="1.5" fill="#DCFCE7" />
                  <circle cx="3.2" cy="7.2" r="1.1" fill="#DCFCE7" />
                  {/* Crisp glass highlight */}
                  <path d="M-5.5 -2.2 A7.2 7.2 0 0 1 -1 -5.2" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />
                </g>
              ))}

              {/* Crescent Moon & Swooping Bats tucked seamlessly into mid-edges */}
              {[
                [56, 12],
                [56, 100],
              ].map(([bx, by], idx) => (
                <g key={`bat-${idx}`} transform={`translate(${bx} ${by})`}>
                  <path
                    d="M0 -1 C-3 -5 -8 -5 -11 -1 C-7 -0.5 -4.5 1.2 0 3.5 C4.5 1.2 7 -0.5 11 -1 C8 -5 3 -5 0 -1 Z"
                    fill="#0D0618"
                    stroke="#FDE68A"
                    strokeWidth="0.6"
                  />
                </g>
              ))}
              {[
                [0, 56],
                [112, 56],
              ].map(([mx, my], idx) => (
                <g key={`moon-${idx}`} transform={`translate(${mx} ${my})`}>
                  <path d="M-1 -7 A7 7 0 1 0 6 4 A5.4 5.4 0 1 1 -1 -7 Z" fill="#FFE28A" stroke="#12081F" strokeWidth="0.8" />
                </g>
              ))}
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
            <linearGradient id={`${id}-sum-water`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={c1} />
              <stop offset="50%" stopColor={paleC1} />
              <stop offset="100%" stopColor={c1} />
            </linearGradient>
            {/* Seamless 56x56 sunlit pool-caustic ripple network */}
            <pattern id={`${id}-sum-caustic`} width="56" height="56" patternUnits="userSpaceOnUse">
              <path
                d="M0 14 Q14 4 28 14 T56 14 M0 42 Q14 32 28 42 T56 42"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                opacity="0.28"
              />
              <path
                d="M14 0 Q24 14 14 28 T14 56 M42 0 Q52 14 42 28 T42 56"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.2"
                opacity="0.2"
              />
            </pattern>
            {/* Seamless 112x112 Riviera Beach Parasols, Citrus Wheels & Hibiscus Blooms */}
            <pattern id={`${id}-sum-pat`} width="112" height="112" patternUnits="userSpaceOnUse">
              {/* Top-Down Striped Riviera Beach Parasol (half-drop pair) */}
              {[
                [28, 28],
                [84, 84],
              ].map(([cx, cy], idx) => (
                <g key={`umb-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Soft turquoise cast shadow on the pool water */}
                  <circle cx="3" cy="3.5" r="15.5" fill={deepC1} opacity="0.28" />
                  {/* 8 alternating coral & ivory parasol wedges */}
                  {Array.from({ length: 8 }, (_, w) => {
                    const a0 = (w * Math.PI) / 4;
                    const a1 = ((w + 1) * Math.PI) / 4;
                    const x0 = Math.cos(a0) * 15.5;
                    const y0 = Math.sin(a0) * 15.5;
                    const x1 = Math.cos(a1) * 15.5;
                    const y1 = Math.sin(a1) * 15.5;
                    return (
                      <path
                        key={w}
                        d={`M0 0 L${x0.toFixed(1)} ${y0.toFixed(1)} A15.5 15.5 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`}
                        fill={w % 2 === 0 ? c2 : '#FFFDF8'}
                        stroke={INK}
                        strokeWidth="0.95"
                        strokeLinejoin="round"
                      />
                    );
                  })}
                  <circle r="2.8" fill="#FAD046" stroke={INK} strokeWidth="0.9" />
                </g>
              ))}

              {/* Sunlit Citrus Wheel & Tropical Hibiscus Bloom (half-drop pair) */}
              {[
                [84, 28],
                [28, 84],
              ].map(([cx, cy], idx) => (
                <g key={`cit-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Twin tropical palm leaves tucked behind */}
                  <path d="M-4 -4 C-16 -14 -18 -2 -6 4 Z" fill="#18A06E" stroke={INK} strokeWidth="0.9" />
                  <path d="M6 2 C17 12 18 -1 6 -6 Z" fill="#18A06E" stroke={INK} strokeWidth="0.9" />
                  {/* Segmented golden lemon/citrus slice */}
                  <g transform="translate(-5 4)">
                    <circle r="10.5" fill="#FAD046" stroke={INK} strokeWidth="1.05" />
                    <circle r="8.2" fill="#FFFDF6" />
                    {Array.from({ length: 6 }, (_, s) => {
                      const a = s * 60;
                      return (
                        <path
                          key={s}
                          d="M0 0 L-2.6 -7.2 A7.4 7.4 0 0 1 2.6 -7.2 Z"
                          fill="#F5B427"
                          transform={`rotate(${a})`}
                        />
                      );
                    })}
                    <circle r="1.6" fill="#FFFDF6" />
                  </g>
                  {/* 5-petal coral hibiscus blossom */}
                  <g transform="translate(7 -5)">
                    {Array.from({ length: 5 }, (_, p) => (
                      <ellipse
                        key={p}
                        cx="0"
                        cy="-5.2"
                        rx="3.8"
                        ry="5.2"
                        fill={c2}
                        stroke={INK}
                        strokeWidth="0.85"
                        transform={`rotate(${p * 72})`}
                      />
                    ))}
                    <circle r="2.6" fill="#FFE066" stroke={INK} strokeWidth="0.7" />
                  </g>
                </g>
              ))}

              {/* Shimmering sun-glint 4-point water sparkles */}
              {[
                [56, 56],
                [0, 0],
                [112, 0],
                [0, 112],
                [112, 112],
                [56, 0],
                [56, 112],
                [0, 56],
                [112, 56],
              ].map(([sx, sy], idx) => (
                <path
                  key={`gl-${idx}`}
                  d={`M${sx} ${sy - 5} L${sx + 1.4} ${sy - 1.4} L${sx + 5} ${sy} L${sx + 1.4} ${sy + 1.4} L${sx} ${sy + 5} L${sx - 1.4} ${sy + 1.4} L${sx - 5} ${sy} L${sx - 1.4} ${sy - 1.4} Z`}
                  fill="#FFFDF8"
                  opacity={idx < 5 ? 0.9 : 0.65}
                />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-sum-water)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-sum-caustic)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-sum-pat)`} />
        </svg>
      );

    case 'pascha':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Seamless 96x96 Greek Pascha Cycladic Tile Mosaic: Blue Domes, Kokkina Avga & Olive Sprigs */}
            <pattern id={`${id}-pas-pat`} width="96" height="96" patternUnits="userSpaceOnUse">
              <rect width="96" height="96" fill="#F8FBFF" />
              {/* Aegean cobalt tile frame & Greek meander border lines wrapping on all 4 edges */}
              <rect x="0" y="0" width="96" height="96" fill="none" stroke={c1} strokeWidth="3" opacity="0.22" />
              <path
                d="M48 0 V96 M0 48 H96"
                stroke={c1}
                strokeWidth="1.15"
                strokeDasharray="4 3"
                opacity="0.4"
              />
              {/* Subtle Cycladic ceramic corner scrolls */}
              {[
                [0, 0],
                [96, 0],
                [0, 96],
                [96, 96],
                [48, 48],
              ].map(([cx, cy], idx) => (
                <g key={`star-${idx}`} transform={`translate(${cx} ${cy})`}>
                  <path
                    d="M0 -8 L2.2 -2.2 L8 0 L2.2 2.2 L0 8 L-2.2 2.2 L-8 0 L-2.2 -2.2 Z"
                    fill="#F5C742"
                    stroke={INK}
                    strokeWidth="0.75"
                  />
                  <circle r="2" fill={c1} />
                </g>
              ))}

              {/* Santorini Blue-Dome Arch Medallion (half-drop pair) */}
              {[
                [24, 25],
                [72, 73],
              ].map(([cx, cy], idx) => (
                <g key={`dome-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Arched Cycladic niche */}
                  <path
                    d="M-15 15 V-3 A15 15 0 0 1 15 -3 V15 Z"
                    fill={softC1}
                    stroke={c1}
                    strokeWidth="1.4"
                  />
                  {/* Radiating golden Anastasi rays behind dome */}
                  <g stroke="#EAB308" strokeWidth="1" strokeLinecap="round" opacity="0.85">
                    <line x1="0" y1="-12" x2="0" y2="-15" />
                    <line x1="-8" y1="-9" x2="-10.5" y2="-11.5" />
                    <line x1="8" y1="-9" x2="10.5" y2="-11.5" />
                  </g>
                  {/* Whitewashed chapel base + iconic cobalt blue dome */}
                  <rect x="-10.5" y="1" width="21" height="14" fill="#FFFFFF" stroke={INK} strokeWidth="1.05" />
                  <path d="M-10.5 1 A10.5 10.5 0 0 1 10.5 1 Z" fill={c1} stroke={INK} strokeWidth="1.05" />
                  <path d="M-5.5 -4 A7 7 0 0 1 1 -7.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
                  {/* Golden cross finial */}
                  <path d="M0 -13.5 V-9 M-2.4 -11.6 H2.4" stroke="#EAB308" strokeWidth="1.6" strokeLinecap="round" />
                  {/* Arched chapel doorway */}
                  <path d="M-3.5 15 V8.5 A3.5 3.5 0 0 1 3.5 8.5 V15 Z" fill={c1} />
                </g>
              ))}

              {/* Crimson Kokkino Avgo (Greek Easter Egg) & Olive Branch (half-drop pair) */}
              {[
                [72, 24],
                [24, 72],
              ].map(([cx, cy], idx) => (
                <g key={`egg-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Twin Aegean olive leaves cradling the egg */}
                  <path d="M-2 10 C-12 10 -16 2 -11 -4 C-7 0 -5 5 -2 10 Z" fill="#2E8B57" stroke={INK} strokeWidth="0.9" />
                  <path d="M2 10 C12 10 16 2 11 -4 C7 0 5 5 2 10 Z" fill="#2E8B57" stroke={INK} strokeWidth="0.9" />
                  {/* Glossy crimson Pascha egg */}
                  <path
                    d="M0 -13 C6.5 -13 10 -3 9.2 4.5 C8.5 10.5 4.6 13.5 0 13.5 C-4.6 13.5 -8.5 10.5 -9.2 4.5 C-10 -3 -6.5 -13 0 -13 Z"
                    fill={c2}
                    stroke={INK}
                    strokeWidth="1.2"
                  />
                  {/* Delicate gilt folk cross & shine */}
                  <path d="M0 -5 V5.5 M-4 0 H4" stroke="#FFE066" strokeWidth="1.5" strokeLinecap="round" />
                  <circle cx="0" cy="0" r="1.4" fill="#FFFDF8" />
                  <path d="M-4.6 -7.5 C-6 -4 -6.4 -0.5 -5.5 2.5" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
                </g>
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-pas-pat)`} />
        </svg>
      );

    case 'apokries':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Seamless 104x104 Patras Masquerade Harlequin Brocade & Clean Monday Kites */}
            <pattern id={`${id}-apo-pat`} width="104" height="104" patternUnits="userSpaceOnUse">
              <rect width="104" height="104" fill={c1} />
              {/* Classic Harlequin alternating diamond facets wrapping seamlessly */}
              <polygon points="52,0 104,52 52,104 0,52" fill={deepC1} opacity="0.62" />
              <polygon points="26,0 52,26 26,52 0,26" fill="#FFFFFF" opacity="0.08" />
              <polygon points="78,52 104,78 78,104 52,78" fill="#FFFFFF" opacity="0.08" />
              {/* Gilt diamond brocade stitch lines */}
              <path
                d="M0 52 L52 0 L104 52 L52 104 Z M0 0 L104 104 M104 0 L0 104"
                fill="none"
                stroke={c2}
                strokeWidth="1.15"
                opacity="0.58"
              />
              {/* Ornate Patras Masquerade Mask (half-drop pair) */}
              {[
                [26, 26],
                [78, 78],
              ].map(([cx, cy], idx) => (
                <g key={`mask-${idx}`} transform={`translate(${cx} ${cy}) rotate(-6)`}>
                  {/* Festive carnival plumes behind crown */}
                  <path d="M-4 -6 C-11 -16 -2 -18 0 -8" fill="#FF4D94" stroke={INK} strokeWidth="0.85" />
                  <path d="M0 -7 C2 -18 11 -16 5 -6" fill="#38BDF8" stroke={INK} strokeWidth="0.85" />
                  {/* Sculpted Venetian/Patras winged domino mask */}
                  <path
                    d="M-16 -3 C-12 -9 -4 -8 0 -4 C4 -8 12 -9 16 -3 C15 5 9 8 3 4.5 Q0 2.5 -3 4.5 C-9 8 -15 5 -16 -3 Z"
                    fill={c2}
                    stroke={INK}
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  {/* Cream trim & cat-eye cutouts */}
                  <ellipse cx="-6.5" cy="-1.2" rx="4.2" ry="2.4" fill={deepC1} stroke="#FFFDF9" strokeWidth="1" transform="rotate(-8 -6.5 -1.2)" />
                  <ellipse cx="6.5" cy="-1.2" rx="4.2" ry="2.4" fill={deepC1} stroke="#FFFDF9" strokeWidth="1" transform="rotate(8 6.5 -1.2)" />
                  {/* Forehead jewel */}
                  <polygon points="0,-7.5 2,-4.5 0,-1.5 -2,-4.5" fill="#FF4D94" stroke={INK} strokeWidth="0.7" />
                </g>
              ))}

              {/* Clean Monday Hexagonal Kite — Chartaetos (half-drop pair) */}
              {[
                [78, 26],
                [26, 78],
              ].map(([cx, cy], idx) => (
                <g key={`kite-${idx}`} transform={`translate(${cx} ${cy}) rotate(10)`}>
                  {/* Fluttering bow-tail */}
                  <path d="M0 11 Q6 17 -2 22" fill="none" stroke="#FFFDF9" strokeWidth="1.4" strokeLinecap="round" />
                  <circle cx="3" cy="15.5" r="1.8" fill="#FF6BB5" stroke={INK} strokeWidth="0.6" />
                  <circle cx="0" cy="19.5" r="1.6" fill={c2} stroke={INK} strokeWidth="0.6" />
                  {/* 6-sided geometric Chartaetos kite */}
                  <polygon points="0,-13 11.5,-6.5 11.5,6.5 0,13 -11.5,6.5 -11.5,-6.5" fill="#38BDF8" stroke={INK} strokeWidth="1.15" />
                  <polygon points="0,-13 11.5,-6.5 0,0" fill={c2} />
                  <polygon points="0,13 -11.5,6.5 0,0" fill={c2} />
                  <polygon points="0,-13 -11.5,-6.5 0,0" fill="#FF4D94" />
                  <polygon points="0,13 11.5,6.5 0,0" fill="#FF4D94" />
                  <path d="M0 -13 V13 M-11.5 -6.5 L11.5 6.5 M11.5 -6.5 L-11.5 6.5" stroke={INK} strokeWidth="0.9" />
                  <circle r="2.2" fill="#FFFDF9" stroke={INK} strokeWidth="0.8" />
                </g>
              ))}

              {/* Gilt diamond intersection studs & confetti */}
              {[
                [52, 52],
                [0, 52],
                [104, 52],
                [52, 0],
                [52, 104],
                [0, 0],
                [104, 0],
                [0, 104],
                [104, 104],
              ].map(([dx, dy], idx) => (
                <polygon
                  key={`gem-${idx}`}
                  points={`${dx},${dy - 4} ${dx + 4},${dy} ${dx},${dy + 4} ${dx - 4},${dy}`}
                  fill={idx % 2 === 0 ? c2 : '#FFFDF9'}
                  stroke={INK}
                  strokeWidth="0.75"
                />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-apo-pat)`} />
        </svg>
      );

    case 'muertos':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Seamless 104x104 Día de los Muertos Papel Picado Lattice, Sugar Skulls & Cempasúchil Marigolds */}
            <pattern id={`${id}-mue-pat`} width="104" height="104" patternUnits="userSpaceOnUse">
              <rect width="104" height="104" fill="#1B0D2E" />
              {/* Seamless Papel Picado scalloped diamond lace connecting all 4 edges */}
              <path
                d="M52 0 L104 52 L52 104 L0 52 Z"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                opacity="0.58"
              />
              <path
                d="M52 8 L96 52 L52 96 L8 52 Z"
                fill="none"
                stroke={c2}
                strokeWidth="1.1"
                opacity="0.48"
              />

              {/* Folk-Art Sugar Skull (Calavera) Medallion (half-drop pair) */}
              {[
                [26, 26],
                [78, 78],
              ].map(([cx, cy], idx) => (
                <g key={`skl-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Soft marigold halo */}
                  <circle r="15" fill={c2} opacity="0.2" />
                  {/* Sculpted ivory Calavera */}
                  <path
                    d="M-11 -2 C-11 -11 -6 -14 0 -14 C6 -14 11 -11 11 -2 C11 3 8.5 5 7 6.5 V11.5 C7 13 5 14 0 14 C-5 14 -7 13 -7 11.5 V6.5 C-8.5 5 -11 3 -11 -2 Z"
                    fill="#FFF9EE"
                    stroke={INK}
                    strokeWidth="1.2"
                  />
                  {/* Forehead turquoise & gold flower */}
                  <polygon points="0,-11.2 2.4,-8.6 0,-6 -2.4,-8.6" fill="#14B8C4" />
                  <circle cx="-4.5" cy="-8.6" r="1.2" fill={c1} />
                  <circle cx="4.5" cy="-8.6" r="1.2" fill={c1} />
                  {/* Scalloped magenta marigold eyes */}
                  <circle cx="-4.6" cy="-1.5" r="3.4" fill={c2} />
                  <circle cx="-4.6" cy="-1.5" r="1.7" fill="#1B0D2E" />
                  <circle cx="4.6" cy="-1.5" r="3.4" fill={c2} />
                  <circle cx="4.6" cy="-1.5" r="1.7" fill="#1B0D2E" />
                  {/* Inverted heart nose & cheerful stitched smile */}
                  <polygon points="0,2 -1.6,4.5 1.6,4.5" fill="#1B0D2E" />
                  <path d="M-4.5 8.5 H4.5 M-2.5 7 V10 M0 7 V10 M2.5 7 V10" stroke="#1B0D2E" strokeWidth="1" strokeLinecap="round" />
                  {/* Rosy folk cheek dots */}
                  <circle cx="-8" cy="3" r="1.3" fill={c1} />
                  <circle cx="8" cy="3" r="1.3" fill={c1} />
                </g>
              ))}

              {/* Lush Layered Cempasúchil Marigold Rosette (half-drop pair) */}
              {[
                [78, 26],
                [26, 78],
              ].map(([cx, cy], idx) => (
                <g key={`mar-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Teal altar leaves */}
                  <ellipse cx="-11" cy="7" rx="5.5" ry="2.8" fill="#14B8C4" stroke={INK} strokeWidth="0.8" transform="rotate(-32 -11 7)" />
                  <ellipse cx="11" cy="-7" rx="5.5" ry="2.8" fill="#14B8C4" stroke={INK} strokeWidth="0.8" transform="rotate(-32 11 -7)" />
                  {/* Outer ruffled marigold petals */}
                  {Array.from({ length: 10 }, (_, p) => (
                    <ellipse
                      key={p}
                      cx="0"
                      cy="-8.5"
                      rx="3.4"
                      ry="5"
                      fill={c1}
                      stroke={INK}
                      strokeWidth="0.8"
                      transform={`rotate(${p * 36})`}
                    />
                  ))}
                  {/* Inner bright golden petals */}
                  {Array.from({ length: 8 }, (_, p) => (
                    <ellipse
                      key={p}
                      cx="0"
                      cy="-4.5"
                      rx="2.3"
                      ry="3.4"
                      fill="#FFD166"
                      transform={`rotate(${p * 45 + 22})`}
                    />
                  ))}
                  <circle r="3" fill={c2} stroke="#FFF8EB" strokeWidth="0.9" />
                </g>
              ))}

              {/* Glowing altar candle flame gems at wrap vertices */}
              {[
                [52, 52],
                [52, 0],
                [52, 104],
                [0, 52],
                [104, 52],
              ].map(([fx, fy], idx) => (
                <g key={`fl-${idx}`} transform={`translate(${fx} ${fy})`}>
                  <circle r="5" fill="#FACC15" opacity="0.24" />
                  <path d="M0 -5 C3 -1 3 3 0 5 C-3 3 -3 -1 0 -5 Z" fill="#FACC15" stroke={INK} strokeWidth="0.7" />
                </g>
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-mue-pat)`} />
        </svg>
      );

    case 'vivamexico':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Seamless 96x96 Authentic Puebla Talavera Majolica Ceramic & Fiesta Star Rosette */}
            <pattern id={`${id}-vm-pat`} width="96" height="96" patternUnits="userSpaceOnUse">
              <rect width="96" height="96" fill="#FFFBF2" />
              {/* Interlocking hand-painted Talavera ogee quatrefoil lattice */}
              <path
                d="M0 48 C18 38, 38 18, 48 0 C58 18, 78 38, 96 48 C78 58, 58 78, 48 96 C38 78, 18 58, 0 48 Z"
                fill={softC1}
                stroke={c1}
                strokeWidth="2.2"
              />
              <path
                d="M0 48 C18 38, 38 18, 48 0 C58 18, 78 38, 96 48 C78 58, 58 78, 48 96 C38 78, 18 58, 0 48 Z"
                fill="none"
                stroke={INK}
                strokeWidth="0.7"
              />
              {/* Center 8-Petal Talavera Sun-Flower & Star Piñata Rosette */}
              <g transform="translate(48 48)">
                {Array.from({ length: 8 }, (_, p) => (
                  <path
                    key={p}
                    d="M0 -4 C4 -10 5 -18 0 -22 C-5 -18 -4 -10 0 -4 Z"
                    fill={p % 2 === 0 ? c2 : c1}
                    stroke={INK}
                    strokeWidth="0.9"
                    transform={`rotate(${p * 45})`}
                  />
                ))}
                {/* Hand-painted cobalt & gold ceramic dots between petals */}
                {Array.from({ length: 8 }, (_, p) => {
                  const rad = ((p * 45 + 22.5) * Math.PI) / 180;
                  return (
                    <circle
                      key={`d-${p}`}
                      cx={(Math.cos(rad) * 18.5).toFixed(1)}
                      cy={(Math.sin(rad) * 18.5).toFixed(1)}
                      r="2.1"
                      fill={p % 2 === 0 ? '#1D4ED8' : '#EAB308'}
                    />
                  );
                })}
                <circle r="8.5" fill="#F5C43D" stroke={INK} strokeWidth="1" />
                <circle r="4.2" fill={c2} stroke="#FFFDF8" strokeWidth="1" />
              </g>

              {/* Four Seamless Corner Quarter-Blossoms (unite across every tile seam!) */}
              {[
                [0, 0],
                [96, 0],
                [0, 96],
                [96, 96],
              ].map(([cx, cy], idx) => (
                <g key={`c-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {Array.from({ length: 8 }, (_, p) => (
                    <path
                      key={p}
                      d="M0 -3 C3.5 -8 4 -14 0 -17 C-4 -14 -3.5 -8 0 -3 Z"
                      fill={p % 2 === 0 ? '#1D4ED8' : '#EAB308'}
                      stroke={INK}
                      strokeWidth="0.8"
                      transform={`rotate(${p * 45})`}
                    />
                  ))}
                  <circle r="6.5" fill={c1} stroke={INK} strokeWidth="0.9" />
                  <circle r="3" fill="#FFFDF8" />
                </g>
              ))}

              {/* Tricolor fiesta pennant diamonds at mid-edges */}
              {[
                [48, 0],
                [48, 96],
                [0, 48],
                [96, 48],
              ].map(([mx, my], idx) => (
                <polygon
                  key={`m-${idx}`}
                  points={`${mx},${my - 5} ${mx + 5},${my} ${mx},${my + 5} ${mx - 5},${my}`}
                  fill={idx < 2 ? c2 : c1}
                  stroke={INK}
                  strokeWidth="0.85"
                />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-vm-pat)`} />
        </svg>
      );

    case 'americana':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            {/* Seamless 112x112 50s Retro Diner Kitsch, Chrome Star Shields & Atomic Firework Starbursts */}
            <pattern id={`${id}-usa-pat`} width="112" height="112" patternUnits="userSpaceOnUse">
              <rect width="112" height="112" fill="#FFFDF7" />
              {/* Diagonal vintage Americana awning stripes wrapping seamlessly at 45° */}
              <path
                d="M-28 28 L28 -28 M-28 84 L84 -28 M-28 140 L140 -28 M28 140 L140 28 M84 140 L140 84"
                stroke={c1}
                strokeWidth="12"
                opacity="0.16"
              />
              <path
                d="M-28 56 L56 -28 M-28 112 L112 -28 M0 140 L140 0 M56 140 L140 56"
                stroke={c2}
                strokeWidth="2.5"
                opacity="0.18"
              />

              {/* Star-Spangled Chrome Diner Crest / Shield (half-drop pair) */}
              {[
                [28, 28],
                [84, 84],
              ].map(([cx, cy], idx) => (
                <g key={`sh-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Retro silver-chrome speed wings */}
                  <path d="M-19 -4 H-10 L-12 3 H-17 Z M19 -4 H10 L12 3 H17 Z" fill="#CBD5E1" stroke={INK} strokeWidth="0.95" />
                  <path d="M-17 0 H-11 M17 0 H11" stroke="#FFFFFF" strokeWidth="1" />
                  {/* Shield body */}
                  <path
                    d="M-12 -13 H12 V1 C12 9 6 13 0 15.5 C-6 13 -12 9 -12 1 Z"
                    fill="#FFFDF7"
                    stroke={INK}
                    strokeWidth="1.25"
                  />
                  {/* Red lower stripes */}
                  <path d="M-8 -1 V10.5 M0 -1 V14.5 M8 -1 V10.5" stroke={c1} strokeWidth="3.2" />
                  {/* Cobalt star canton across top of shield */}
                  <path d="M-12 -13 H12 V-1 H-12 Z" fill={c2} stroke={INK} strokeWidth="1.1" />
                  <circle cx="-6" cy="-7" r="1.6" fill="#FFFFFF" />
                  <circle cx="0" cy="-7" r="1.9" fill="#FACC15" />
                  <circle cx="6" cy="-7" r="1.6" fill="#FFFFFF" />
                </g>
              ))}

              {/* Mid-Century Atomic Jukebox Starburst & Firework Pinwheel (half-drop pair) */}
              {[
                [84, 28],
                [28, 84],
              ].map(([cx, cy], idx) => (
                <g key={`sb-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Atomic starburst rays */}
                  <g stroke={c2} strokeWidth="1.3" strokeLinecap="round">
                    <line x1="-16" y1="0" x2="16" y2="0" />
                    <line x1="0" y1="-16" x2="0" y2="16" />
                    <line x1="-11" y1="-11" x2="11" y2="11" />
                    <line x1="-11" y1="11" x2="11" y2="-11" />
                  </g>
                  <circle cx="-16" cy="0" r="2" fill={c1} />
                  <circle cx="16" cy="0" r="2" fill={c1} />
                  <circle cx="0" cy="-16" r="2" fill="#FACC15" />
                  <circle cx="0" cy="16" r="2" fill="#FACC15" />
                  {/* Bold kitsch 8-point gold firework star */}
                  <polygon
                    points="0,-12 3,-4 12,-4 5,1.5 7.8,10.5 0,5.2 -7.8,10.5 -5,1.5 -12,-4 -3,-4"
                    fill="#FACC15"
                    stroke={INK}
                    strokeWidth="1.15"
                    strokeLinejoin="round"
                  />
                  <circle r="3.6" fill={c1} stroke="#FFFDF7" strokeWidth="1" />
                </g>
              ))}

              {/* Seamless 5-Point Stars & Retro Diner Confetti at Wrap Vertices */}
              {[
                [56, 56],
                [0, 56],
                [112, 56],
                [56, 0],
                [56, 112],
                [0, 0],
                [112, 0],
                [0, 112],
                [112, 112],
              ].map(([sx, sy], idx) => (
                <polygon
                  key={`st-${idx}`}
                  points={`${sx},${sy - 5.5} ${sx + 1.6},${sy - 1.6} ${sx + 5.5},${sy - 1.6} ${sx + 2.3},${sy + 0.9} ${sx + 3.5},${sy + 4.8} ${sx},${sy + 2.4} ${sx - 3.5},${sy + 4.8} ${sx - 2.3},${sy + 0.9} ${sx - 5.5},${sy - 1.6} ${sx - 1.6},${sy - 1.6}`}
                  fill={idx % 2 === 0 ? c2 : c1}
                  stroke={INK}
                  strokeWidth="0.65"
                />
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
            <linearGradient id={`${id}-ny-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#080B1A" />
              <stop offset="50%" stopColor={deepC2} />
              <stop offset="100%" stopColor="#0B1024" />
            </linearGradient>
            {/* Seamless 96x96 1920s Art Deco Gatsby Champagne Fan & Crystal Starburst Wallpaper */}
            <pattern id={`${id}-ny-pat`} width="96" height="96" patternUnits="userSpaceOnUse">
              {/* Brick-staggered interlocking Art Deco Sunburst Fans wrapping seamlessly on X & Y */}
              {[
                [48, 48],
                [0, 0],
                [96, 0],
                [0, 96],
                [96, 96],
              ].map(([fx, fy], idx) => (
                <g key={`fan-${idx}`} transform={`translate(${fx} ${fy})`}>
                  {/* Outer gilded fan shell */}
                  <path
                    d="M-44 0 A44 44 0 0 1 44 0 Z"
                    fill={deepC2}
                    stroke={c1}
                    strokeWidth="1.5"
                  />
                  <path
                    d="M-36 0 A36 36 0 0 1 36 0"
                    fill="none"
                    stroke={c1}
                    strokeWidth="0.85"
                    opacity="0.65"
                  />
                  {/* Radiating Art Deco pleats */}
                  {[-72, -54, -36, -18, 0, 18, 36, 54, 72].map((deg) => {
                    const rad = ((deg - 90) * Math.PI) / 180;
                    return (
                      <line
                        key={deg}
                        x1="0"
                        y1="0"
                        x2={(Math.cos(rad) * 43).toFixed(1)}
                        y2={(Math.sin(rad) * 43).toFixed(1)}
                        stroke={c1}
                        strokeWidth={deg === 0 ? '1.3' : '0.85'}
                        opacity={deg % 36 === 0 ? 0.78 : 0.42}
                      />
                    );
                  })}
                  {/* Faceted midnight crystal-ball starburst at fan heart */}
                  <circle cy="-12" r="8.5" fill={c1} opacity="0.22" />
                  <polygon
                    points="0,-20 2.5,-14.5 8,-12 2.5,-9.5 0,-4 -2.5,-9.5 -8,-12 -2.5,-14.5"
                    fill="#FFF6D6"
                    stroke={c1}
                    strokeWidth="0.9"
                  />
                  <circle cy="-12" r="2.2" fill={c1} />
                </g>
              ))}
              {/* Second staggered row of arches centered at (0,48), (96,48), (48,96), (48,0) */}
              {[
                [0, 48],
                [96, 48],
                [48, 96],
                [48, 0],
              ].map(([fx, fy], idx) => (
                <g key={`fan2-${idx}`} transform={`translate(${fx} ${fy})`}>
                  <path d="M-24 0 A24 24 0 0 1 24 0" fill="none" stroke={c1} strokeWidth="1.2" opacity="0.7" />
                  <circle cy="-24" r="2.6" fill="#FFFDF8" stroke={c1} strokeWidth="0.9" />
                  <circle cx="-11" cy="-16" r="1.4" fill={c1} opacity="0.85" />
                  <circle cx="11" cy="-16" r="1.4" fill={c1} opacity="0.85" />
                </g>
              ))}
              {/* Floating champagne bubbles & metallic diamond confetti */}
              {[
                [24, 24], [72, 24], [24, 72], [72, 72],
              ].map(([cx, cy], idx) => (
                <polygon
                  key={`cf-${idx}`}
                  points={`${cx},${cy - 4.5} ${cx + 3.5},${cy} ${cx},${cy + 4.5} ${cx - 3.5},${cy}`}
                  fill={idx % 2 === 0 ? c1 : '#FFFDF8'}
                  opacity="0.88"
                />
              ))}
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
            {/* Seamless 96x96 Sweetheart Eyelet Lace Trellis, Wax-Sealed Letters & Cupid Hearts */}
            <pattern id={`${id}-val-pat`} width="96" height="96" patternUnits="userSpaceOnUse">
              <rect width="96" height="96" fill={softC2} />
              {/* Seamless eyelet-lace diamond trellis */}
              <path
                d="M48 0 L96 48 L48 96 L0 48 Z"
                fill="none"
                stroke="#FFFDF9"
                strokeWidth="2.4"
              />
              <path
                d="M48 0 L96 48 L48 96 L0 48 Z"
                fill="none"
                stroke={c1}
                strokeWidth="0.9"
                strokeDasharray="2.5 3.5"
                opacity="0.65"
              />
              {/* Wax-Sealed Love Letter (half-drop pair) */}
              {[
                [24, 24],
                [72, 72],
              ].map(([cx, cy], idx) => (
                <g key={`env-${idx}`} transform={`translate(${cx} ${cy}) rotate(-8)`}>
                  <rect x="-13" y="-8.5" width="26" height="17" rx="2.4" fill="#FFFDF9" stroke={INK} strokeWidth="1.1" />
                  <path d="M-12.5 -8 L0 1.5 L12.5 -8" fill="none" stroke={c1} strokeWidth="1.2" />
                  <path d="M-12.5 8 L-4 0.5 M12.5 8 L4 0.5" fill="none" stroke={c2} strokeWidth="0.9" opacity="0.65" />
                  <path d="M0 -0.2 C-2 -3.2 -5.5 -1 -3.2 2 L0 4.8 L3.2 2 C5.5 -1 2 -3.2 0 -0.2 Z" fill={c1} stroke={INK} strokeWidth="0.7" />
                </g>
              ))}
              {/* Cupid's Arrow-Pierced Heart (half-drop pair) */}
              {[
                [72, 24],
                [24, 72],
              ].map(([cx, cy], idx) => (
                <g key={`hrt-${idx}`} transform={`translate(${cx} ${cy})`}>
                  <line x1="-13" y1="8" x2="13" y2="-8" stroke="#D4A017" strokeWidth="1.7" strokeLinecap="round" />
                  <polygon points="14.5,-9 9.5,-8.5 12,-4.5" fill="#D4A017" stroke={INK} strokeWidth="0.6" />
                  <path
                    d="M0 -4 C-5 -12 -15 -6 -10 3 L0 12 L10 3 C15 -6 5 -12 0 -4 Z"
                    fill={c1}
                    stroke={INK}
                    strokeWidth="1.15"
                  />
                  <path d="M-5.5 -3.5 C-7 -1 -6.5 1.5 -5 3" fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.6" />
                </g>
              ))}
              {/* Eyelet lace vertex hearts */}
              {[
                [48, 48],
                [48, 0],
                [48, 96],
                [0, 48],
                [96, 48],
              ].map(([hx, hy], idx) => (
                <circle key={`ld-${idx}`} cx={hx} cy={hy} r="3" fill="#FFFDF9" stroke={c1} strokeWidth="1.1" />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-val-pat)`} />
        </svg>
      );

    case 'lunar':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-lun-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={deepC1} />
              <stop offset="50%" stopColor={c1} />
              <stop offset="100%" stopColor={deepC1} />
            </linearGradient>
            {/* Seamless 48x48 Imperial Palace Lattice Fretwork */}
            <pattern id={`${id}-lun-lat`} width="48" height="48" patternUnits="userSpaceOnUse">
              <rect x="0" y="0" width="48" height="48" fill="none" stroke={c2} strokeWidth="0.9" opacity="0.22" />
              <path d="M12 0 V12 H0 M36 0 V12 H48 M12 48 V36 H0 M36 48 V36 H48" fill="none" stroke={c2} strokeWidth="0.9" opacity="0.28" />
            </pattern>
            {/* Seamless 96x96 Palace Silk Lanterns, Xiangyun Clouds & Lucky Coins */}
            <pattern id={`${id}-lun-pat`} width="96" height="96" patternUnits="userSpaceOnUse">
              {/* Ornate Palace Silk Lantern (half-drop pair) */}
              {[
                [24, 24],
                [72, 72],
              ].map(([cx, cy], idx) => (
                <g key={`lan-${idx}`} transform={`translate(${cx} ${cy})`}>
                  <circle r="15" fill={c2} opacity="0.2" />
                  <line x1="0" y1="-16" x2="0" y2="-11" stroke={c2} strokeWidth="1.5" />
                  <rect x="-5.5" y="-11" width="11" height="3.2" rx="0.8" fill={c2} stroke={INK} strokeWidth="0.85" />
                  <ellipse rx="11.5" ry="9.5" fill={c1} stroke={c2} strokeWidth="1.6" />
                  <ellipse rx="5.5" ry="9.5" fill="none" stroke={c2} strokeWidth="1" opacity="0.85" />
                  <line x1="0" y1="-9.5" x2="0" y2="9.5" stroke={c2} strokeWidth="0.9" opacity="0.7" />
                  <rect x="-4.5" y="8.2" width="9" height="3.2" rx="0.8" fill={c2} stroke={INK} strokeWidth="0.85" />
                  {/* Flowing gold tassel */}
                  <line x1="0" y1="11.4" x2="0" y2="18.5" stroke={c2} strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="-2" y1="13" x2="-3" y2="18" stroke={c2} strokeWidth="1.1" strokeLinecap="round" />
                  <line x1="2" y1="13" x2="3" y2="18" stroke={c2} strokeWidth="1.1" strokeLinecap="round" />
                </g>
              ))}

              {/* Auspicious Xiangyun Swirling Cloud & Lucky Coin Medallion (half-drop pair) */}
              {[
                [72, 24],
                [24, 72],
              ].map(([cx, cy], idx) => (
                <g key={`cld-${idx}`} transform={`translate(${cx} ${cy})`}>
                  {/* Lucky coin with square center hole */}
                  <circle cy="-3" r="8" fill={c2} stroke={INK} strokeWidth="1" />
                  <circle cy="-3" r="5.8" fill="none" stroke={deepC1} strokeWidth="0.75" />
                  <rect x="-2.4" y="-5.4" width="4.8" height="4.8" fill={c1} stroke={INK} strokeWidth="0.7" />
                  {/* Swirling gilt Xiangyun cloud below */}
                  <path
                    d="M-13 9 C-13 4 -7 3 -5 6 C-3 1 4 1 6 6 C9 3 14 5 13 9 C10 11 -10 11 -13 9 Z"
                    fill={c2}
                    stroke={INK}
                    strokeWidth="0.9"
                  />
                </g>
              ))}

              {/* Gilt diamond sparkles at seamless intersections */}
              {[
                [48, 48],
                [0, 48],
                [96, 48],
                [48, 0],
                [48, 96],
              ].map(([sx, sy], idx) => (
                <path
                  key={`sp-${idx}`}
                  d={`M${sx} ${sy - 4.5} L${sx + 1.4} ${sy - 1.4} L${sx + 4.5} ${sy} L${sx + 1.4} ${sy + 1.4} L${sx} ${sy + 4.5} L${sx - 1.4} ${sy + 1.4} L${sx - 4.5} ${sy} L${sx - 1.4} ${sy - 1.4} Z`}
                  fill={c2}
                  opacity="0.88"
                />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-lun-bg)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-lun-lat)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-lun-pat)`} />
        </svg>
      );

    case 'spring':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-spr-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={softC1} />
              <stop offset="52%" stopColor="#FFF9FB" />
              <stop offset="100%" stopColor={softC2} />
            </linearGradient>
            {/* Seamless 112x112 Cherry Blossom (Sakura) Flowing Boughs, Notched Blossoms & Butterfly */}
            <pattern id={`${id}-spr-pat`} width="112" height="112" patternUnits="userSpaceOnUse">
              {/* Subtle spring botanical lattice mist dots */}
              {[
                [14, 14], [56, 14], [98, 14], [35, 56], [77, 56], [14, 98], [56, 98], [98, 98],
              ].map(([dx, dy], idx) => (
                <circle key={`md-${idx}`} cx={dx} cy={dy} r="1.2" fill={c2} opacity="0.22" />
              ))}

              {/* Continuous seamless S-curving cherry blossom bough wrapping X=0 ↔ X=112 and Y=0 ↔ Y=112 */}
              <path
                d="M0 56 C22 26, 46 28, 62 54 C78 80, 94 82, 112 56"
                fill="none"
                stroke="#614034"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M42 36 C48 20, 56 10, 62 0 M62 112 C68 100, 74 88, 78 74"
                fill="none"
                stroke="#614034"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Fresh spring leaves sprouting along the bough */}
              {[
                { x: 18, y: 40, rot: -42 },
                { x: 48, y: 26, rot: 22 },
                { x: 70, y: 68, rot: -18 },
                { x: 96, y: 74, rot: 36 },
                { x: 64, y: 98, rot: -30 },
              ].map((lf, idx) => (
                <path
                  key={`lf-${idx}`}
                  d="M0 0 C5 -7 12 -6 14 0 C12 6 5 7 0 0 Z"
                  fill={c2}
                  stroke={INK}
                  strokeWidth="0.8"
                  transform={`translate(${lf.x} ${lf.y}) rotate(${lf.rot})`}
                />
              ))}

              {/* Lush 5-Petal Notched Sakura Cherry Blossoms clustered along the wrapping boughs */}
              {[
                { x: 26, y: 36, s: 1.08 },
                { x: 60, y: 52, s: 0.96 },
                { x: 88, y: 76, s: 1.06 },
                { x: 56, y: 12, s: 0.85 },
                { x: 14, y: 88, s: 0.92 },
              ].map((fl, idx) => (
                <g key={`sak-${idx}`} transform={`translate(${fl.x} ${fl.y}) scale(${fl.s})`}>
                  {Array.from({ length: 5 }, (_, p) => (
                    <path
                      key={p}
                      d="M0 -1.5 C-3.6 -4 -5.4 -9.5 -2.2 -11.8 L0 -9.6 L2.2 -11.8 C5.4 -9.5 3.6 -4 0 -1.5 Z"
                      fill={idx % 2 === 0 ? '#FFFDF9' : paleC1}
                      stroke={c1}
                      strokeWidth="0.95"
                      strokeLinejoin="round"
                      transform={`rotate(${p * 72})`}
                    />
                  ))}
                  {/* Blush sakura throat & golden stamen burst */}
                  <circle r="3.4" fill={c1} opacity="0.52" />
                  {[0, 72, 144, 216, 288].map((a) => {
                    const rad = (a * Math.PI) / 180;
                    return (
                      <circle
                        key={a}
                        cx={(Math.cos(rad) * 3.1).toFixed(1)}
                        cy={(Math.sin(rad) * 3.1).toFixed(1)}
                        r="0.95"
                        fill="#EAB308"
                      />
                    );
                  })}
                  <circle r="1.4" fill="#FACC15" />
                </g>
              ))}

              {/* Graceful Spring Swallowtail Butterfly */}
              <g transform="translate(88 26) rotate(14)">
                <path d="M-1 -1 C-8 -10 -15 -4 -10 2 C-6 5 -2 3 -1 0 Z" fill={c1} stroke={INK} strokeWidth="0.9" />
                <path d="M1 -1 C8 -10 15 -4 10 2 C6 5 2 3 1 0 Z" fill={c1} stroke={INK} strokeWidth="0.9" />
                <path d="M-1 1 C-7 3 -9 10 -4 10 C-1 9 0 5 -1 1 Z" fill={paleC1} stroke={INK} strokeWidth="0.85" />
                <path d="M1 1 C7 3 9 10 4 10 C1 9 0 5 1 1 Z" fill={paleC1} stroke={INK} strokeWidth="0.85" />
                <circle cx="-6" cy="-2" r="1.5" fill="#FFFDF9" />
                <circle cx="6" cy="-2" r="1.5" fill="#FFFDF9" />
                <ellipse cy="1" rx="1.2" ry="5.5" fill={INK} />
              </g>

              {/* Drifting notched cherry petals */}
              {[
                { x: 10, y: 18, rot: 28 },
                { x: 40, y: 78, rot: -32 },
                { x: 102, y: 46, rot: 48 },
                { x: 78, y: 100, rot: -18 },
              ].map((pt, idx) => (
                <path
                  key={`pt-${idx}`}
                  d="M0 0 C-2.2 -2 -3 -5 -1.1 -6.4 L0 -5.2 L1.1 -6.4 C3 -5 2.2 -2 0 0 Z"
                  fill={c1}
                  opacity="0.72"
                  transform={`translate(${pt.x} ${pt.y}) rotate(${pt.rot})`}
                />
              ))}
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
      const cat1Spot1 = c2;
      const cat1Spot2 = c5 ?? '#FFFDF9';
      const cat2Coat = c3 ?? '#4A4554';
      const cat2Spot1 = c4 ?? '#FFFDF9';
      const cat2Spot2 = c6 ?? '#E58F54';
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <clipPath id={`${id}-c1-body`}>
              <ellipse cx="0" cy="14" rx="18" ry="11.5" />
            </clipPath>
            <clipPath id={`${id}-c1-head`}>
              <ellipse cx="0" cy="-2" rx="17" ry="13.8" />
            </clipPath>
            <clipPath id={`${id}-c2-body`}>
              <ellipse cx="4" cy="6" rx="18.5" ry="11.5" />
            </clipPath>
            <clipPath id={`${id}-c2-head`}>
              <ellipse cx="0" cy="-1" rx="13.5" ry="11" />
            </clipPath>
            {/* Seamless 184x108 cozy Cat Café wallpaper with two customizable 3-colour kitties */}
            <pattern id={`${id}-cat-pat`} width="184" height="108" patternUnits="userSpaceOnUse">
              <rect width="184" height="108" fill="#FFF7EE" />
              {/* Soft vertical café wallpaper stripes wrapping seamlessly on X & Y */}
              {[0, 23, 46, 69, 92, 115, 138, 161].map((x, idx) => (
                <rect key={x} x={x} y="0" width="11.5" height="108" fill={idx % 2 === 0 ? '#FBECE0' : '#FFFBF5'} opacity="0.72" />
              ))}

              {/* Floating pastel hearts, yarn ball & dainty paw prints */}
              <path d="M90 22 C87.4 18.4 83.2 20.8 85.6 24.8 L90 29.2 L94.4 24.8 C96.8 20.8 92.6 18.4 90 22 Z" fill="#FF7EA8" stroke={INK} strokeWidth="0.75" opacity="0.92" />
              <path d="M18 86 C16.2 83.6 13.4 85.2 15 87.8 L18 90.8 L21 87.8 C22.6 85.2 19.8 83.6 18 86 Z" fill="#FFA6C9" opacity="0.8" />
              <g transform="translate(15 18) rotate(-14)" opacity="0.4">
                <ellipse cy="1.3" rx="3" ry="2.1" fill="#C47864" />
                <circle cx="-2.6" cy="-1.7" r="1.2" fill="#C47864" />
                <circle cx="0" cy="-2.6" r="1.2" fill="#C47864" />
                <circle cx="2.6" cy="-1.7" r="1.2" fill="#C47864" />
              </g>
              <g transform="translate(166 20) rotate(16)" opacity="0.4">
                <ellipse cy="1.3" rx="3" ry="2.1" fill="#C47864" />
                <circle cx="-2.6" cy="-1.7" r="1.2" fill="#C47864" />
                <circle cx="0" cy="-2.6" r="1.2" fill="#C47864" />
                <circle cx="2.6" cy="-1.7" r="1.2" fill="#C47864" />
              </g>
              <g transform="translate(92 92) rotate(10)" opacity="0.35">
                <ellipse cy="1.3" rx="2.8" ry="2" fill="#C47864" />
                <circle cx="-2.4" cy="-1.6" r="1.1" fill="#C47864" />
                <circle cx="0" cy="-2.4" r="1.1" fill="#C47864" />
                <circle cx="2.4" cy="-1.6" r="1.1" fill="#C47864" />
              </g>

              {/* Soft cushion shadows beneath both kitties */}
              <ellipse cx="45" cy="79" rx="26" ry="5.5" fill="#E3C3A8" opacity="0.55" />
              <ellipse cx="138" cy="80" rx="28" ry="5.5" fill="#E3C3A8" opacity="0.55" />

              {/* ── CAT 1 (Left): Playful seated kitty — Coat (c1) + Spots 1 (c2, default black) + Spots 2 (c5, default white) ── */}
              <g transform="translate(44 55)">
                {/* Playful swishing tail with Spot 1 tip */}
                <path d="M17 14 C27 9 29 -5 22 -10" fill="none" stroke={INK} strokeWidth="6.4" strokeLinecap="round" />
                <path d="M17 14 C27 9 29 -5 22 -10" fill="none" stroke={cat1Coat} strokeWidth="4.2" strokeLinecap="round" />
                <circle cx="22.4" cy="-9.4" r="2.5" fill={cat1Spot1} />

                {/* Plump seated body with Spot 1 shoulder patch & Spot 2 chest bib */}
                <ellipse cx="0" cy="14" rx="18" ry="11.5" fill={cat1Coat} />
                <g clipPath={`url(#${id}-c1-body)`}>
                  <ellipse cx="-11.5" cy="12" rx="8.5" ry="6.5" fill={cat1Spot1} />
                  <ellipse cx="0" cy="13.5" rx="8" ry="7.2" fill={cat1Spot2} />
                  <ellipse cx="13" cy="17" rx="6.5" ry="5" fill={cat1Spot1} />
                </g>
                <ellipse cx="0" cy="14" rx="18" ry="11.5" fill="none" stroke={INK} strokeWidth="1.35" />

                {/* Pointy ears: left ear in Spot 1, right ear in Coat */}
                <polygon points="-15.5,-7 -13.5,-24 -2,-13.5" fill={cat1Spot1} stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
                <polygon points="-13,-9.5 -12,-19 -5.5,-13.5" fill="#FFA6C2" />
                <polygon points="15.5,-7 13.5,-24 2,-13.5" fill={cat1Coat} stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
                <polygon points="13,-9.5 12,-19 5.5,-13.5" fill="#FFA6C2" />

                {/* Plump kitty head + clipped Spot 1 (black) & Spot 2 (white) markings */}
                <ellipse cx="0" cy="-2" rx="17" ry="13.8" fill={cat1Coat} />
                <g clipPath={`url(#${id}-c1-head)`}>
                  {/* Spot 1 markings (default black): forehead patch + right cheek spot */}
                  <ellipse cx="-10" cy="-10.5" rx="9.5" ry="7.6" fill={cat1Spot1} />
                  <ellipse cx="12.8" cy="4.2" rx="6.8" ry="5.4" fill={cat1Spot1} />
                  {/* Spot 2 markings (default white): cute muzzle blaze + crown spot */}
                  <ellipse cx="0" cy="6.2" rx="8.6" ry="5.6" fill={cat1Spot2} />
                  <ellipse cx="6.2" cy="-12.2" rx="5.6" ry="4.4" fill={cat1Spot2} />
                </g>
                <ellipse cx="0" cy="-2" rx="17" ry="13.8" fill="none" stroke={INK} strokeWidth="1.35" />

                {/* Expressive glossy eyes with soft sclera halo for readability on any coat */}
                <circle cx="-6.2" cy="-3" r="3" fill="#FFFDF9" />
                <circle cx="-6.2" cy="-3" r="2.25" fill="#18161F" />
                <circle cx="-7" cy="-3.8" r="0.9" fill="#FFFFFF" />
                <circle cx="6.2" cy="-3" r="3" fill="#FFFDF9" />
                <circle cx="6.2" cy="-3" r="2.25" fill="#18161F" />
                <circle cx="5.4" cy="-3.8" r="0.9" fill="#FFFFFF" />

                {/* Rosy cheeks, tiny pink nose & :3 smile */}
                <ellipse cx="-11" cy="1.2" rx="2.7" ry="1.4" fill="#FF99B8" opacity="0.72" />
                <ellipse cx="11" cy="1.2" rx="2.7" ry="1.4" fill="#FF99B8" opacity="0.72" />
                <polygon points="-2.1,-0.2 2.1,-0.2 0,1.9" fill="#FF84AA" stroke={INK} strokeWidth="0.6" />
                <path d="M-3.8 2.9 Q-1.9 4.9 0 2.6 Q1.9 4.9 3.8 2.9" fill="none" stroke={INK} strokeWidth="1.15" strokeLinecap="round" />

                {/* Dainty whiskers */}
                <path d="M-14 -0.8 L-21.5 -2.5 M-14 2.2 L-21.5 3.2 M14 -0.8 L21.5 -2.5 M14 2.2 L21.5 3.2" stroke={INK} strokeWidth="0.95" strokeLinecap="round" opacity="0.75" />

                {/* Cute resting paws (Spot 2 mittens!) */}
                <ellipse cx="-8.5" cy="22.5" rx="4.6" ry="3.1" fill={cat1Spot2} stroke={INK} strokeWidth="1.2" />
                <ellipse cx="8.5" cy="22.5" rx="4.6" ry="3.1" fill={cat1Spot2} stroke={INK} strokeWidth="1.2" />
              </g>

              {/* Rolling pastel yarn ball between the two kitties */}
              <g transform="translate(91 71)">
                <circle r="7.2" fill="#FF84AA" stroke={INK} strokeWidth="1.2" />
                <path d="M-5.8 -2 Q0 2.2 5.8 -2.5 M-4.8 2.6 Q1 -1.2 4.8 3.6 M-2.2 -6.2 Q2 0 -2.2 6.2" fill="none" stroke="#FFFDF9" strokeWidth="1" opacity="0.82" />
                <path d="M6 3.2 Q11 6.5 14.5 3" fill="none" stroke="#FF84AA" strokeWidth="1.4" strokeLinecap="round" />
              </g>

              {/* ── CAT 2 (Right): Cozy snuggled kitty — Coat (c3) + Spots 1 (c4, default white) + Spots 2 (c6, default ginger) ── */}
              <g transform="translate(135 58)">
                {/* Curled tail with Spot 2 tip */}
                <path d="M18 6 C28 4 30 -8 22 -12 C18.5 -13.5 17.5 -9 20.5 -6.8" fill="none" stroke={INK} strokeWidth="6.2" strokeLinecap="round" />
                <path d="M18 6 C28 4 30 -8 22 -12 C18.5 -13.5 17.5 -9 20.5 -6.8" fill="none" stroke={cat2Coat} strokeWidth="4" strokeLinecap="round" />
                <circle cx="21.2" cy="-7.6" r="2.5" fill={cat2Spot2} />

                {/* Snuggled loaf body + Spot 2 saddle & Spot 1 belly */}
                <ellipse cx="4" cy="6" rx="18.5" ry="11.5" fill={cat2Coat} />
                <g clipPath={`url(#${id}-c2-body)`}>
                  <ellipse cx="12.5" cy="2" rx="8.5" ry="6.2" fill={cat2Spot2} />
                  <ellipse cx="-1" cy="13" rx="10.5" ry="5.5" fill={cat2Spot1} />
                  <ellipse cx="18" cy="10" rx="6" ry="5" fill={cat2Spot1} />
                </g>
                <ellipse cx="4" cy="6" rx="18.5" ry="11.5" fill="none" stroke={INK} strokeWidth="1.35" />

                {/* Cozy head tucked left */}
                <g transform="translate(-8 -4.5)">
                  <polygon points="-12,-5.5 -10.2,-19 -2,-10" fill={cat2Spot2} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
                  <polygon points="-9.8,-7.8 -9,-15 -4.2,-9.5" fill="#FFA6C2" />
                  <polygon points="12,-5.5 10.2,-19 2,-10" fill={cat2Spot1} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
                  <polygon points="9.8,-7.8 9,-15 4.2,-9.5" fill="#FFA6C2" />

                  <ellipse cx="0" cy="-1" rx="13.5" ry="11" fill={cat2Coat} />
                  <g clipPath={`url(#${id}-c2-head)`}>
                    {/* Spot 1 (default white): tuxedo muzzle blaze + right forehead patch */}
                    <ellipse cx="0" cy="6" rx="9.2" ry="5.8" fill={cat2Spot1} />
                    <ellipse cx="8.2" cy="-8" rx="6.6" ry="5.6" fill={cat2Spot1} />
                    {/* Spot 2 (default ginger): left brow patch + cheek spot */}
                    <ellipse cx="-8.5" cy="-7.2" rx="6.8" ry="5.5" fill={cat2Spot2} />
                    <ellipse cx="10.5" cy="3.8" rx="4.5" ry="3.8" fill={cat2Spot2} />
                  </g>
                  <ellipse cx="0" cy="-1" rx="13.5" ry="11" fill="none" stroke={INK} strokeWidth="1.35" />

                  {/* Happy cozy eyes with soft halo for dark-coat visibility */}
                  <path d="M-7.4 -1.4 Q-5.1 -4.4 -2.8 -1.4 M2.8 -1.4 Q5.1 -4.4 7.4 -1.4" fill="none" stroke="#FFFDF9" strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
                  <path d="M-7.4 -1.4 Q-5.1 -4.4 -2.8 -1.4 M2.8 -1.4 Q5.1 -4.4 7.4 -1.4" fill="none" stroke="#18161F" strokeWidth="1.4" strokeLinecap="round" />
                  <polygon points="-1.7,1.2 1.7,1.2 0,2.9" fill="#FF84AA" stroke={INK} strokeWidth="0.55" />
                  <path d="M-3 3.7 Q-1.5 5.4 0 3.5 Q1.5 5.4 3 3.7" fill="none" stroke={INK} strokeWidth="1.05" strokeLinecap="round" />
                </g>

                {/* Cute Spot 1 front mittens tucked neatly */}
                <ellipse cx="-9.5" cy="15.5" rx="4.2" ry="2.8" fill={cat2Spot1} stroke={INK} strokeWidth="1.15" />
                <ellipse cx="-1" cy="16" rx="4.2" ry="2.8" fill={cat2Spot1} stroke={INK} strokeWidth="1.15" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-cat-pat)`} />
        </svg>
      );
    }

    case 'alitomacho':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-amc-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E8895C" />
              <stop offset="48%" stopColor="#F7C26B" />
              <stop offset="100%" stopColor="#FDE7B6" />
            </linearGradient>
            <radialGradient id={`${id}-amc-sun`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFBE0" stopOpacity="0.98" />
              <stop offset="55%" stopColor="#FFD25A" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#F49B56" stopOpacity="0" />
            </radialGradient>
            {/* Seamless 220x96 Mexican Sonoran Desert vista with Sierra Madre mountains, blooming saguaros & soaring desert birds */}
            <pattern id={`${id}-amc-pat`} width="220" height="96" patternUnits="userSpaceOnUse">
              {/* Radiant desert sun & folk-art dotted ring */}
              <circle cx="154" cy="28" r="26" fill={`url(#${id}-amc-sun)`} />
              <circle cx="154" cy="28" r="15.5" fill="none" stroke="#E07A38" strokeWidth="0.9" strokeDasharray="2.5 3.2" opacity="0.55" />
              <circle cx="154" cy="28" r="11" fill="#FFF7D4" opacity="0.95" />

              {/* Soaring desert birds gliding over the sierra */}
              <g fill="none" stroke="#59281E" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" opacity="0.68">
                <path d="M54 18 Q58 13.5 62 17.5 Q66 13.5 70 18" />
                <path d="M74 12 Q77 9 80 11.8 Q83 9 86 12" strokeWidth="0.95" />
                <path d="M180 16 Q183.5 12.5 187 15.8 Q190.5 12.5 194 16" strokeWidth="1" />
              </g>

              {/* Layer 1: Distant hazy plum-rose Sierra Madre peaks (wraps seamlessly at x=0 and x=220) */}
              <path
                d="M0 58 L26 36 L50 47 L82 28 L112 45 L140 31 L176 48 L200 35 L220 58 L220 96 L0 96 Z"
                fill="#B86B70"
                opacity="0.72"
              />
              {/* Layer 2: Sunlit canyon terracotta mesas & peaks */}
              <path
                d="M0 66 L18 52 L42 52 L58 62 L92 43 L118 59 L154 46 L176 46 L194 60 L220 66 L220 96 L0 96 Z"
                fill="#B85639"
                opacity="0.88"
              />
              {/* Layer 3: Deep sienna desert floor */}
              <path
                d="M0 74 Q55 64 110 73 T220 74 L220 96 L0 96 Z"
                fill="#8E3D27"
              />
              <path
                d="M0 82 Q65 76 130 83 T220 82 L220 96 L0 96 Z"
                fill="#D48B54"
              />

              {/* Tall Ribbed Saguaro Cactus (Left) with blooming cactus flowers */}
              <g transform="translate(36 62)">
                <path d="M-4 2 H-13 Q-17 2 -17 -3 V-18" fill="none" stroke={INK} strokeWidth="7.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M-4 2 H-13 Q-17 2 -17 -3 V-18" fill="none" stroke={c1} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 -8 H13 Q17 -8 17 -13 V-26" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 -8 H13 Q17 -8 17 -13 V-26" fill="none" stroke={c1} strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
                <rect x="-5.5" y="-36" width="11" height="60" rx="5.5" fill={c1} stroke={INK} strokeWidth="1.2" />
                <line x1="-1.8" y1="-33" x2="-1.8" y2="21" stroke="#A6E6B8" strokeWidth="0.9" opacity="0.65" />
                <line x1="1.8" y1="-33" x2="1.8" y2="21" stroke={INK} strokeWidth="0.7" opacity="0.28" />
                {/* Blooming cactus flowers on every arm & crown */}
                {[
                  { x: 0, y: -37, s: 1.05 },
                  { x: -17, y: -20, s: 0.82 },
                  { x: 17, y: -28, s: 0.85 },
                ].map((fl, idx) => (
                  <g key={idx} transform={`translate(${fl.x} ${fl.y}) scale(${fl.s})`}>
                    {[-45, 0, 45].map((a) => (
                      <ellipse key={a} cx="0" cy="-3.2" rx="2.1" ry="4" transform={`rotate(${a})`} fill={c2} stroke={INK} strokeWidth="0.55" />
                    ))}
                    <circle cx="0" cy="-1.2" r="1.9" fill="#FFD23F" />
                  </g>
                ))}
              </g>

              {/* Flowering Prickly-Pear (Nopal) Cluster (Center) */}
              <g transform="translate(112 75)">
                <ellipse cx="0" cy="4" rx="7.5" ry="10" fill={c1} stroke={INK} strokeWidth="1.1" />
                <ellipse cx="-8" cy="-5" rx="6" ry="8.2" transform="rotate(-24 -8 -5)" fill={c1} stroke={INK} strokeWidth="1.1" />
                <ellipse cx="7.5" cy="-6" rx="5.6" ry="7.8" transform="rotate(24 7.5 -6)" fill={c1} stroke={INK} strokeWidth="1.1" />
                {/* Twin cactus blossoms */}
                <g transform="translate(-11 -13) scale(0.76)">
                  {[-45, 0, 45].map((a) => (
                    <ellipse key={a} cx="0" cy="-3" rx="2" ry="3.8" transform={`rotate(${a})`} fill={c2} stroke={INK} strokeWidth="0.55" />
                  ))}
                  <circle cx="0" cy="-1.2" r="1.7" fill="#FFD23F" />
                </g>
                <g transform="translate(10 -13) scale(0.72)">
                  {[-45, 0, 45].map((a) => (
                    <ellipse key={a} cx="0" cy="-3" rx="2" ry="3.8" transform={`rotate(${a})`} fill="#F26B2E" stroke={INK} strokeWidth="0.55" />
                  ))}
                  <circle cx="0" cy="-1.2" r="1.7" fill="#FFF3A8" />
                </g>
              </g>

              {/* Second Companion Saguaro & Barrel Cactus (Right) */}
              <g transform="translate(184 68)">
                <path d="M-3.5 -6 H-11 Q-15 -6 -15 -11 V-22" fill="none" stroke={INK} strokeWidth="6.4" strokeLinecap="round" />
                <path d="M-3.5 -6 H-11 Q-15 -6 -15 -11 V-22" fill="none" stroke={c1} strokeWidth="4.4" strokeLinecap="round" />
                <rect x="-4.8" y="-30" width="9.6" height="50" rx="4.8" fill={c1} stroke={INK} strokeWidth="1.15" />
                <line x1="-1.2" y1="-27" x2="-1.2" y2="17" stroke="#A6E6B8" strokeWidth="0.85" opacity="0.6" />
                <g transform="translate(0 -31) scale(0.92)">
                  {[-45, 0, 45].map((a) => (
                    <ellipse key={a} cx="0" cy="-3.2" rx="2.1" ry="4" transform={`rotate(${a})`} fill={c2} stroke={INK} strokeWidth="0.55" />
                  ))}
                  <circle cx="0" cy="-1.2" r="1.8" fill="#FFD23F" />
                </g>
                <g transform="translate(-15 -24) scale(0.72)">
                  {[-45, 0, 45].map((a) => (
                    <ellipse key={a} cx="0" cy="-3" rx="2" ry="3.6" transform={`rotate(${a})`} fill="#F26B2E" stroke={INK} strokeWidth="0.55" />
                  ))}
                  <circle cx="0" cy="-1.1" r="1.6" fill="#FFD23F" />
                </g>
              </g>

              {/* Crisp Mexican Sarape Woven Accent Border along bottom */}
              <rect x="0" y="90" width="220" height="6" fill="#261710" />
              {[0, 22, 44, 66, 88, 110, 132, 154, 176, 198].map((x, idx) => (
                <rect
                  key={x}
                  x={x}
                  y="91.5"
                  width="22"
                  height="3"
                  fill={['#1E7D46', '#E69B14', c2, '#0D756D', '#FBF2E3'][idx % 5]}
                />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-amc-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-amc-pat)`} />
        </svg>
      );

    case 'alitomago':
      return (
        <svg className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id={`${id}-amg-sky`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#160730" />
              <stop offset="38%" stopColor="#5C137A" />
              <stop offset="72%" stopColor="#C81A82" />
              <stop offset="100%" stopColor="#FF9E2C" />
            </linearGradient>
            <radialGradient id={`${id}-amg-sun`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFF9C4" stopOpacity="1" />
              <stop offset="45%" stopColor={c2} stopOpacity="0.65" />
              <stop offset="100%" stopColor="#2EEBFF" stopOpacity="0" />
            </radialGradient>
            {/* Seamless 220x96 Alebrije Mirage Desert: neon-rimmed Sierra Madre mountains, radiant solar mandala & glowing blooming cacti */}
            <pattern id={`${id}-amg-pat`} width="220" height="96" patternUnits="userSpaceOnUse">
              {/* Flowing neon aurora ribbon across the sky */}
              <path
                d="M0 24 Q55 6 110 24 T220 24 L220 38 Q165 20 110 38 T0 38 Z"
                fill="#2EEBFF"
                opacity="0.22"
              />
              {/* Twinkling cosmic desert stars & shooting star */}
              {[
                [18, 12], [68, 10], [108, 16], [198, 12], [134, 8], [86, 22],
              ].map(([sx, sy], i) => (
                <path
                  key={i}
                  d={`M${sx} ${sy - 3.2} L${sx + 0.9} ${sy - 0.9} L${sx + 3.2} ${sy} L${sx + 0.9} ${sy + 0.9} L${sx} ${sy + 3.2} L${sx - 0.9} ${sy + 0.9} L${sx - 3.2} ${sy} L${sx - 0.9} ${sy - 0.9} Z`}
                  fill={i % 2 === 0 ? '#FFD036' : '#2EEBFF'}
                  opacity="0.92"
                />
              ))}
              <line x1="42" y1="9" x2="62" y2="18" stroke="#FFF6C4" strokeWidth="1.2" strokeLinecap="round" opacity="0.8" />

              {/* Radiant Mexican Solar Mandala behind the peaks */}
              <g transform="translate(152 30)">
                <circle r="29" fill={`url(#${id}-amg-sun)`} />
                <circle r="19" fill="none" stroke="#2EEBFF" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.88" />
                {Array.from({ length: 12 }, (_, k) => (
                  <polygon
                    key={k}
                    points="0,-18 2,-13 -2,-13"
                    transform={`rotate(${k * 30})`}
                    fill={k % 2 === 0 ? '#FFD036' : c2}
                    opacity="0.85"
                  />
                ))}
                <circle r="11.5" fill="#FFF7C8" stroke={c2} strokeWidth="1.2" />
              </g>

              {/* Luminous soaring desert birds */}
              <g fill="none" stroke="#FFF4FA" strokeWidth="1.2" strokeLinecap="round" opacity="0.85">
                <path d="M52 21 Q56 16.5 60 20.5 Q64 16.5 68 21" />
                <path d="M180 18 Q183.5 14.5 187 17.8 Q190.5 14.5 194 18" strokeWidth="1" />
              </g>

              {/* Neon-rimmed Sierra Madre Mountains with Alebrije geometric contours */}
              <path
                d="M0 58 L28 34 L54 46 L86 26 L116 44 L144 30 L178 48 L202 34 L220 58 L220 96 L0 96 Z"
                fill="#2F1054"
              />
              <path
                d="M0 58 L28 34 L54 46 L86 26 L116 44 L144 30 L178 48 L202 34 L220 58"
                fill="none"
                stroke="#2EEBFF"
                strokeWidth="1.4"
              />
              <path
                d="M0 66 L20 50 L44 50 L62 62 L96 42 L122 58 L158 45 L178 45 L198 60 L220 66 L220 96 L0 96 Z"
                fill="#4D1266"
              />
              <path
                d="M0 66 L20 50 L44 50 L62 62 L96 42 L122 58 L158 45 L178 45 L198 60 L220 66"
                fill="none"
                stroke={c2}
                strokeWidth="1.4"
              />
              {/* Glowing alebrije zigzag contour */}
              <path d="M16 62 L28 56 L40 62 L52 56 M148 56 L160 51 L172 56 L184 51" fill="none" stroke="#FFD036" strokeWidth="0.95" opacity="0.72" />
              <path d="M0 76 Q55 67 110 75 T220 76 L220 96 L0 96 Z" fill="#1C0838" />
              <path d="M0 76 Q55 67 110 75 T220 76" fill="none" stroke="#FFD036" strokeWidth="1.2" opacity="0.82" />

              {/* Bioluminescent Glowing Saguaro (Left) with Radiant Cactus Flowers */}
              <g transform="translate(36 62)">
                <path d="M-4 2 H-13 Q-17 2 -17 -3 V-18" fill="none" stroke="#130526" strokeWidth="7.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M-4 2 H-13 Q-17 2 -17 -3 V-18" fill="none" stroke={c1} strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 -8 H13 Q17 -8 17 -13 V-26" fill="none" stroke="#130526" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 -8 H13 Q17 -8 17 -13 V-26" fill="none" stroke={c1} strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
                <rect x="-5.5" y="-36" width="11" height="60" rx="5.5" fill={c1} stroke="#130526" strokeWidth="1.25" />
                <line x1="-1.8" y1="-33" x2="-1.8" y2="21" stroke="#66FFE0" strokeWidth="1.05" opacity="0.9" />
                <line x1="1.8" y1="-33" x2="1.8" y2="21" stroke="#2EEBFF" strokeWidth="0.7" opacity="0.65" />
                {[
                  { x: 0, y: -37, s: 1.15 },
                  { x: -17, y: -20, s: 0.9 },
                  { x: 17, y: -28, s: 0.95 },
                ].map((fl, idx) => (
                  <g key={idx} transform={`translate(${fl.x} ${fl.y}) scale(${fl.s})`}>
                    <circle cx="0" cy="-2" r="6.5" fill={c2} opacity="0.4" />
                    {[-48, 0, 48].map((a) => (
                      <ellipse key={a} cx="0" cy="-3.4" rx="2.2" ry="4.2" transform={`rotate(${a})`} fill={c2} stroke="#FFF5FA" strokeWidth="0.55" />
                    ))}
                    <circle cx="0" cy="-1.2" r="2" fill="#FFE047" />
                  </g>
                ))}
              </g>

              {/* Glowing Prickly-Pear (Nopal) Cluster (Center) */}
              <g transform="translate(112 75)">
                <ellipse cx="0" cy="4" rx="7.5" ry="10" fill={c1} stroke="#2EEBFF" strokeWidth="1.1" />
                <ellipse cx="-8" cy="-5" rx="6" ry="8.2" transform="rotate(-24 -8 -5)" fill={c1} stroke="#2EEBFF" strokeWidth="1.1" />
                <ellipse cx="7.5" cy="-6" rx="5.6" ry="7.8" transform="rotate(24 7.5 -6)" fill={c1} stroke="#2EEBFF" strokeWidth="1.1" />
                <g transform="translate(-11 -13) scale(0.84)">
                  <circle cx="0" cy="-2" r="6" fill={c2} opacity="0.38" />
                  {[-48, 0, 48].map((a) => (
                    <ellipse key={a} cx="0" cy="-3.2" rx="2.1" ry="4" transform={`rotate(${a})`} fill={c2} stroke="#FFF5FA" strokeWidth="0.5" />
                  ))}
                  <circle cx="0" cy="-1.2" r="1.8" fill="#FFE047" />
                </g>
                <g transform="translate(10 -13) scale(0.78)">
                  <circle cx="0" cy="-2" r="5.5" fill="#FFD036" opacity="0.38" />
                  {[-48, 0, 48].map((a) => (
                    <ellipse key={a} cx="0" cy="-3" rx="2" ry="3.8" transform={`rotate(${a})`} fill="#FF7B29" stroke="#FFF5FA" strokeWidth="0.5" />
                  ))}
                  <circle cx="0" cy="-1.2" r="1.7" fill="#FFF8C4" />
                </g>
              </g>

              {/* Companion Glowing Saguaro (Right) */}
              <g transform="translate(184 68)">
                <path d="M-3.5 -6 H-11 Q-15 -6 -15 -11 V-22" fill="none" stroke="#130526" strokeWidth="6.4" strokeLinecap="round" />
                <path d="M-3.5 -6 H-11 Q-15 -6 -15 -11 V-22" fill="none" stroke={c1} strokeWidth="4.4" strokeLinecap="round" />
                <rect x="-4.8" y="-30" width="9.6" height="50" rx="4.8" fill={c1} stroke="#130526" strokeWidth="1.15" />
                <line x1="-1.2" y1="-27" x2="-1.2" y2="17" stroke="#66FFE0" strokeWidth="1" opacity="0.9" />
                <g transform="translate(0 -31) scale(1)">
                  <circle cx="0" cy="-2" r="6.5" fill={c2} opacity="0.4" />
                  {[-48, 0, 48].map((a) => (
                    <ellipse key={a} cx="0" cy="-3.3" rx="2.1" ry="4.1" transform={`rotate(${a})`} fill={c2} stroke="#FFF5FA" strokeWidth="0.55" />
                  ))}
                  <circle cx="0" cy="-1.2" r="1.9" fill="#FFE047" />
                </g>
              </g>

              {/* Prismatic Alebrije Sarape Ribbon along bottom */}
              <rect x="0" y="90" width="220" height="6" fill="#0D041A" />
              {[0, 22, 44, 66, 88, 110, 132, 154, 176, 198].map((x, idx) => (
                <rect
                  key={x}
                  x={x}
                  y="91.5"
                  width="22"
                  height="3"
                  fill={[c2, '#FFD036', c1, '#2EEBFF', '#A855F7'][idx % 5]}
                />
              ))}
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}-amg-sky)`} />
          <rect width="100%" height="100%" fill={`url(#${id}-amg-pat)`} />
        </svg>
      );

    default:
      return <div className="h-full w-full" style={{ background: c1 }} />;
  }
}
