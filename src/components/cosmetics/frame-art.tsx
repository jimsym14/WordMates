'use client';

import type { JSX } from 'react';

/**
 * Hand-crafted WordMates Gazette / Riso Print avatar frame illustrations.
 * Coordinate space: 0..100 (center 50, 50). The inner avatar circle sits at r = 36,
 * so frame artwork hugs r = 35..52 with editorial flourishes up to ~56.
 *
 * Every frame takes two customisable ink colours (`c1`, `c2`) plus the active
 * theme's `ink` and `paper` tokens, so any user-chosen colour pair stays sharp
 * and unmistakably print-styled in both light and dark modes.
 */

const INK = 'hsl(var(--ink))';
const PAPER = 'hsl(var(--paper-raised))';

const polar = (deg: number, r: number, cx = 50, cy = 50): [number, number] => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [+(cx + r * Math.cos(rad)).toFixed(2), +(cy + r * Math.sin(rad)).toFixed(2)];
};

const ring = (n: number, r: number, fn: (x: number, y: number, deg: number, i: number) => JSX.Element, startDeg = 0) =>
  Array.from({ length: n }, (_, i) => {
    const deg = startDeg + (360 * i) / n;
    const [x, y] = polar(deg, r);
    return fn(x, y, deg, i);
  });

/** Build a closed star / scalloped polygon path. */
function starPath(points: number, rOuter: number, rInner: number, jitter?: number[], cx = 50, cy = 50): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const deg = (180 * i) / points;
    const base = i % 2 === 0 ? rOuter : rInner;
    const r = base + (jitter ? jitter[i % jitter.length] : 0);
    const [x, y] = polar(deg, r, cx, cy);
    pts.push(`${i === 0 ? 'M' : 'L'}${x} ${y}`);
  }
  return `${pts.join(' ')}Z`;
}

/** Build a scalloped rosette path using smooth quadratic arcs. */
function rosettePath(lobes: number, rOuter: number, rInner: number): string {
  const step = 360 / lobes;
  const cmds: string[] = [];
  for (let i = 0; i < lobes; i++) {
    const a0 = i * step;
    const aMid = a0 + step / 2;
    const a1 = a0 + step;
    const [x0, y0] = polar(a0, rInner);
    const [xm, ym] = polar(aMid, rOuter);
    const [x1, y1] = polar(a1, rInner);
    if (i === 0) cmds.push(`M${x0} ${y0}`);
    cmds.push(`Q${xm} ${ym} ${x1} ${y1}`);
  }
  return `${cmds.join(' ')}Z`;
}

/** Smooth 4-point editorial sparkle centered at (0,0). */
const SPARKLE = 'M0 -5.5 C0.8 -1.4 1.4 -0.8 5.5 0 C1.4 0.8 0.8 1.4 0 5.5 C-0.8 1.4 -1.4 0.8 -5.5 0 C-1.4 -0.8 -0.8 -1.4 0 -5.5Z';

/** Plump hand-drawn heart centered around (0,0). */
const HEART = 'M0 2.6 C-3.8 -2.8 -8.2 0.8 -4.4 5.2 L0 9.4 L4.4 5.2 C8.2 0.8 3.8 -2.8 0 2.6Z';

/** Build a postage-stamp rectangle with semicircular perforated notches on all 4 sides. */
function postageStampPath(x: number, y: number, w: number, h: number, notches = 7, r = 2.6): string {
  const segX = w / notches;
  const segY = h / notches;
  const d: string[] = [`M${x} ${y}`];
  // Top edge (left -> right)
  for (let i = 0; i < notches; i++) {
    const mid = x + (i + 0.5) * segX;
    d.push(`L${(mid - r).toFixed(2)} ${y} A${r} ${r} 0 0 0 ${(mid + r).toFixed(2)} ${y}`);
  }
  d.push(`L${x + w} ${y}`);
  // Right edge (top -> bottom)
  for (let i = 0; i < notches; i++) {
    const mid = y + (i + 0.5) * segY;
    d.push(`L${x + w} ${(mid - r).toFixed(2)} A${r} ${r} 0 0 0 ${x + w} ${(mid + r).toFixed(2)}`);
  }
  d.push(`L${x + w} ${y + h}`);
  // Bottom edge (right -> left)
  for (let i = notches - 1; i >= 0; i--) {
    const mid = x + (i + 0.5) * segX;
    d.push(`L${(mid + r).toFixed(2)} ${y + h} A${r} ${r} 0 0 0 ${(mid - r).toFixed(2)} ${y + h}`);
  }
  d.push(`L${x} ${y + h}`);
  // Left edge (bottom -> top)
  for (let i = notches - 1; i >= 0; i--) {
    const mid = y + (i + 0.5) * segY;
    d.push(`L${x} ${(mid + r).toFixed(2)} A${r} ${r} 0 0 0 ${x} ${(mid - r).toFixed(2)}`);
  }
  d.push('Z');
  return d.join(' ');
}

const STAMP_CARD = postageStampPath(7, 7, 86, 86, 7, 2.7);

/** Back layer of the frame (rendered behind the circular portrait). */
export function FrameArtBack({ frame, c1, c2 }: { frame: string; c1: string; c2: string }) {
  switch (frame) {
    case 'postmark':
      return (
        <g>
          {/* Wavy postal cancellation lines sweeping off right */}
          <g fill="none" strokeWidth="2.1" strokeLinecap="round">
            {[-9, -3, 3, 9].map((dy, i) => (
              <path
                key={dy}
                d={`M83 ${50 + dy} Q89 ${47.5 + dy} 94 ${50 + dy} T105 ${50 + dy}`}
                stroke={i % 2 === 0 ? c1 : c2}
              />
            ))}
          </g>
          {/* Offset riso misregistration circle */}
          <circle cx="51.6" cy="51.6" r="46" fill="none" stroke={c2} strokeWidth="3.2" opacity="0.7" />
          {/* Main postmark body */}
          <circle cx="50" cy="50" r="47.5" fill={PAPER} stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="50" r="44.2" fill="none" stroke={c1} strokeWidth="3.2" strokeDasharray="6.5 3.2" />
          <circle cx="50" cy="50" r="39.5" fill="none" stroke={INK} strokeWidth="1.2" />
          {/* Radial date ticks */}
          {ring(24, 41.8, (x, y, a, i) =>
            i % 6 === 0 ? (
              <path key={i} d={SPARKLE} fill={c2} stroke={INK} strokeWidth="0.9" transform={`translate(${x} ${y}) scale(0.55)`} />
            ) : (
              <line key={i} x1={x} y1={y - 1.5} x2={x} y2={y + 1.5} stroke={c1} strokeWidth="1.3" transform={`rotate(${a} ${x} ${y})`} />
            )
          )}
        </g>
      );

    case 'stamp':
      return (
        <g transform="rotate(-4 50 50)">
          {/* Hard print offset shadow */}
          <path d={STAMP_CARD} transform="translate(2.8 3)" fill={INK} />
          {/* Perforated stamp body */}
          <path d={STAMP_CARD} fill={PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Coloured stamp interior frame */}
          <rect x="13" y="13" width="74" height="74" rx="2.5" fill={c1} stroke={INK} strokeWidth="1.8" />
          {/* Inner hairline engraved rule */}
          <rect x="16.5" y="16.5" width="67" height="67" rx="1.5" fill="none" stroke={c2} strokeWidth="1.6" strokeDasharray="3 2" />
          {/* Corner rosettes */}
          {[
            [18.5, 18.5],
            [81.5, 18.5],
            [18.5, 81.5],
            [81.5, 81.5],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3.4" fill={c2} stroke={INK} strokeWidth="1.2" />
          ))}
        </g>
      );

    case 'halftone':
      return (
        <g>
          {/* Misregistered jagged comic burst plate */}
          <path d={starPath(16, 51, 43.5)} transform="translate(2.2 2.2)" fill={c2} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          {/* Primary print disc */}
          <circle cx="50" cy="50" r="46" fill={c1} stroke={INK} strokeWidth="2.2" />
          <circle cx="50" cy="50" r="39.5" fill={PAPER} stroke={INK} strokeWidth="1.4" />
          {/* Graduated Ben-Day dot screen around the collar */}
          {ring(24, 43, (x, y, _a, i) => {
            const wave = Math.sin((i / 24) * Math.PI * 2 + 1.1);
            const r = 1.5 + (wave + 1) * 1.15;
            return <circle key={i} cx={x} cy={y} r={r} fill={i % 2 === 0 ? c2 : INK} />;
          })}
          {/* Printer registration marks at N/E/S/W */}
          {ring(4, 49.5, (x, y, _a, i) => (
            <g key={`reg${i}`} transform={`translate(${x} ${y})`}>
              <circle r="3.6" fill={PAPER} stroke={INK} strokeWidth="1.4" />
              <line x1="-5" y1="0" x2="5" y2="0" stroke={INK} strokeWidth="1.2" />
              <line x1="0" y1="-5" x2="0" y2="5" stroke={INK} strokeWidth="1.2" />
              <circle r="1.4" fill={c2} />
            </g>
          ))}
        </g>
      );

    case 'typewriter':
      return (
        <g>
          {/* Platen roller knobs on left and right */}
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            <rect x="-3" y="42" width="11" height="16" rx="2.5" fill={c2} />
            <line x1="0.5" y1="45" x2="0.5" y2="55" stroke={INK} strokeWidth="1.3" />
            <line x1="4" y1="45" x2="4" y2="55" stroke={INK} strokeWidth="1.3" />
            <rect x="92" y="42" width="11" height="16" rx="2.5" fill={c2} />
            <line x1="96" y1="45" x2="96" y2="55" stroke={INK} strokeWidth="1.3" />
            <line x1="99.5" y1="45" x2="99.5" y2="55" stroke={INK} strokeWidth="1.3" />
          </g>
          {/* Hard keycap drop shadow */}
          <circle cx="50" cy="53" r="47.5" fill={INK} />
          {/* Metallic outer bezel */}
          <circle cx="50" cy="50" r="47.5" fill={c2} stroke={INK} strokeWidth="2.2" />
          {/* Enamel key well */}
          <circle cx="50" cy="50" r="42.5" fill={c1} stroke={INK} strokeWidth="1.8" />
          {/* Crisp top-left metal glint arc */}
          <path d="M18 34 A36 36 0 0 1 64 15" fill="none" stroke={PAPER} strokeWidth="2.6" strokeLinecap="round" opacity="0.85" />
          {/* 4 corner micro screws */}
          {ring(4, 45, (x, y, _a, i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <circle r="2.2" fill={PAPER} stroke={INK} strokeWidth="1.1" />
              <line x1="-1.3" y1="-1.3" x2="1.3" y2="1.3" stroke={INK} strokeWidth="0.9" />
            </g>
          ), 45)}
        </g>
      );

    case 'wax-seal': {
      const waxBlob =
        'M50 1.5 C60 1.5 66 5.5 74 9.5 C83 14 91 19 94.5 29 C98 38 97.5 46 96.5 55 C95.5 65 93 75 86 82.5 C79 90 69 94.5 59 96.5 C49 98.5 39 97 30 92.5 C20.5 88 12.5 82 8 72.5 C3.5 63 2.5 52 4.5 41.5 C6.5 31 11 21 18.5 14 C26 7 38.5 1.5 50 1.5Z';
      return (
        <g>
          {/* Swallowtail silk bookmark ribbons draping below */}
          <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
            <path d="M35 80 L25 107 L35.5 101.5 L44 108 L48 83Z" fill={c2} />
            <path d="M65 80 L75 107 L64.5 101.5 L56 108 L52 83Z" fill={c2} />
          </g>
          {/* Offset ink shadow */}
          <path d={waxBlob} transform="translate(2.5 2.8)" fill={INK} />
          {/* Hand-poured organic wax puddle */}
          <path d={waxBlob} fill={c1} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Inner pressed wax ridge */}
          <circle cx="50" cy="50" r="41.5" fill="none" stroke={INK} strokeWidth="1.8" strokeDasharray="16 4 6 4" opacity="0.65" />
          <circle cx="50" cy="50" r="39.2" fill="none" stroke={c2} strokeWidth="1.8" opacity="0.7" />
          {/* Wax gloss sheen */}
          <path d="M16 32 C21 19 33 11 46 9.5" fill="none" stroke={PAPER} strokeWidth="3" strokeLinecap="round" opacity="0.72" />
          <circle cx="85" cy="64" r="2.2" fill={PAPER} opacity="0.65" />
        </g>
      );
    }

    case 'laurel':
      return (
        <g>
          {/* Soft paper collar for separation */}
          <circle cx="50" cy="50" r="41.5" fill="none" stroke={c2} strokeWidth="1.6" strokeDasharray="2 3.5" />
          {/* Left & right curved woodcut branches */}
          <path d="M44 92 A43 43 0 0 1 44 8" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M56 92 A43 43 0 0 0 56 8" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          {/* Layered pointed botanical leaves (7 pairs) */}
          {[-148, -124, -100, -76, -52, -28, -8].map((deg, idx) => {
            const [lx, ly] = polar(deg, 44.5);
            const [rx, ry] = polar(-deg, 44.5);
            return (
              <g key={deg}>
                {/* Left leaf */}
                <g transform={`translate(${lx} ${ly}) rotate(${deg + 42})`}>
                  <path d="M0 -8 C4.2 -4.5 4.5 3 0 8 C-4.5 3 -4.2 -4.5 0 -8Z" fill={c1} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
                  <line x1="0" y1="-5" x2="0" y2="5.5" stroke={INK} strokeWidth="1" />
                </g>
                {/* Right leaf */}
                <g transform={`translate(${rx} ${ry}) rotate(${-deg - 42})`}>
                  <path d="M0 -8 C4.2 -4.5 4.5 3 0 8 C-4.5 3 -4.2 -4.5 0 -8Z" fill={c1} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
                  <line x1="0" y1="-5" x2="0" y2="5.5" stroke={INK} strokeWidth="1" />
                </g>
                {/* Tucked berries every second pair */}
                {idx % 2 === 1 && (
                  <>
                    <circle cx={polar(deg - 10, 41)[0]} cy={polar(deg - 10, 41)[1]} r="2.7" fill={c2} stroke={INK} strokeWidth="1.3" />
                    <circle cx={polar(-deg + 10, 41)[0]} cy={polar(-deg + 10, 41)[1]} r="2.7" fill={c2} stroke={INK} strokeWidth="1.3" />
                  </>
                )}
              </g>
            );
          })}
        </g>
      );

    case 'tile-rack':
      return (
        <g>
          {/* Backing print ring */}
          <circle cx="50" cy="50" r="44.5" fill={PAPER} stroke={INK} strokeWidth="2" />
          {/* 8 chunky WordMates letterpress mini-tiles around the ring */}
          {ring(8, 45.5, (x, y, a, i) => {
            const col = i % 2 === 0 ? c1 : c2;
            const tilt = i % 2 === 0 ? a - 8 : a + 8;
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${tilt})`}>
                <rect x="-6.5" y="-6.5" width="14" height="14" rx="2.6" transform="translate(1.5 1.7)" fill={INK} />
                <rect x="-7" y="-7" width="14" height="14" rx="2.6" fill={col} stroke={INK} strokeWidth="1.7" />
                <rect x="-3.2" y="-3.2" width="6.4" height="6.4" rx="1" fill={PAPER} opacity="0.4" />
              </g>
            );
          }, 22.5)}
          {/* Sparkle dots in gaps */}
          {ring(8, 46, (x, y, _a, i) => (
            <path key={`s${i}`} d={SPARKLE} fill={i % 2 ? c1 : c2} stroke={INK} strokeWidth="1" transform={`translate(${x} ${y}) scale(0.65)`} />
          ), 0)}
        </g>
      );

    case 'origami': {
      // 8-point two-tone folded paper pinwheel star
      const points = 8;
      return (
        <g>
          {/* Hard print shadow */}
          <path d={starPath(points, 54, 39.5)} transform="translate(2.5 2.8)" fill={INK} />
          {Array.from({ length: points }, (_, i) => {
            const aTip = (360 * i) / points;
            const aPrev = aTip - 180 / points;
            const aNext = aTip + 180 / points;
            const [tx, ty] = polar(aTip, 54);
            const [px, py] = polar(aPrev, 39.5);
            const [nx, ny] = polar(aNext, 39.5);
            return (
              <g key={i} stroke={INK} strokeWidth="1.7" strokeLinejoin="round">
                <polygon points={`50,50 ${px},${py} ${tx},${ty}`} fill={c1} />
                <polygon points={`50,50 ${tx},${ty} ${nx},${ny}`} fill={c2} />
              </g>
            );
          })}
          {/* Crisp inner fold collar */}
          <circle cx="50" cy="50" r="39" fill={PAPER} stroke={INK} strokeWidth="1.8" />
        </g>
      );
    }

    case 'comic-pow': {
      const jitter = [4, -1.5, 1, 1.5, 5.5, -1, 2, 0.5, 4.5, -1.5, 1.5, 1, 3.5, -1];
      const outer = starPath(14, 52.5, 41.5, jitter);
      const inner = starPath(14, 46, 38.5, jitter.map((v) => v * 0.4));
      return (
        <g>
          {/* Kinetic action speed lines */}
          {[-42, -32, 34, 44, 136, 146, 214, 224].map((deg) => {
            const [x1, y1] = polar(deg, 53);
            const [x2, y2] = polar(deg, 59);
            return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} stroke={INK} strokeWidth="1.8" strokeLinecap="round" />;
          })}
          {/* Heavy comic drop shadow */}
          <path d={outer} transform="translate(3 3.2)" fill={INK} />
          {/* Main comic explosion burst */}
          <path d={outer} fill={c1} stroke={INK} strokeWidth="2.1" strokeLinejoin="miter" />
          {/* Secondary inner burst layer */}
          <path d={inner} fill={c2} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      );
    }

    case 'celestial':
      return (
        <g>
          {/* Outer Almanac ring */}
          <circle cx="50" cy="50" r="46" fill={c1} stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="50" r="41.5" fill="none" stroke={c2} strokeWidth="1.5" strokeDasharray="2.5 3" />
          {/* Big crescent moon cradling the left edge */}
          <path
            d="M30.1 7.4 A47 47 0 0 0 30.1 92.6 A64.4 64.4 0 0 1 30.1 7.4 Z"
            fill={c2}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Tiny orbital dots on right arc */}
          {ring(7, 45.5, (x, y, _a, i) => (
            <circle key={i} cx={x} cy={y} r={i % 2 === 0 ? 1.8 : 1.1} fill={PAPER} />
          ), 28).slice(0, 5)}
          {/* Mini ringed planet at bottom-right */}
          <g transform="translate(86 80) rotate(-22)">
            <ellipse cx="0" cy="0" rx="9" ry="2.8" fill="none" stroke={INK} strokeWidth="1.8" />
            <circle cx="0" cy="0" r="4.5" fill={c2} stroke={INK} strokeWidth="1.6" />
            <path d="M-8.5 0.5 Q0 4.5 8.5 0.5" fill="none" stroke={PAPER} strokeWidth="1.4" />
          </g>
        </g>
      );

    case 'sunburst':
      return (
        <g>
          {/* Offset ink shadow rays */}
          <path d={starPath(16, 54.5, 40.5)} transform="translate(2 2.2)" fill={INK} />
          {/* Alternating long sharp rays (c1) & scalloped flame tongues (c2) */}
          {ring(12, 42, (_x, _y, deg, i) => (
            <g key={i} transform={`rotate(${deg} 50 50)`}>
              {/* Sharp ray */}
              <path
                d="M46.8 11 L50 -5 L53.2 11 Z"
                fill={i % 2 === 0 ? c1 : c2}
                stroke={INK}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {/* Wavy flame tongue between rays */}
              <path
                d="M48 11 Q46 5 50 1 Q54 5 52 11 Z"
                fill={i % 2 === 0 ? c2 : c1}
                stroke={INK}
                strokeWidth="1.4"
                transform="rotate(15 50 50)"
              />
            </g>
          ))}
          {/* Engraved sun collar */}
          <circle cx="50" cy="50" r="41.5" fill={c1} stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="50" r="38.2" fill={PAPER} stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'vinyl':
      return (
        <g>
          {/* Hard record sleeve shadow */}
          <circle cx="52" cy="52" r="48.5" fill={INK} />
          {/* Main vinyl disc */}
          <circle cx="50" cy="50" r="48.5" fill={c1} stroke={INK} strokeWidth="2" />
          {/* Glossy record light wedges */}
          <path d="M50 50 L20 12 A48 48 0 0 1 42 3 Z" fill={PAPER} opacity="0.22" />
          <path d="M50 50 L80 88 A48 48 0 0 1 58 97 Z" fill={PAPER} opacity="0.22" />
          {/* Grooves */}
          <circle cx="50" cy="50" r="45.2" fill="none" stroke={INK} strokeWidth="1" opacity="0.65" />
          <circle cx="50" cy="50" r="42.4" fill="none" stroke={c2} strokeWidth="1.5" strokeDasharray="18 10 8 10" />
          <circle cx="50" cy="50" r="39.5" fill="none" stroke={INK} strokeWidth="1.2" opacity="0.7" />
          {/* Coloured center label ring */}
          <circle cx="50" cy="50" r="38" fill="none" stroke={c2} strokeWidth="3" />
        </g>
      );

    case 'ticket': {
      // Vintage notched cinema / gazette ticket frame
      const ticketShape =
        'M14 14 H86 Q90 14 90 18 V41 A9 9 0 0 0 90 59 V82 Q90 86 86 86 H14 Q10 86 10 82 V59 A9 9 0 0 0 10 41 V18 Q10 14 14 14Z';
      return (
        <g>
          <path d={ticketShape} transform="translate(2.6 2.8)" fill={INK} />
          <path d={ticketShape} fill={c1} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path
            d="M17 19 H83 V38 A12 12 0 0 0 83 62 V81 H17 V62 A12 12 0 0 0 17 38 Z"
            fill="none"
            stroke={PAPER}
            strokeWidth="1.4"
            strokeDasharray="3.5 2.5"
          />
          {/* Top marquee bulbs */}
          {[-42, -21, 0, 21, 42].map((deg) => {
            const [x, y] = polar(deg, 45.5);
            return <circle key={deg} cx={x} cy={y} r="3.4" fill={c2} stroke={INK} strokeWidth="1.4" />;
          })}
        </g>
      );
    }

    case 'botanical':
      return (
        <g>
          {/* Thin hand-drawn circular ink vine */}
          <circle cx="50" cy="50" r="43" fill="none" stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="50" r="45.8" fill="none" stroke={c2} strokeWidth="1.2" strokeDasharray="8 6" />
          {/* Curled fern leaves around the wreath */}
          {[
            [-60, -18],
            [-15, 25],
            [52, 42],
            [115, 95],
            [162, 148],
            [-130, -108],
          ].map(([deg, rot], i) => {
            const [x, y] = polar(deg, 44.5);
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}>
                <path d="M0 -8.5 C4.5 -4 4.5 3.5 0 8.5 C-4.5 3.5 -4.5 -4 0 -8.5Z" fill={c2} stroke={INK} strokeWidth="1.5" />
                <line x1="0" y1="-5" x2="0" y2="6" stroke={INK} strokeWidth="1" />
              </g>
            );
          })}
          {/* Pressed 5-petal riso flowers at top-left, top-right, bottom-right */}
          {[
            { x: 16, y: 20, s: 1.05 },
            { x: 85, y: 24, s: 0.9 },
            { x: 83, y: 80, s: 1.0 },
          ].map((f, idx) => (
            <g key={idx} transform={`translate(${f.x} ${f.y}) scale(${f.s})`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} cx="0" cy="-6.2" rx="4.2" ry="5.5" fill={c1} stroke={INK} strokeWidth="1.4" transform={`rotate(${a})`} />
              ))}
              <circle r="3.6" fill={c2} stroke={INK} strokeWidth="1.3" />
            </g>
          ))}
        </g>
      );

    case 'arcade': {
      // Crisp 8-bit stepped pixel octagon frame on a 6px grid
      const blocks: [number, number][] = [
        // Top row
        [32, 2], [38, 2], [44, 2], [50, 2], [56, 2], [62, 2],
        // Top diagonals
        [20, 8], [26, 8], [68, 8], [74, 8],
        [14, 14], [80, 14],
        [8, 20], [8, 26], [86, 20], [86, 26],
        // Sides
        [2, 32], [2, 38], [2, 44], [2, 50], [2, 56], [2, 62],
        [92, 32], [92, 38], [92, 44], [92, 50], [92, 56], [92, 62],
        // Bottom diagonals
        [8, 68], [8, 74], [86, 68], [86, 74],
        [14, 80], [80, 80],
        [20, 86], [26, 86], [68, 86], [74, 86],
        // Bottom row
        [32, 92], [38, 92], [44, 92], [50, 92], [56, 92], [62, 92],
      ];
      return (
        <g shapeRendering="crispEdges">
          {/* Pixel shadow */}
          {blocks.map(([x, y], i) => (
            <rect key={`sh${i}`} x={x + 2.5} y={y + 2.5} width="6.2" height="6.2" fill={INK} />
          ))}
          {/* Checkerboard dual-ink pixel blocks */}
          {blocks.map(([x, y], i) => (
            <rect
              key={i}
              x={x}
              y={y}
              width="6.2"
              height="6.2"
              fill={((x + y) / 6) % 2 === 0 ? c1 : c2}
              stroke={INK}
              strokeWidth="1.2"
            />
          ))}
          {/* 4 corner pixel plus sparkles */}
          {[
            [6, 6],
            [88, 6],
            [6, 88],
            [88, 88],
          ].map(([x, y], i) => (
            <g key={`p${i}`} fill={i % 2 === 0 ? c2 : c1} stroke={INK} strokeWidth="0.9">
              <rect x={x + 1.5} y={y - 2} width="3" height="10" />
              <rect x={x - 2} y={y + 1.5} width="10" height="3" />
            </g>
          ))}
        </g>
      );
    }

    case 'ribbon-award':
      return (
        <g>
          {/* Twin swallowtail prize ribbons */}
          <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
            <path d="M36 78 L24 109 L36 102 L46 109 L50 82Z" fill={c1} />
            <path d="M39 81 L32 103" stroke={c2} strokeWidth="2.4" />
            <path d="M64 78 L76 109 L64 102 L54 109 L50 82Z" fill={c1} />
            <path d="M61 81 L68 103" stroke={c2} strokeWidth="2.4" />
          </g>
          {/* Hard rosette offset shadow */}
          <path d={rosettePath(22, 53.5, 45.5)} transform="translate(2.2 2.4)" fill={INK} />
          {/* Accordion-pleated rosette */}
          <path d={rosettePath(22, 53.5, 45.5)} fill={c1} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Alternating pleat highlights */}
          {ring(22, 49.5, (x, y, a, i) =>
            i % 2 === 0 ? (
              <line key={i} x1="50" y1="50" x2={x} y2={y} stroke={c2} strokeWidth="2.2" />
            ) : (
              <line key={i} x1="50" y1="50" x2={x} y2={y} stroke={INK} strokeWidth="1" opacity="0.45" />
            )
          )}
          {/* Inner stitched bezel */}
          <circle cx="50" cy="50" r="41" fill={c2} stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="50" r="38.5" fill="none" stroke={PAPER} strokeWidth="1.2" strokeDasharray="2.5 2.5" />
        </g>
      );

    case 'collage': {
      const tornBack =
        'M12 16 L24 10 L36 14 L52 7 L68 13 L84 9 L91 24 L88 38 L94 54 L87 72 L91 86 L76 92 L60 88 L44 94 L26 89 L11 91 L7 74 L12 58 L6 40 L11 26Z';
      const tornMid =
        'M15 20 L31 14 L49 17 L69 12 L84 21 L88 42 L83 62 L87 82 L68 87 L48 84 L28 89 L13 79 L16 57 L11 36Z';
      return (
        <g>
          {/* Hard print shadow */}
          <path d={tornBack} transform="translate(3 3.2)" fill={INK} />
          {/* Bottom torn coloured zine scrap */}
          <path d={tornBack} fill={c1} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Middle torn newsprint scrap */}
          <path d={tornMid} fill={PAPER} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          {/* Printer crop marks in corners */}
          <g stroke={INK} strokeWidth="1.5" strokeLinecap="round">
            <path d="M4 11 H9 V4" fill="none" />
            <path d="M96 89 H91 V96" fill="none" />
          </g>
        </g>
      );
    }

    case 'champion':
      return (
        <g>
          {/* Bottom victory banner scroll */}
          <path
            d="M15 80 Q50 94 85 80 L89 91 Q50 104 11 91 Z"
            fill={c2}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Scalloped gold-leaf coin edge shadow */}
          <path d={rosettePath(24, 52.5, 47.5)} transform="translate(2.2 2.4)" fill={INK} />
          {/* Milled championship coin */}
          <path d={rosettePath(24, 52.5, 47.5)} fill={c1} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="50" cy="50" r="44" fill={PAPER} stroke={INK} strokeWidth="1.6" />
          <circle cx="50" cy="50" r="41" fill="none" stroke={c1} strokeWidth="4" />
          <circle cx="50" cy="50" r="39" fill="none" stroke={INK} strokeWidth="1.3" />
          {/* Flanking diamond studs */}
          {[-90, 90].map((deg) => {
            const [x, y] = polar(deg, 45.5);
            return <path key={deg} d={SPARKLE} fill={c2} stroke={INK} strokeWidth="1.1" transform={`translate(${x} ${y}) scale(0.85)`} />;
          })}
        </g>
      );

    case 'hearts':
      return (
        <g>
          {/* Sweet ribbon tails */}
          <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
            <path d="M41 84 L32 104 L42 100 L48 105 L50 86Z" fill={c2} />
            <path d="M59 84 L68 104 L58 100 L52 105 L50 86Z" fill={c2} />
          </g>
          {/* Scalloped paper-lace doily halo */}
          <path d={rosettePath(18, 51, 45)} transform="translate(2 2)" fill={INK} />
          <path d={rosettePath(18, 51, 45)} fill={PAPER} stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="50" r="42" fill="none" stroke={c1} strokeWidth="1.6" strokeDasharray="3 2.5" />
          {/* Alternating twin-ink hand-drawn hearts around the doily */}
          {ring(10, 44, (x, y, a, i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${a + 180}) scale(${i % 2 === 0 ? 1.0 : 0.82})`}>
              <path d={HEART} fill={i % 2 === 0 ? c1 : c2} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
              <circle cx="-2.1" cy="2.6" r="1" fill={PAPER} opacity="0.8" />
            </g>
          ))}
        </g>
      );

    default:
      return null;
  }
}

/**
 * Optional foreground crest layer rendered crisply on top of the portrait rim
 * (kept purely decorative with pointer-events-none).
 */
export function FrameArtFront({ frame, c1, c2 }: { frame: string; c1: string; c2: string }) {
  switch (frame) {
    case 'postmark':
      return (
        <g transform="translate(80 78) rotate(-14)">
          <rect x="-11" y="-6.5" width="22" height="13" rx="2.5" fill={c2} stroke={INK} strokeWidth="1.6" />
          <line x1="-6.5" y1="-1.5" x2="6.5" y2="-1.5" stroke={PAPER} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="-4.5" y1="2.2" x2="4.5" y2="2.2" stroke={PAPER} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );

    case 'stamp':
      return (
        <g transform="translate(80 18) rotate(8)">
          <rect x="-9" y="-6.5" width="18" height="13" rx="2" fill={c2} stroke={INK} strokeWidth="1.5" />
          <path d={SPARKLE} fill={PAPER} stroke={INK} strokeWidth="0.9" transform="scale(0.85)" />
        </g>
      );

    case 'typewriter':
      return (
        <g transform="translate(50 88)">
          <rect x="-16" y="-4.5" width="32" height="9" rx="4.5" fill={c2} stroke={INK} strokeWidth="1.7" />
          <line x1="-9" y1="0" x2="9" y2="0" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );

    case 'wax-seal':
      return (
        <g>
          <circle cx="50" cy="87.5" r="5" fill={c1} stroke={INK} strokeWidth="1.6" />
          <circle cx="48.5" cy="86" r="1.4" fill={PAPER} opacity="0.8" />
        </g>
      );

    case 'laurel':
      return (
        <g>
          {/* Crown diamond at 12 o'clock */}
          <path d={SPARKLE} fill={c2} stroke={INK} strokeWidth="1.4" transform="translate(50 6.5) scale(1.25)" />
          {/* Folded printed bow at 6 o'clock */}
          <g transform="translate(50 88)" stroke={INK} strokeWidth="1.7" strokeLinejoin="round">
            <path d="M0 0 L-14 -5 L-11 6 Z" fill={c2} />
            <path d="M0 0 L14 -5 L11 6 Z" fill={c2} />
            <circle r="3.6" fill={c1} />
          </g>
        </g>
      );

    case 'tile-rack':
      return (
        <g transform="translate(50 8) rotate(-6)">
          <rect x="-8" y="-8" width="16" height="16" rx="3" transform="translate(1.5 1.8)" fill={INK} />
          <rect x="-8.5" y="-8.5" width="17" height="17" rx="3" fill={c1} stroke={INK} strokeWidth="1.7" />
          <path d="M-4.5 -3.5 L-2.4 4 L0 -1 L2.4 4 L4.5 -3.5" fill="none" stroke={PAPER} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );

    case 'comic-pow':
      return (
        <g>
          <path d={SPARKLE} fill={c2} stroke={INK} strokeWidth="1.3" transform="translate(84 16) scale(1.35)" />
          <path d={SPARKLE} fill={c1} stroke={INK} strokeWidth="1.2" transform="translate(16 82) scale(0.95)" />
        </g>
      );

    case 'celestial':
      return (
        <g transform="translate(82 18)">
          {/* Ornate 8-point Almanac North Star */}
          <path d={starPath(4, 11.5, 3.4, undefined, 0, 0)} fill={c2} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d={starPath(4, 6.2, 2.1, undefined, 0, 0)} transform="rotate(45)" fill={PAPER} stroke={INK} strokeWidth="1.1" />
        </g>
      );

    case 'vinyl':
      return (
        <g>
          {/* Turntable tonearm resting on the right rim */}
          <circle cx="88" cy="18" r="6" fill={c2} stroke={INK} strokeWidth="1.8" />
          <circle cx="88" cy="18" r="2" fill={PAPER} stroke={INK} strokeWidth="1" />
          <path d="M88 24 L89 56 L82 68" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M88 24 L89 56 L82 68" fill="none" stroke={PAPER} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          <g transform="translate(81 69) rotate(28)">
            <rect x="-3.5" y="-5" width="7" height="10" rx="1.5" fill={c2} stroke={INK} strokeWidth="1.5" />
          </g>
        </g>
      );

    case 'ticket':
      return (
        <g transform="translate(50 88)">
          <path d="M-23 -4.5 Q0 2 23 -4.5 L20 6.5 Q0 12 -20 6.5 Z" fill={c2} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="-11" cy="1.8" r="1.8" fill={INK} />
          <path d={SPARKLE} fill={PAPER} stroke={INK} strokeWidth="1" transform="translate(0 2.5) scale(0.75)" />
          <circle cx="11" cy="1.8" r="1.8" fill={INK} />
        </g>
      );

    case 'botanical':
      return (
        <g transform="translate(18 80)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-6" rx="4.2" ry="5.6" fill={c1} stroke={INK} strokeWidth="1.4" transform={`rotate(${a})`} />
          ))}
          <circle r="3.8" fill={c2} stroke={INK} strokeWidth="1.3" />
        </g>
      );

    case 'ribbon-award':
      return (
        <g transform="translate(50 88)">
          <circle r="6.5" fill={c2} stroke={INK} strokeWidth="1.7" />
          <path d={SPARKLE} fill={PAPER} stroke={INK} strokeWidth="0.9" transform="scale(0.85)" />
        </g>
      );

    case 'collage':
      return (
        <g>
          {/* Washi masking tape across top-left & bottom-right */}
          <g transform="translate(20 18) rotate(-36)">
            <path d="M-15 -5.5 L15 -5.5 L13.5 -2 L15.5 1.5 L14 5.5 L-14.5 5.5 L-13 1.5 L-15.5 -2 Z" fill={c2} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" opacity="0.95" />
            <line x1="-10" y1="-1.5" x2="10" y2="-1.5" stroke={PAPER} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.7" />
          </g>
          <g transform="translate(80 82) rotate(-36)">
            <path d="M-15 -5.5 L15 -5.5 L13.5 -2 L15.5 1.5 L14 5.5 L-14.5 5.5 L-13 1.5 L-15.5 -2 Z" fill={c2} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" opacity="0.95" />
            <line x1="-10" y1="1.5" x2="10" y2="1.5" stroke={PAPER} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.7" />
          </g>
        </g>
      );

    case 'champion':
      return (
        <g>
          {/* Iconic 3-peak Press Crown seated proudly at 12 o'clock */}
          <g transform="translate(50 7)">
            <path
              d="M-17 10 L-20 -7 L-8 1 L0 -12 L8 1 L20 -7 L17 10 Z"
              fill={c1}
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <rect x="-17" y="6.5" width="34" height="5.5" rx="1.8" fill={c2} stroke={INK} strokeWidth="1.7" />
            <circle cx="-20" cy="-8.5" r="2.6" fill={c2} stroke={INK} strokeWidth="1.4" />
            <circle cx="0" cy="-13.5" r="3.2" fill={c2} stroke={INK} strokeWidth="1.4" />
            <circle cx="20" cy="-8.5" r="2.6" fill={c2} stroke={INK} strokeWidth="1.4" />
            <circle cx="0" cy="9.2" r="1.7" fill={PAPER} />
          </g>
          {/* Bottom medallion star */}
          <path d={SPARKLE} fill={c1} stroke={INK} strokeWidth="1.4" transform="translate(50 90.5) scale(1.25)" />
        </g>
      );

    case 'hearts':
      return (
        <g>
          <g transform="translate(18 76) rotate(-18) scale(1.35)">
            <path d={HEART} fill={c1} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="-2.1" cy="2.6" r="1.1" fill={PAPER} opacity="0.85" />
          </g>
          <g transform="translate(27 82) rotate(14) scale(0.95)">
            <path d={HEART} fill={c2} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          </g>
          <path d={SPARKLE} fill={c2} stroke={INK} strokeWidth="1.2" transform="translate(83 18) scale(1.1)" />
        </g>
      );

    default:
      return null;
  }
}
