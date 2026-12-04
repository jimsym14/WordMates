'use client';

import { useId, type JSX } from 'react';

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

/** Circular arc path from `startDeg` to `endDeg` (0° = 12 o'clock, clockwise). */
function arcPath(r: number, startDeg: number, endDeg: number, cx = 50, cy = 50): string {
  const [x0, y0] = polar(startDeg, r, cx, cy);
  const [x1, y1] = polar(endDeg, r, cx, cy);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  const sweep = endDeg >= startDeg ? 1 : 0;
  return `M${x0} ${y0} A${r} ${r} 0 ${largeArc} ${sweep} ${x1} ${y1}`;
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
  const uid = useId().replace(/:/g, '');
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

    case 'aero':
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-aero-ring`} x1="12%" y1="6%" x2="88%" y2="94%">
              <stop offset="0%" stopColor={c1} />
              <stop offset="52%" stopColor={c2} />
              <stop offset="100%" stopColor={c1} />
            </linearGradient>
            <linearGradient id={`${uid}-aero-glass`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
              <stop offset="55%" stopColor="#ffffff" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Translucent aqua/glass atmospheric outer halo */}
          <circle cx="50" cy="50" r="51" fill={c2} opacity="0.24" />
          {/* Sculpted convex glass bezel body */}
          <circle cx="50" cy="50" r="48" fill={`url(#${uid}-aero-ring)`} stroke={INK} strokeWidth="1.7" />
          {/* Upper-hemisphere Frutiger Aero liquid-glass horizon sheen */}
          <path d="M5.5 48 A44.5 44.5 0 0 1 94.5 48 C79 34 21 34 5.5 48 Z" fill={`url(#${uid}-aero-glass)`} />
          {/* Inner refracted rim highlight & lower bounce-light */}
          <circle cx="50" cy="50" r="42.4" fill="none" stroke="#ffffff" strokeWidth="1.8" opacity="0.65" />
          <path d={arcPath(44.2, 130, 230)} fill="none" stroke={c2} strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
          <path d={arcPath(44.2, 145, 215)} fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.72" />
          {/* Inner glass groove */}
          <circle cx="50" cy="50" r="39" fill={PAPER} stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'win98':
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-w98-bar`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
          </defs>
          {/* Razor-sharp 0px square Windows 98 drop shadow & battleship-grey chrome */}
          <rect x="6" y="6" width="91" height="91" fill="#000000" opacity="0.85" />
          <rect x="3.5" y="3.5" width="91" height="91" fill="#C0C0C0" stroke="#000000" strokeWidth="1.8" />
          {/* Iconic 3D outset highlight (top/left white, bottom/right dark grey) */}
          <path d="M5.5 92.5 V5.5 H92.5" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M92.5 5.5 V92.5 H5.5" fill="none" stroke="#808080" strokeWidth="2" />
          {/* Classic navy-to-teal gradient titlebar */}
          <rect x="7" y="7" width="84" height="14.5" fill={`url(#${uid}-w98-bar)`} />
          {/* Sunken grey interior frame */}
          <rect x="7.5" y="23.5" width="83" height="67" fill="#DFDFDF" stroke="#808080" strokeWidth="1.2" />
          <circle cx="50" cy="54" r="37" fill={PAPER} stroke={c2} strokeWidth="1.8" />
        </g>
      );

    case 'luna':
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-luna-chrome`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#6BB0FF" />
              <stop offset="18%" stopColor={c1} />
              <stop offset="85%" stopColor={c1} />
              <stop offset="100%" stopColor={INK} />
            </linearGradient>
            <linearGradient id={`${uid}-luna-bar`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
              <stop offset="28%" stopColor={c1} stopOpacity="0" />
              <stop offset="100%" stopColor={INK} stopOpacity="0.28" />
            </linearGradient>
          </defs>
          {/* Sculpted 2001 Windows XP drop shadow */}
          <rect x="6.5" y="5.5" width="90" height="92" rx="10" fill={INK} opacity="0.82" />
          {/* Outer royal-blue XP Luna sculpted window frame */}
          <rect x="4" y="3" width="92" height="93" rx="10" fill={`url(#${uid}-luna-chrome)`} stroke={INK} strokeWidth="1.8" />
          {/* Warm #ECE9D8 XP dialog interior */}
          <rect x="8.5" y="22" width="83" height="69.5" rx="4.5" fill="#ECE9D8" stroke="#FFFFFF" strokeWidth="1.2" />
          {/* Glossy curved Luna titlebar overlay + specular strip */}
          <path d="M4 13 Q4 3 14 3 H86 Q96 3 96 13 V22.5 H4 Z" fill={c1} stroke={INK} strokeWidth="1.8" />
          <path d="M4 13 Q4 3 14 3 H86 Q96 3 96 13 V22.5 H4 Z" fill={`url(#${uid}-luna-bar)`} />
          <line x1="12" y1="6.4" x2="88" y2="6.4" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.78" />
          {/* Bliss meadow ring framing the portrait */}
          <circle cx="50" cy="54" r="38" fill={PAPER} stroke={c2} strokeWidth="2" />
        </g>
      );

    case 'vista':
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-vista-ring`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0D1D2B" />
              <stop offset="48%" stopColor="#1B3A4E" />
              <stop offset="100%" stopColor="#07121A" />
            </linearGradient>
            <linearGradient id={`${uid}-vista-aur`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={c1} />
              <stop offset="55%" stopColor={c2} />
              <stop offset="100%" stopColor={c1} />
            </linearGradient>
            <linearGradient id={`${uid}-vista-shine`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.62" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.14" />
              <stop offset="51%" stopColor="#000000" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Soft aurora outer glow */}
          <circle cx="50" cy="50" r="51" fill={c1} opacity="0.22" />
          {/* Smoky obsidian Aero Glass bezel */}
          <circle cx="50" cy="50" r="48.2" fill={`url(#${uid}-vista-ring)`} stroke="#7AE8FF" strokeWidth="1.5" />
          {/* Luminous Aurora Borealis crescent hugging lower bezel */}
          <path d={arcPath(43.5, 115, 245)} fill="none" stroke={`url(#${uid}-vista-aur)`} strokeWidth="5.2" strokeLinecap="round" opacity="0.9" />
          {/* Crisp 50% glass horizon reflection */}
          <path d="M5 49 A45 45 0 0 1 95 49 Z" fill={`url(#${uid}-vista-shine)`} />
          {/* Inner icy glass rim */}
          <circle cx="50" cy="50" r="39.2" fill={PAPER} stroke="#A8F0FF" strokeWidth="1.4" />
        </g>
      );

    case 'win7':
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-w7-glass`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={c1} />
              <stop offset="52%" stopColor={c2} />
              <stop offset="100%" stopColor={c1} />
            </linearGradient>
          </defs>
          {/* Soft sky-glass luminous drop glow */}
          <rect x="4" y="4" width="92" height="92" rx="15" fill={c2} opacity="0.25" />
          {/* Rounded crystal Windows 7 Aero Glass window bezel */}
          <rect x="4.5" y="4.5" width="91" height="91" rx="14" fill={`url(#${uid}-w7-glass)`} stroke={INK} strokeWidth="1.6" />
          {/* Signature 45° diagonal frosted Aero Glass reflection bands */}
          <path d="M18 5.5 H42 L14 94.5 H5.5 V54 Z" fill="#FFFFFF" opacity="0.34" />
          <path d="M50 5.5 H62 L32 94.5 H20 Z" fill="#FFFFFF" opacity="0.2" />
          {/* Double white crystal specular inner border */}
          <rect x="7" y="7" width="86" height="86" rx="11.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" opacity="0.82" />
          <circle cx="50" cy="52" r="38.5" fill={PAPER} stroke="#FFFFFF" strokeWidth="1.6" />
        </g>
      );

    case 'heian':
      return (
        <g>
          {/* Kasane no Irome: staggered concentric court-silk collar layers */}
          <circle cx="52.2" cy="51.6" r="48.5" fill={c1} stroke={INK} strokeWidth="1.8" />
          <circle cx="48.6" cy="48.6" r="45.8" fill={c2} stroke={INK} strokeWidth="1.6" />
          <circle cx="50.4" cy="50.2" r="42.8" fill={PAPER} stroke={INK} strokeWidth="1.5" />
          {/* Subtle silk-collar layered fold arcs (jūnihitoe sleeve overlap) */}
          <path d="M12 31 C20 15 36 7 53 7.5" fill="none" stroke={PAPER} strokeWidth="2" strokeLinecap="round" opacity="0.65" />
          <path d="M88 69 C80 85 64 93 47 92.5" fill="none" stroke={c1} strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
          {/* Kinpaku gold-thread dashed inner piping */}
          <circle cx="50" cy="50" r="39.8" fill="none" stroke={c2} strokeWidth="1.7" strokeDasharray="4.5 3" />
          {/* Delicate diagonal silk-fold notches at 10 & 4 o'clock */}
          <path d="M11 35 L18 39 L14 45" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
          <path d="M89 65 L82 61 L86 55" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
        </g>
      );

    case 'samurai': {
      // Authentic Mokko-gata (4-lobed forged iron Tsuba sword guard) silhouette
      const tsuba =
        'M50 3.5 C57 3.5 60 6.5 67 6 C80 5 95 20 94 33 C93.5 40 96.5 43 96.5 50 C96.5 57 93.5 60 94 67 C95 80 80 95 67 94 C60 93.5 57 96.5 50 96.5 C43 96.5 40 93.5 33 94 C20 95 5 80 6 67 C6.5 60 3.5 57 3.5 50 C3.5 43 6.5 40 6 33 C5 20 20 5 33 6 C40 6.5 43 3.5 50 3.5 Z';
      return (
        <g>
          {/* Heavy forged iron shadow */}
          <path d={tsuba} transform="translate(2.2 2.4)" fill={INK} />
          {/* Dark forged iron Tsuba body */}
          <path d={tsuba} fill={INK} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          {/* Raised outer forged patinated rim */}
          <path d={tsuba} transform="translate(50 50) scale(0.92) translate(-50 -50)" fill="none" stroke={c1} strokeWidth="2.4" opacity="0.88" />
          {/* Inner hammered collar ring */}
          <circle cx="50" cy="50" r="39.5" fill="none" stroke={c2} strokeWidth="1.8" />
          {/* Openwork Sukashi crescent cutouts on left & right iron flanks */}
          <path d="M12.5 36.5 A17 17 0 0 0 12.5 63.5 A12.5 12.5 0 0 1 12.5 36.5 Z" fill={PAPER} stroke={c2} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M87.5 36.5 A17 17 0 0 1 87.5 63.5 A12.5 12.5 0 0 0 87.5 36.5 Z" fill={PAPER} stroke={c2} strokeWidth="1.2" strokeLinejoin="round" />
          {/* Subtle forged iron sheen at upper-left lobe */}
          <path d="M19 20 C24 14 31 11 38 11" fill="none" stroke={PAPER} strokeWidth="1.6" strokeLinecap="round" opacity="0.42" />
        </g>
      );
    }

    case 'matrix':
      return (
        <g>
          {/* Dark CRT terminal ring housing */}
          <circle cx="50" cy="50" r="47.5" fill={INK} stroke={c1} strokeWidth="1.4" />
          {/* Subtle phosphor scan-track band */}
          <circle cx="50" cy="50" r="43" fill="none" stroke={c1} strokeWidth="4.5" opacity="0.22" />
          {/* Broken outer telemetry data arcs */}
          <circle cx="50" cy="50" r="49.5" fill="none" stroke={c1} strokeWidth="1.2" strokeDasharray="14 7 4 7" opacity="0.8" />
          {/* 36 precision radial telemetry ticks */}
          {ring(36, 43.2, (x, y, a, i) => {
            const major = i % 9 === 0;
            const med = i % 3 === 0;
            const len = major ? 3.2 : med ? 2.2 : 1.2;
            return (
              <line
                key={i}
                x1={x}
                y1={y - len}
                x2={x}
                y2={y + len}
                stroke={major ? c2 : c1}
                strokeWidth={major ? 1.8 : 1.1}
                opacity={med ? 0.95 : 0.5}
                transform={`rotate(${a} ${x} ${y})`}
              />
            );
          })}
          {/* Staggered vertical phosphor data-rain pips along outer flanks */}
          {[
            { x: 1.5, ys: [24, 30, 36, 42], head: 42 },
            { x: 5, ys: [58, 64, 70], head: 70 },
            { x: 95, ys: [28, 34, 40], head: 40 },
            { x: 98.5, ys: [56, 62, 68, 74], head: 74 },
          ].map((col, ci) => (
            <g key={ci}>
              {col.ys.map((y, yi) => (
                <rect
                  key={y}
                  x={col.x - 1}
                  y={y}
                  width="2"
                  height="3.4"
                  rx="0.6"
                  fill={y === col.head ? c2 : c1}
                  opacity={0.35 + (yi / col.ys.length) * 0.65}
                />
              ))}
            </g>
          ))}
        </g>
      );

    case 'royal':
      return (
        <g>
          {/* Ornate heraldic gold scroll flourishes at 4 & 8 o'clock */}
          <g fill="none" strokeLinecap="round">
            <path d="M18 74 C7 78 5 91 15 95 C23 98 29 90 25 84" stroke={INK} strokeWidth="4.2" />
            <path d="M18 74 C7 78 5 91 15 95 C23 98 29 90 25 84" stroke={c2} strokeWidth="2.2" />
            <path d="M82 74 C93 78 95 91 85 95 C77 98 71 90 75 84" stroke={INK} strokeWidth="4.2" />
            <path d="M82 74 C93 78 95 91 85 95 C77 98 71 90 75 84" stroke={c2} strokeWidth="2.2" />
          </g>
          {/* Scalloped velvet cushion shadow */}
          <path d={rosettePath(16, 51.5, 45.8)} transform="translate(2 2.2)" fill={INK} />
          {/* Scalloped imperial velvet cushion ring */}
          <path d={rosettePath(16, 51.5, 45.8)} fill={c1} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Subtle velvet inner quilt ring */}
          <circle cx="50" cy="50" r="45.2" fill="none" stroke={INK} strokeWidth="1" opacity="0.38" />
          {/* Beaded gold-bullion pearl ring */}
          {ring(24, 42.2, (x, y, _a, i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="2.35" fill={c2} stroke={INK} strokeWidth="1.05" />
              <circle cx={x - 0.65} cy={y - 0.65} r="0.65" fill={PAPER} opacity="0.85" />
            </g>
          ))}
        </g>
      );

    case 'neumorph':
      return (
        <g>
          {/* Soft ambient bottom-right shadow & top-left highlight lift */}
          <circle cx="52.6" cy="52.8" r="47.5" fill={INK} opacity="0.2" />
          <circle cx="48" cy="48" r="47.5" fill="#ffffff" opacity="0.6" />
          {/* Matte architectural soft-clay housing */}
          <circle cx="50" cy="50" r="48" fill={PAPER} stroke={INK} strokeOpacity="0.26" strokeWidth="1.4" />
          {/* Subtle tinted clay mid-band */}
          <circle cx="50" cy="50" r="43.8" fill="none" stroke={c1} strokeWidth="4.6" opacity="0.16" />
          {/* Opposing extruded bevel highlight (top-left) & shadow (bottom-right) */}
          <path d={arcPath(45.5, -130, 40)} fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" opacity="0.88" />
          <path d={arcPath(45.5, 50, 220)} fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" opacity="0.18" />
          {/* Debossed inner groove (inverted bevel lighting) */}
          <circle cx="50" cy="50" r="40.2" fill="none" stroke={INK} strokeOpacity="0.14" strokeWidth="2" />
          <path d={arcPath(40.2, -130, 40)} fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" opacity="0.22" />
          <path d={arcPath(40.2, 50, 220)} fill="none" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" opacity="0.82" />
        </g>
      );

    case 'vectordelia':
      return (
        <g>
          {/* Dynamic sweeping Frutiger Metro S-curve vector tendrils (left & right) */}
          <path
            d="M35 8 C12 10 -1 30 4 52 C7 67 2 79 12 88 C6 76 14 66 13 51 C11 33 21 17 39 14 Z"
            fill={c1}
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M65 92 C88 90 101 70 96 48 C93 33 98 21 88 12 C94 24 86 34 87 49 C89 67 79 83 61 86 Z"
            fill={c2}
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Secondary tapering graphic accent ribbons */}
          <path d="M16 14 C28 3 49 1 66 8 C48 7 31 11 21 20 Z" fill={c2} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M84 86 C72 97 51 99 34 92 C52 93 69 89 79 80 Z" fill={c1} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Crisp core vector ring */}
          <circle cx="50" cy="50" r="42.8" fill={PAPER} stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="50" r="40.2" fill="none" stroke={c1} strokeWidth="2.6" />
          {/* Layered concentric pop circles at top-left & bottom-right */}
          <g transform="translate(15 22)">
            <circle r="7.5" fill={c2} stroke={INK} strokeWidth="1.4" />
            <circle r="4.5" fill={PAPER} stroke={INK} strokeWidth="1.1" />
            <circle r="2" fill={c1} />
          </g>
          <g transform="translate(85 78)">
            <circle r="6.8" fill={c1} stroke={INK} strokeWidth="1.4" />
            <circle r="3.8" fill={PAPER} stroke={INK} strokeWidth="1.1" />
            <circle r="1.6" fill={c2} />
          </g>
        </g>
      );

    case 'morute':
      return (
        <g>
          {/* Delicate Victorian eyelet-lace scalloped doily silhouette */}
          <path d={rosettePath(20, 52.5, 45.8)} transform="translate(1.5 1.8)" fill={INK} opacity="0.28" />
          <path d={rosettePath(20, 52.5, 45.8)} fill={PAPER} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          {/* Soft antique blush inner lace ring */}
          <circle cx="50" cy="50" r="45.8" fill={c1} opacity="0.34" />
          <circle cx="50" cy="50" r="44.2" fill="none" stroke={INK} strokeWidth="1.1" opacity="0.55" />
          {/* Pierced crochet eyelet holes around every scallop */}
          {ring(20, 47.6, (x, y, _a, i) => (
            <circle key={i} cx={x} cy={y} r={i % 2 === 0 ? 1.55 : 1.05} fill={PAPER} stroke={INK} strokeWidth="0.95" />
          ), 9)}
          {/* Antique dotted filigree inner bezel */}
          <circle cx="50" cy="50" r="41.4" fill="none" stroke={INK} strokeWidth="1.5" strokeDasharray="1.4 3.1" strokeLinecap="round" />
          <circle cx="50" cy="50" r="39.2" fill="none" stroke={c1} strokeWidth="1.6" />
        </g>
      );

    case 'softclub':
      return (
        <g>
          {/* Frosted translucent Soft Club 99 atmospheric halo */}
          <circle cx="50" cy="50" r="45.5" fill={c1} opacity="0.14" />
          {/* Subtle frosted crescent sheen sweeping the upper-left */}
          <path d="M12 36 A41 41 0 0 1 82 22 A48 48 0 0 0 12 36 Z" fill={PAPER} opacity="0.7" />
          {/* Intersecting offset technical rings (solid c1 + fine dashed c2) */}
          <circle cx="48.2" cy="48.6" r="45.4" fill="none" stroke={c1} strokeWidth="2.1" />
          <circle cx="52.2" cy="51.6" r="46.2" fill="none" stroke={c2} strokeWidth="1.5" strokeDasharray="4.5 3.5" />
          {/* Clean hairline Swiss datum ring */}
          <circle cx="50" cy="50" r="40.2" fill="none" stroke={INK} strokeWidth="1.1" opacity="0.65" />
          {/* Subtle transit arc accent at lower-left */}
          <path d={arcPath(48.8, 195, 255)} fill="none" stroke={INK} strokeWidth="1.3" strokeLinecap="round" opacity="0.55" />
        </g>
      );

    case 'weirdcore':
      return (
        <g>
          {/* Off-kilter outer monochrome architectural portal arch */}
          <g transform="rotate(3.5 50 50)">
            <path d="M9 92 V46 A41 41 0 0 1 91 46 V92 Z" transform="translate(2.2 2.4)" fill={INK} />
            <path d="M9 92 V46 A41 41 0 0 1 91 46 V92 Z" fill={PAPER} stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          </g>
          {/* Counter-tilted nested liminal portal arch in c1 */}
          <g transform="rotate(-2.8 50 50)">
            <path d="M14 88 V47 A36 36 0 0 1 86 47 V88 Z" fill={c1} stroke={INK} strokeWidth="1.7" strokeLinejoin="round" />
            {/* Checkered liminal threshold strip along the base */}
            {Array.from({ length: 12 }, (_, i) => (
              <rect
                key={i}
                x={14 + i * 6}
                y={82.5}
                width="6"
                height="5.5"
                fill={i % 2 === 0 ? INK : PAPER}
                stroke={INK}
                strokeWidth="0.7"
              />
            ))}
          </g>
          {/* Crisp horizontal static/echo slices on outer flanks */}
          <line x1="2" y1="36" x2="11" y2="36" stroke={c2} strokeWidth="1.8" />
          <line x1="89" y1="62" x2="98" y2="62" stroke={c2} strokeWidth="1.8" />
          <circle cx="50" cy="50" r="39" fill="none" stroke={INK} strokeWidth="1.3" strokeDasharray="6 3" />
        </g>
      );

    case 'vaporwave':
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-vapor-sun`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={c1} />
              <stop offset="100%" stopColor={c2} />
            </linearGradient>
            <clipPath id={`${uid}-vapor-clip`}>
              {/* Retro horizontal sunset slice bands */}
              <rect x="0" y="0" width="100" height="19" />
              <rect x="0" y="21.2" width="100" height="8" />
              <rect x="0" y="31.8" width="100" height="6.2" />
              <rect x="0" y="40.8" width="100" height="5" />
            </clipPath>
          </defs>
          {/* Sliced retro sunset semicircle crowning the portrait */}
          <g clipPath={`url(#${uid}-vapor-clip)`}>
            <circle cx="50" cy="48" r="46" fill={`url(#${uid}-vapor-sun)`} stroke={INK} strokeWidth="1.8" />
          </g>
          {/* Perspective Mallsoft floor grid at the base */}
          <path d="M16 82 H84 L92 95 H8 Z" fill={c1} opacity="0.25" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          <g stroke={c2} strokeWidth="1.15" opacity="0.9">
            <line x1="12" y1="88.5" x2="88" y2="88.5" />
            <line x1="28" y1="82" x2="22" y2="95" />
            <line x1="42" y1="82" x2="39" y2="95" />
            <line x1="58" y1="82" x2="61" y2="95" />
            <line x1="72" y1="82" x2="78" y2="95" />
          </g>
          {/* Classical fluted Ionic-column side pilasters (left & right) */}
          {[4.5, 84.5].map((x, side) => (
            <g key={side} stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
              {/* Fluted marble shaft */}
              <rect x={x} y="27" width="11" height="58" fill={PAPER} />
              <line x1={x + 3.6} y1="29" x2={x + 3.6} y2="83" stroke={c1} strokeWidth="1.2" opacity="0.7" />
              <line x1={x + 7.4} y1="29" x2={x + 7.4} y2="83" stroke={c2} strokeWidth="1.2" opacity="0.7" />
              {/* Stepped plinth base */}
              <rect x={x - 1.5} y="84" width="14" height="4.5" rx="0.8" fill={PAPER} />
              <rect x={x - 2.5} y="88.5" width="16" height="4" rx="0.8" fill={c2} />
            </g>
          ))}
        </g>
      );

    case 'cyberpunk': {
      const oct = 'M30 4 H70 L96 30 V70 L70 96 H30 L4 70 V30 Z';
      const octIn = 'M33 9.5 H67 L90.5 33 V67 L67 90.5 H33 L9.5 67 V33 Z';
      return (
        <g>
          {/* Chamfered octagonal tactical visor armor shell */}
          <path d={oct} transform="translate(2 2.2)" fill={INK} opacity="0.55" />
          <path d={oct} fill={INK} stroke={c1} strokeWidth="1.6" strokeLinejoin="miter" />
          <path d={octIn} fill="none" stroke={c2} strokeWidth="1.2" opacity="0.65" />
          {/* Crisp notched armor corner tabs */}
          <path d="M26 2 H38 L35 6.5 H28 Z" fill={c1} />
          <path d="M74 2 H62 L65 6.5 H72 Z" fill={c1} />
          <path d="M26 98 H38 L35 93.5 H28 Z" fill={c2} />
          <path d="M74 98 H62 L65 93.5 H72 Z" fill={c2} />
          {/* Angled neon HUD telemetry bars along upper-left & upper-right chamfers */}
          <g strokeLinecap="butt">
            <line x1="11" y1="26" x2="18" y2="19" stroke={c1} strokeWidth="3" />
            <line x1="20.5" y1="16.5" x2="25.5" y2="11.5" stroke={c2} strokeWidth="3" />
            <line x1="89" y1="26" x2="82" y2="19" stroke={c1} strokeWidth="3" />
            <line x1="79.5" y1="16.5" x2="74.5" y2="11.5" stroke={c2} strokeWidth="3" />
          </g>
          {/* Recessed inner HUD ring */}
          <circle cx="50" cy="50" r="39.5" fill="none" stroke={c1} strokeWidth="1.5" strokeDasharray="12 4 3 4" />
        </g>
      );
    }

    case 'nihon':
      return (
        <g>
          {/* Traditional Washi disc */}
          <circle cx="50" cy="50" r="49" fill={PAPER} stroke={INK} strokeWidth="1.4" />
          {/* Geometric Asanoha (hemp-leaf) star-ring border around r = 40..49 */}
          {ring(12, 44.5, (x, y, deg, i) => (
            <g key={i} transform={`translate(${x} ${y}) rotate(${deg})`}>
              <polygon points="0,-4.4 4.2,0 0,4.4 -4.2,0" fill="none" stroke={c2} strokeWidth="0.95" opacity="0.65" />
              <line x1="0" y1="-4.4" x2="0" y2="4.4" stroke={INK} strokeWidth="0.7" opacity="0.45" />
              <line x1="-4.2" y1="0" x2="4.2" y2="0" stroke={INK} strokeWidth="0.7" opacity="0.45" />
            </g>
          ))}
          {/* Sumi-e tapered Ensō brush-stroke circle in c1 */}
          <path
            d="M72 15.5 C54 4 28 8 15.5 24 C3.5 39.5 4.5 63.5 18 78.5 C32 94 57 96.5 75 84.5 C88.5 75.5 94 58.5 91.5 42 C89.5 55.5 82.5 70 70.5 77.5 C55 87 35 84.5 23.5 72 C12.5 60 11.5 41 21 28 C31 14.5 52 10.5 69.5 18.5 Z"
            fill={c1}
            stroke={INK}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Subtle dry-brush bristle streak trailing off the Ensō tail */}
          <path d="M74 17.5 C81 22 86.5 29 89.5 37" fill="none" stroke={c1} strokeWidth="1.4" strokeLinecap="round" strokeDasharray="4 2.5" opacity="0.75" />
        </g>
      );

    case 'y2k':
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-y2k-chrome`} x1="10%" y1="0%" x2="90%" y2="100%">
              <stop offset="0%" stopColor={PAPER} />
              <stop offset="28%" stopColor={c1} />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="74%" stopColor={c2} />
              <stop offset="100%" stopColor={PAPER} />
            </linearGradient>
          </defs>
          {/* Tilted sweeping elliptical liquid-chrome orbit (wings soaring behind portrait) */}
          <g transform="rotate(-26 50 50)">
            <ellipse cx="50" cy="50" rx="57" ry="19" fill="none" stroke={INK} strokeWidth="6.4" />
            <ellipse cx="50" cy="50" rx="57" ry="19" fill="none" stroke={`url(#${uid}-y2k-chrome)`} strokeWidth="3.8" />
            <ellipse cx="50" cy="50" rx="57" ry="19" fill="none" stroke="#ffffff" strokeWidth="1" opacity="0.75" />
          </g>
          {/* Thick metallic double-bevel chrome hoop */}
          <circle cx="50" cy="50" r="47.5" fill={`url(#${uid}-y2k-chrome)`} stroke={INK} strokeWidth="1.9" />
          <circle cx="50" cy="50" r="43" fill="none" stroke={INK} strokeWidth="1.5" opacity="0.65" />
          <circle cx="50" cy="50" r="40" fill={PAPER} stroke={INK} strokeWidth="1.5" />
          {/* Liquid-metal specular highlight arcs on the hoop */}
          <path d={arcPath(45.2, -55, 10)} fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
          <path d={arcPath(45.2, 125, 190)} fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" opacity="0.72" />
        </g>
      );

    case 'bauhaus':
      return (
        <g>
          {/* Structural 1920s Bauhaus compass axis hairlines */}
          <line x1="10" y1="90" x2="90" y2="10" stroke={INK} strokeWidth="1.2" opacity="0.55" />
          <line x1="50" y1="1" x2="50" y2="99" stroke={INK} strokeWidth="1.4" />
          <line x1="1" y1="50" x2="99" y2="50" stroke={INK} strokeWidth="1.4" />
          {/* Clean structural Bauhaus ring */}
          <circle cx="50" cy="50" r="45.5" fill={PAPER} stroke={INK} strokeWidth="2.4" />
          {/* Bold primary geometric quarter-circle colour blocks */}
          <path d={arcPath(42.2, -90, 0)} fill="none" stroke={c1} strokeWidth="6.4" />
          <path d={arcPath(42.2, 90, 180)} fill="none" stroke={c2} strokeWidth="6.4" />
          {/* Architectural inner structural rule */}
          <circle cx="50" cy="50" r="39" fill="none" stroke={INK} strokeWidth="1.5" />
          {/* Crisp compass balance ticks at 3 & 9 o'clock */}
          <rect x="0.5" y="47.5" width="7" height="5" fill={INK} />
          <rect x="92.5" y="47.5" width="7" height="5" fill={c1} stroke={INK} strokeWidth="1.3" />
        </g>
      );

    case 'solarpunk': {
      // Sinuous Art Nouveau conservatory leadlight arch silhouette
      const arch =
        'M50 2.5 C64 9 94 23 95 50 C95 76 76 96 50 96 C24 96 5 76 5 50 C6 23 36 9 50 2.5 Z';
      return (
        <g>
          <defs>
            <linearGradient id={`${uid}-solar-pane`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={c1} stopOpacity="0.9" />
              <stop offset="100%" stopColor={c2} stopOpacity="0.9" />
            </linearGradient>
          </defs>
          {/* Leadlight conservatory arch backing */}
          <path d={arch} transform="translate(1.8 2)" fill={INK} opacity="0.35" />
          <path d={arch} fill={PAPER} stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          {/* Luminous stained-glass botanical leaf-petal panes */}
          <path d="M50 5 C34 12 13 24 9.5 47 C18 42 26 30 33 19 C39 14 45 9 50 5 Z" fill={c1} stroke={INK} strokeWidth="1.5" />
          <path d="M50 5 C66 12 87 24 90.5 47 C82 42 74 30 67 19 C61 14 55 9 50 5 Z" fill={c2} stroke={INK} strokeWidth="1.5" />
          <path d="M9.5 52 C10 73 25 90 46 92.5 C36 82 22 71 16 55 Z" fill={c2} stroke={INK} strokeWidth="1.5" opacity="0.9" />
          <path d="M90.5 52 C90 73 75 90 54 92.5 C64 82 78 71 84 55 Z" fill={c1} stroke={INK} strokeWidth="1.5" opacity="0.9" />
          {/* Organic Art Nouveau stained-glass leadlight mullions */}
          <circle cx="50" cy="50" r="42.5" fill="none" stroke={`url(#${uid}-solar-pane)`} strokeWidth="3" />
          <circle cx="50" cy="50" r="40" fill="none" stroke={INK} strokeWidth="1.6" />
          {/* Delicate greenhouse glass sunlight gleams */}
          <path d="M20 27 C25 21 31 16 37 13" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
          <path d="M80 27 C75 21 69 16 63 13" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
        </g>
      );
    }

    case 'cassette':
      return (
        <g>
          {/* Matte industrial Dieter Rams rotary dial bezel */}
          <circle cx="50" cy="51.8" r="48.5" fill={INK} opacity="0.25" />
          <circle cx="50" cy="50" r="48.5" fill={PAPER} stroke={INK} strokeWidth="1.9" />
          {/* Precision-milled radial knurled perimeter ticks */}
          {ring(48, 46.2, (x, y, a, i) => {
            const major = i % 4 === 0;
            return (
              <line
                key={i}
                x1={x}
                y1={y - (major ? 2.2 : 1.4)}
                x2={x}
                y2={y + (major ? 2.2 : 1.4)}
                stroke={INK}
                strokeWidth={major ? 1.45 : 0.9}
                opacity={major ? 0.85 : 0.45}
                transform={`rotate(${a} ${x} ${y})`}
              />
            );
          })}
          {/* Recessed calibration track */}
          <circle cx="50" cy="50" r="41.2" fill="none" stroke={INK} strokeWidth="1.2" opacity="0.3" />
          {/* Functional calibration arc (-135° to +135°) in c1 */}
          <path d={arcPath(41.2, -135, 135)} fill="none" stroke={c1} strokeWidth="3.2" strokeLinecap="round" />
          {/* Subtle industrial base rule & micro screw dimples at 6 o'clock */}
          <line x1="39" y1="89.5" x2="61" y2="89.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
          <circle cx="34.5" cy="88" r="1.35" fill={INK} opacity="0.55" />
          <circle cx="65.5" cy="88" r="1.35" fill={INK} opacity="0.55" />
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
  const uid = useId().replace(/:/g, '');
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

    case 'aero':
      return (
        <g>
          <defs>
            <radialGradient id={`${uid}-aero-drop`} cx="32%" cy="28%" r="68%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="55%" stopColor={c2} stopOpacity="0.55" />
              <stop offset="100%" stopColor={c1} stopOpacity="0.85" />
            </radialGradient>
          </defs>
          {/* Crisp curved top-left glass specular highlight arc along the bezel */}
          <path d={arcPath(41.5, -74, 14)} fill="none" stroke="#ffffff" strokeWidth="3.1" strokeLinecap="round" opacity="0.92" />
          <path d={arcPath(41.5, 22, 34)} fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          {/* 3 translucent water-droplet bubbles near upper-right & lower-left rim */}
          {[
            { cx: 86, cy: 20, r: 5.5 },
            { cx: 93, cy: 31, r: 3.1 },
            { cx: 14.5, cy: 81, r: 4.5 },
          ].map((b, i) => (
            <g key={i}>
              <circle cx={b.cx} cy={b.cy} r={b.r} fill={`url(#${uid}-aero-drop)`} stroke={INK} strokeWidth="1.15" />
              <circle cx={b.cx - b.r * 0.34} cy={b.cy - b.r * 0.34} r={b.r * 0.28} fill="#ffffff" opacity="0.95" />
              <path
                d={arcPath(b.r * 0.68, 120, 210, b.cx, b.cy)}
                fill="none"
                stroke="#ffffff"
                strokeWidth="0.95"
                strokeLinecap="round"
                opacity="0.72"
              />
            </g>
          ))}
        </g>
      );

    case 'win98':
      return (
        <g>
          {/* Classic 4-pane 98 window icon on top-left */}
          <g transform="translate(10.5 10.5)">
            <rect x="0" y="0" width="3.5" height="3.5" fill="#C02020" />
            <rect x="4" y="0" width="3.5" height="3.5" fill="#008040" />
            <rect x="0" y="4" width="3.5" height="3.5" fill="#000080" />
            <rect x="4" y="4" width="3.5" height="3.5" fill="#E8B818" />
          </g>
          {/* Razor-sharp square beveled _ □ × caption buttons */}
          {[67, 75.5, 84].map((x) => (
            <g key={x} transform={`translate(${x} 10.5)`}>
              <rect x="-3.5" y="-3.5" width="7" height="7" fill="#C0C0C0" stroke="#000000" strokeWidth="1" />
              <path d="M-2.7 2.7 V-2.7 H2.7" fill="none" stroke="#FFFFFF" strokeWidth="0.9" />
            </g>
          ))}
          <line x1="65.2" y1="12" x2="68.8" y2="12" stroke="#000000" strokeWidth="1.2" />
          <rect x="73.8" y="8.8" width="3.4" height="3.4" fill="none" stroke="#000000" strokeWidth="1" />
          <path d="M82.4 8.9 L85.6 12.1 M85.6 8.9 L82.4 12.1" stroke="#000000" strokeWidth="1.2" />
        </g>
      );

    case 'luna':
      return (
        <g>
          {/* Classic 4-pane waving XP icon at top-left of title bar */}
          <g transform="translate(12 9.5)">
            <rect x="0" y="0.4" width="3.6" height="3.6" rx="0.6" fill="#F25022" />
            <rect x="4.2" y="0" width="3.6" height="3.6" rx="0.6" fill="#7FBA00" />
            <rect x="0" y="4.5" width="3.6" height="3.6" rx="0.6" fill="#00A4EF" />
            <rect x="4.2" y="4.2" width="3.6" height="3.6" rx="0.6" fill="#FFB900" />
          </g>
          {/* Iconic 2001 XP minimize, maximize, fiery-red close window caption pips */}
          <g transform="translate(69 13)">
            <rect x="-3.4" y="-3.4" width="6.8" height="6.8" rx="1.6" fill={c1} stroke="#FFFFFF" strokeWidth="1.1" />
            <line x1="-1.8" y1="1.3" x2="1.8" y2="1.3" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          </g>
          <g transform="translate(77.5 13)">
            <rect x="-3.4" y="-3.4" width="6.8" height="6.8" rx="1.6" fill={c1} stroke="#FFFFFF" strokeWidth="1.1" />
            <rect x="-1.7" y="-1.7" width="3.4" height="3.4" fill="none" stroke="#FFFFFF" strokeWidth="1.1" />
          </g>
          <g transform="translate(86 13)">
            <rect x="-3.4" y="-3.4" width="6.8" height="6.8" rx="1.6" fill="#E14626" stroke="#FFFFFF" strokeWidth="1.1" />
            <path d="M-1.5 -1.5 L1.5 1.5 M1.5 -1.5 L-1.5 1.5" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
          </g>
          {/* Glossy green Start orb pill accent at bottom-left */}
          <g transform="translate(17 85)">
            <rect x="-10" y="-5" width="20" height="10" rx="5" fill={c2} stroke={INK} strokeWidth="1.3" />
            <line x1="-6" y1="-2.2" x2="6" y2="-2.2" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.72" />
            <circle cx="-4.5" cy="0.3" r="1.8" fill="#FFFFFF" opacity="0.9" />
          </g>
        </g>
      );

    case 'vista':
      return (
        <g>
          {/* Crisp top-left Aero Glass specular arc */}
          <path d={arcPath(43.2, -72, 16)} fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
          {/* Glowing Vista pearl orb at bottom-left */}
          <g transform="translate(17 81)">
            <circle r="7.5" fill="#0B1E2E" stroke="#7AE8FF" strokeWidth="1.4" />
            <path d="M-5.5 -1 A5.5 5.5 0 0 1 5.5 -1 Z" fill="#FFFFFF" opacity="0.45" />
            <circle cx="0" cy="1.8" r="3" fill={c2} opacity="0.88" />
          </g>
          {/* Mini glowing ruby Vista glass close pill at top-right */}
          <g transform="translate(81 17)">
            <rect x="-6.5" y="-4" width="13" height="8" rx="2.2" fill="#D93632" stroke="#FFFFFF" strokeWidth="1" />
            <path d="M-2 -1.8 L2 1.8 M2 -1.8 L-2 1.8" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
          </g>
        </g>
      );

    case 'win7':
      return (
        <g>
          {/* Glowing Windows 7 crystal glass caption bar at top-right */}
          <g transform="translate(72 13)">
            <rect x="-13" y="-4" width="10" height="7.5" rx="1.8" fill="#FFFFFF" fillOpacity="0.38" stroke="#FFFFFF" strokeWidth="0.9" />
            <line x1="-10" y1="1.2" x2="-6" y2="1.2" stroke={INK} strokeWidth="1.1" />
            <rect x="-1.5" y="-4" width="15" height="7.5" rx="1.8" fill="#D93F36" stroke="#FFFFFF" strokeWidth="0.9" />
            <path d="M4 -1.6 L8 1.6 M8 -1.6 L4 1.6" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
          </g>
          {/* Sparkling crystal orb at bottom-left */}
          <g transform="translate(16 84)">
            <circle r="6.8" fill={c1} stroke="#FFFFFF" strokeWidth="1.4" />
            <circle cx="-2" cy="-2" r="2.2" fill="#FFFFFF" opacity="0.88" />
            <path d={arcPath(4.8, 120, 215)} fill="none" stroke={c2} strokeWidth="1.5" strokeLinecap="round" />
          </g>
        </g>
      );

    case 'heian':
      return (
        <g>
          {/* Kinpaku gold-leaf Zuiun cloud-scroll at top-left */}
          <g transform="translate(18 16) rotate(-18)">
            <path
              d="M-13 3 C-13 -2 -7 -4 -3 -1 C-1 -6 8 -6 10 -1 C15 -2 17 3 13 6 H-10 C-14 6 -15 3 -13 3 Z"
              fill={c2}
              stroke={INK}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path d="M-7 2.2 H8.5" stroke={PAPER} strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
          </g>
          {/* Kinpaku gold-leaf Zuiun cloud-scroll at bottom-right */}
          <g transform="translate(82 84) rotate(-18)">
            <path
              d="M-13 3 C-13 -2 -7 -4 -3 -1 C-1 -6 8 -6 10 -1 C15 -2 17 3 13 6 H-10 C-14 6 -15 3 -13 3 Z"
              fill={c2}
              stroke={INK}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <path d="M-7 2.2 H8.5" stroke={PAPER} strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
          </g>
          {/* Drifting Kirikane square gold-leaf flakes */}
          <rect x="78" y="14" width="3.6" height="3.6" transform="rotate(18 79.8 15.8)" fill={c2} stroke={INK} strokeWidth="0.9" />
          <rect x="85" y="23" width="2.4" height="2.4" transform="rotate(-12 86.2 24.2)" fill={c1} stroke={INK} strokeWidth="0.8" />
          <rect x="14" y="79" width="3.4" height="3.4" transform="rotate(24 15.7 80.7)" fill={c2} stroke={INK} strokeWidth="0.9" />
        </g>
      );

    case 'samurai':
      return (
        <g>
          {/* Forged Mikazuki crescent helmet crest at 12 o'clock */}
          <g transform="translate(50 9.5)">
            <path
              d="M-19 -7.5 C-11 4.5 11 4.5 19 -7.5 C12.5 7.5 -12.5 7.5 -19 -7.5 Z"
              fill={c2}
              stroke={INK}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="0" cy="2.2" r="2.7" fill={c1} stroke={INK} strokeWidth="1.3" />
          </g>
          {/* Braided Odoshi silk-cord knot ties at East, West, South cardinal notches */}
          {[
            { x: 9.5, y: 50, rot: 0 },
            { x: 90.5, y: 50, rot: 0 },
            { x: 50, y: 90.5, rot: 90 },
          ].map((k, i) => (
            <g key={i} transform={`translate(${k.x} ${k.y}) rotate(${k.rot})`}>
              <rect x="-3.4" y="-5.5" width="6.8" height="11" rx="1.6" fill={c1} stroke={INK} strokeWidth="1.4" />
              <path d="M-3 -2.2 L3 2.2 M-3 2.2 L3 -2.2" stroke={c2} strokeWidth="1.5" strokeLinecap="round" />
            </g>
          ))}
        </g>
      );

    case 'matrix':
      return (
        <g>
          {/* 4 glowing phosphor corner reticle brackets outside the portrait rim */}
          {[
            'M13 28 V13 H28',
            'M72 13 H87 V28',
            'M13 72 V87 H28',
            'M72 87 H87 V72',
          ].map((d, i) => (
            <g key={i} fill="none" strokeLinecap="square">
              <path d={d} stroke={c1} strokeWidth="4.2" opacity="0.28" />
              <path d={d} stroke={c1} strokeWidth="1.9" />
            </g>
          ))}
          {/* Precision phosphor lock-on pips at N/S/E/W */}
          <rect x="47" y="7.5" width="6" height="2.4" rx="0.6" fill={c2} stroke={INK} strokeWidth="0.7" />
          <rect x="47" y="90.1" width="6" height="2.4" rx="0.6" fill={c2} stroke={INK} strokeWidth="0.7" />
          <circle cx="13" cy="13" r="1.7" fill={c2} />
          <circle cx="87" cy="87" r="1.7" fill={c2} />
        </g>
      );

    case 'royal':
      return (
        <g>
          {/* Delicate sculpted heraldic Fleur-de-lis crest at 12 o'clock */}
          <g transform="translate(50 7.5)" stroke={INK} strokeWidth="1.4" strokeLinejoin="round">
            <path d="M0 -8.5 C2.8 -4.5 3 0.5 0 4.5 C-3 0.5 -2.8 -4.5 0 -8.5 Z" fill={c2} />
            <path d="M-1.5 3 C-5.5 -2.5 -11.5 -3 -10 2 C-9 5 -5 4.5 -3 3.5 Z" fill={c2} />
            <path d="M1.5 3 C5.5 -2.5 11.5 -3 10 2 C9 5 5 4.5 3 3.5 Z" fill={c2} />
            <rect x="-5.5" y="2.8" width="11" height="2.8" rx="1.2" fill={c1} />
          </g>
          {/* Bottom imperial jewel clasp at 6 o'clock */}
          <g transform="translate(50 90.5)">
            <polygon points="0,-5 4.6,0 0,5 -4.6,0" fill={c2} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
            <circle r="1.6" fill={c1} />
          </g>
        </g>
      );

    case 'neumorph':
      return (
        <g transform="translate(50 89.2)">
          {/* Minimal debossed dual-dot status indicator pill */}
          <rect x="-11.5" y="-4.3" width="23" height="8.6" rx="4.3" fill={PAPER} stroke={INK} strokeOpacity="0.32" strokeWidth="1.2" />
          <line x1="-8" y1="-3.1" x2="8" y2="-3.1" stroke={INK} strokeWidth="0.9" strokeLinecap="round" opacity="0.16" />
          <circle cx="-4.4" cy="0" r="2.35" fill={c1} />
          <circle cx="-5.1" cy="-0.7" r="0.7" fill="#ffffff" opacity="0.8" />
          <circle cx="4.4" cy="0" r="2.35" fill={c2} />
          <circle cx="3.7" cy="-0.7" r="0.7" fill="#ffffff" opacity="0.8" />
        </g>
      );

    case 'vectordelia':
      return (
        <g>
          {/* Crisp graphic 8-point Frutiger Metro starburst at upper-right */}
          <g transform="translate(83.5 18.5)">
            <path d={starPath(8, 8.8, 3.6, undefined, 0, 0)} fill={c2} stroke={INK} strokeWidth="1.35" strokeLinejoin="round" />
            <circle r="2.1" fill={PAPER} stroke={INK} strokeWidth="0.9" />
          </g>
          {/* Stylized flat vector blossom + popping micro-dots at lower-left */}
          <g transform="translate(17 80.5)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-4.6" rx="2.9" ry="4.1" fill={c1} stroke={INK} strokeWidth="1.25" transform={`rotate(${a})`} />
            ))}
            <circle r="2.6" fill={c2} stroke={INK} strokeWidth="1.2" />
          </g>
          <circle cx="29" cy="89" r="2" fill={c2} stroke={INK} strokeWidth="1" />
          <circle cx="9" cy="69" r="1.7" fill={c1} stroke={INK} strokeWidth="0.9" />
        </g>
      );

    case 'morute':
      return (
        <g>
          {/* Delicate silhouetted Victorian mourning-ribbon bow at 12 o'clock */}
          <g transform="translate(50 8.5)" stroke={INK} strokeWidth="1.35" strokeLinejoin="round">
            <path d="M-2 1 C-8 -5 -16 -3.5 -14 2 C-12.5 5.5 -6 4.5 -2 2 Z" fill={INK} />
            <path d="M2 1 C8 -5 16 -3.5 14 2 C12.5 5.5 6 4.5 2 2 Z" fill={INK} />
            <path d="M-3 3 L-9 9.5 L-5.5 10 L-1.5 4.2 Z" fill={c1} />
            <path d="M3 3 L9 9.5 L5.5 10 L1.5 4.2 Z" fill={c1} />
            <circle cx="0" cy="1.5" r="2.4" fill={c1} />
          </g>
          {/* Dark-edged antique cameo drop pearl at 6 o'clock */}
          <g transform="translate(50 91)">
            <circle cx="0" cy="-4.5" r="1.6" fill="none" stroke={INK} strokeWidth="1.2" />
            <path d="M0 -3 C3.6 0.2 4.4 3.4 3.4 5.8 C2.4 8 -2.4 8 -3.4 5.8 C-4.4 3.4 -3.6 0.2 0 -3 Z" fill={c2} stroke={INK} strokeWidth="1.4" />
            <ellipse cx="-1.1" cy="3.2" rx="0.9" ry="1.8" fill={PAPER} opacity="0.85" />
          </g>
        </g>
      );

    case 'softclub':
      return (
        <g>
          {/* Sleek Swiss transit 90° registration ticks */}
          {[0, 90, 180, 270].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <line x1="50" y1="0.5" x2="50" y2="10.5" stroke={INK} strokeWidth="1.3" />
              <line x1="47.2" y1="6.5" x2="52.8" y2="6.5" stroke={deg % 180 === 0 ? c1 : c2} strokeWidth="1.6" />
            </g>
          ))}
          {/* Minimal translucent frosted pill accent at upper-right */}
          <g transform="translate(82 18) rotate(45)">
            <rect x="-5.5" y="-2.2" width="11" height="4.4" rx="2.2" fill={c2} stroke={INK} strokeWidth="1.1" opacity="0.9" />
          </g>
        </g>
      );

    case 'weirdcore':
      return (
        <g>
          {/* Minimal floating surrealist diamond/eye-outline accents */}
          {[
            { x: 15, y: 20, s: 1.0 },
            { x: 85, y: 80, s: 0.92 },
          ].map((e, i) => (
            <g key={i} transform={`translate(${e.x} ${e.y}) scale(${e.s})`}>
              <path d="M-9 0 Q0 -6.5 9 0 Q0 6.5 -9 0 Z" fill={PAPER} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
              <circle r="3.1" fill={c2} stroke={INK} strokeWidth="1.1" />
              <ellipse rx="0.9" ry="2.2" fill={INK} />
            </g>
          ))}
          {/* Crisp VHS tracking ticks */}
          <g strokeLinecap="square">
            <line x1="81" y1="13" x2="92" y2="13" stroke={INK} strokeWidth="1.7" />
            <line x1="84" y1="16.5" x2="90" y2="16.5" stroke={c2} strokeWidth="1.5" />
            <line x1="8" y1="84.5" x2="18" y2="84.5" stroke={INK} strokeWidth="1.7" />
            <line x1="10" y1="88" x2="15" y2="88" stroke={c2} strokeWidth="1.5" />
          </g>
        </g>
      );

    case 'vaporwave':
      return (
        <g>
          {/* Classical Ionic volute spiral capitals crowning left & right pilasters */}
          {[10, 90].map((cx, i) => (
            <g key={i} transform={`translate(${cx} 26.5)`} stroke={INK} strokeWidth="1.35" strokeLinejoin="round">
              <rect x="-7.5" y="-3.2" width="15" height="6.4" rx="3.2" fill={PAPER} />
              <circle cx="-4.8" cy="0.2" r="2.6" fill={c2} />
              <circle cx="4.8" cy="0.2" r="2.6" fill={c2} />
              <circle cx="-4.8" cy="0.2" r="0.9" fill={INK} />
              <circle cx="4.8" cy="0.2" r="0.9" fill={INK} />
            </g>
          ))}
          {/* Clean marble diamond keystone at 12 o'clock */}
          <g transform="translate(50 7.5)">
            <polygon points="0,-4.5 5.5,0 0,4.5 -5.5,0" fill={PAPER} stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
            <circle r="1.5" fill={c1} />
          </g>
        </g>
      );

    case 'cyberpunk':
      return (
        <g>
          {/* Precision targeting crosshairs clipped neatly outside the portrait rim */}
          {[0, 90, 180, 270].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 50 50)`}>
              <line x1="50" y1="1.5" x2="50" y2="11" stroke={c2} strokeWidth="1.8" />
              <line x1="47.2" y1="8" x2="52.8" y2="8" stroke={c1} strokeWidth="1.3" />
            </g>
          ))}
          {/* Glowing top optical visor sensor bar */}
          <rect x="42" y="4.8" width="16" height="3.2" rx="1" fill={c1} stroke={INK} strokeWidth="1" />
          {/* Tiny hazard chevron cheek plates at lower-left & lower-right */}
          {[
            { x: 15.5, y: 81.5, rot: 45 },
            { x: 84.5, y: 81.5, rot: -45 },
          ].map((h, i) => (
            <g key={i} transform={`translate(${h.x} ${h.y}) rotate(${h.rot})`}>
              <rect x="-7.5" y="-2.8" width="15" height="5.6" rx="1" fill={INK} stroke={c2} strokeWidth="1" />
              <path d="M-4.5 -2 L-2 2 M-0.5 -2 L2 2 M3.5 -2 L6 2" stroke={c2} strokeWidth="1.4" />
            </g>
          ))}
        </g>
      );

    case 'nihon':
      return (
        <g>
          {/* Crisp square Hanko seal stamp tucked at the lower-right rim */}
          <g transform="translate(81.5 80.5) rotate(4)">
            <rect x="-6.5" y="-6.5" width="13" height="13" rx="1.6" fill={c2} stroke={INK} strokeWidth="1.4" />
            <rect x="-4.4" y="-4.4" width="8.8" height="8.8" rx="0.6" fill="none" stroke={PAPER} strokeWidth="1" />
            {/* Minimal seal-script geometric strokes */}
            <path d="M-2.2 -2.2 H2.2 M0 -2.2 V2.4 M-2.2 0.2 H2.2 M-2 2.4 H2" stroke={PAPER} strokeWidth="1.15" strokeLinecap="round" />
          </g>
          {/* Delicate stray Sumi-e ink-splash dot near the open Ensō tail */}
          <circle cx="84.5" cy="24" r="2.1" fill={c1} stroke={INK} strokeWidth="0.9" />
        </g>
      );

    case 'y2k':
      return (
        <g>
          {/* Sculptural liquid-chrome rim wing accent wrapping lower-right edge */}
          <path d={arcPath(42.5, 118, 178)} fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round" />
          <path d={arcPath(42.5, 118, 178)} fill="none" stroke={c2} strokeWidth="2.4" strokeLinecap="round" />
          <path d={arcPath(42.5, 126, 168)} fill="none" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" opacity="0.85" />
          {/* Two razor-sharp 4-point Y2K chrome star flares */}
          <g transform="translate(84 17)">
            <path
              d="M0 -11 C1.1 -2.4 2.4 -1.1 11 0 C2.4 1.1 1.1 2.4 0 11 C-1.1 2.4 -2.4 1.1 -11 0 C-2.4 -1.1 -1.1 -2.4 0 -11 Z"
              fill="#ffffff"
              stroke={INK}
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <circle r="1.7" fill={c1} />
          </g>
          <g transform="translate(16 82) scale(0.76)">
            <path
              d="M0 -11 C1.1 -2.4 2.4 -1.1 11 0 C2.4 1.1 1.1 2.4 0 11 C-1.1 2.4 -2.4 1.1 -11 0 C-2.4 -1.1 -1.1 -2.4 0 -11 Z"
              fill={c2}
              stroke={INK}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle r="1.8" fill={PAPER} />
          </g>
        </g>
      );

    case 'bauhaus':
      return (
        <g>
          {/* Bold Bauhaus triangle wedge at upper-right */}
          <polygon points="81,8 92,26 71,24" fill={c1} stroke={INK} strokeWidth="1.8" strokeLinejoin="miter" />
          {/* Bold Bauhaus geometric square bar at lower-left */}
          <rect x="11" y="75" width="12.5" height="12.5" fill={c2} stroke={INK} strokeWidth="1.8" />
          <circle cx="28" cy="87" r="2.6" fill={INK} />
          {/* Top compass pivot stud */}
          <circle cx="50" cy="6.2" r="3" fill={INK} />
          <circle cx="50" cy="6.2" r="1.1" fill={PAPER} />
        </g>
      );

    case 'solarpunk':
      return (
        <g>
          {/* Art Nouveau golden sunburst keystone at the arch apex (12 o'clock) */}
          <g transform="translate(50 8.5)">
            {[-54, -27, 0, 27, 54].map((a) => (
              <line key={a} x1="0" y1="-2" x2="0" y2="-8.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" transform={`rotate(${a})`} />
            ))}
            <path d="M-8.5 3.5 A8.5 8.5 0 0 1 8.5 3.5 Z" fill={c2} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="0" cy="1.8" r="2.1" fill={PAPER} stroke={INK} strokeWidth="0.9" />
          </g>
          {/* Symmetrical organic leaf-bud clasps along lower-left & lower-right rim */}
          <g transform="translate(17 79) rotate(42)">
            <path d="M0 -6.5 C3.2 -3 3.2 2.5 0 6.5 C-3.2 2.5 -3.2 -3 0 -6.5 Z" fill={c1} stroke={INK} strokeWidth="1.4" />
          </g>
          <g transform="translate(83 79) rotate(-42)">
            <path d="M0 -6.5 C3.2 -3 3.2 2.5 0 6.5 C-3.2 2.5 -3.2 -3 0 -6.5 Z" fill={c2} stroke={INK} strokeWidth="1.4" />
          </g>
        </g>
      );

    case 'cassette':
      return (
        <g>
          {/* Iconic Dieter Rams signal-orange/secondary indicator notch at 12 o'clock */}
          <g transform="translate(50 9.5)">
            <path
              d="M-3.3 -6.5 H3.3 V2.2 L0 5.5 L-3.3 2.2 Z"
              fill={c2}
              stroke={INK}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <line x1="0" y1="-4.2" x2="0" y2="1.2" stroke={PAPER} strokeWidth="1.15" strokeLinecap="round" />
          </g>
          {/* Minimal Braun rotary detent micro-dots at 9 & 3 o'clock */}
          <circle cx="9.2" cy="50" r="2.2" fill={c1} stroke={INK} strokeWidth="1.1" />
          <circle cx="90.8" cy="50" r="2.2" fill={INK} />
        </g>
      );

    default:
      return null;
  }
}
