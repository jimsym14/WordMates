'use client';

import { useEffect, useState, type CSSProperties } from 'react';

type DesertVariant = 'macho' | 'mago' | null;

function readHtmlDesertState(): { variant: DesertVariant; isDark: boolean } {
  if (typeof document === 'undefined') return { variant: null, isDark: false };
  const cl = document.documentElement.classList;
  const variant: DesertVariant = cl.contains('theme-alitomago')
    ? 'mago'
    : cl.contains('theme-alitomacho')
      ? 'macho'
      : null;
  return { variant, isDark: cl.contains('dark') };
}

interface Spark {
  id: number;
  leftPct: number;
  topPct: number;
  sizePx: number;
  durSec: number;
  delaySec: number;
  hue: 'gold' | 'magenta' | 'cyan';
}

/** Deterministic floating desert dust motes / luminous mirage sparks. */
const SPARKS: Spark[] = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  leftPct: +(((i * 41.3 + (i % 4) * 6.7) % 94) + 3).toFixed(2),
  topPct: +(14 + ((i * 29.7) % 78)).toFixed(2),
  sizePx: +(3 + (i % 4) * 1.4).toFixed(1),
  durSec: +(6.5 + (i % 6) * 1.6).toFixed(2),
  delaySec: +-((i * 1.13) % 7).toFixed(2),
  hue: i % 3 === 0 ? 'gold' : i % 3 === 1 ? 'magenta' : 'cyan',
}));

/** Reusable multi-petaled blooming Mexican cactus flower. */
function CactusFlower({
  x,
  y,
  scale = 1,
  outer,
  inner,
  center,
  glow,
  mago,
  delay = '0s',
}: {
  x: number;
  y: number;
  scale?: number;
  outer: string;
  inner: string;
  center: string;
  glow?: string;
  mago?: boolean;
  delay?: string;
}) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      className={mago ? 'alito-bloom-pulse' : 'alito-bloom-sway'}
      style={{ '--bloom-delay': delay } as CSSProperties}
    >
      {glow && <circle cx="0" cy="-2" r="17" fill={glow} opacity={mago ? 0.42 : 0.18} />}
      {/* Outer lush petals */}
      {[-62, -32, 0, 32, 62].map((deg) => (
        <ellipse
          key={`o-${deg}`}
          cx="0"
          cy="-9"
          rx="4.3"
          ry="9.5"
          transform={`rotate(${deg})`}
          fill={outer}
          stroke={mago ? '#FFF5FA' : '#3A1120'}
          strokeWidth={mago ? '0.65' : '0.8'}
          strokeOpacity={mago ? '0.65' : '0.45'}
        />
      ))}
      {/* Inner sunlit petals */}
      {[-44, -15, 15, 44].map((deg) => (
        <ellipse
          key={`i-${deg}`}
          cx="0"
          cy="-7.5"
          rx="3.1"
          ry="7.2"
          transform={`rotate(${deg})`}
          fill={inner}
        />
      ))}
      {/* Golden pollen stamen crown */}
      <circle cx="0" cy="-3.5" r="4.2" fill={center} />
      <circle cx="-1.8" cy="-4.6" r="1.1" fill="#FFFDF5" opacity="0.9" />
      <circle cx="1.6" cy="-4.2" r="0.95" fill="#FFFDF5" opacity="0.85" />
      <circle cx="0" cy="-2.2" r="0.9" fill="#FFFDF5" opacity="0.8" />
    </g>
  );
}

/**
 * Full-viewport painted Mexican desert landscape backdrop for:
 *  - `theme-alitomacho` (Alito el Macho): warm golden-hour & starlit Sierra Madre mountains,
 *    proud saguaros & prickly-pear nopales crowned with blooming cactus flowers, and soaring desert birds.
 *  - `theme-alitomago` (Alito el Mago): same Mexican desert mountain & blooming cactus world
 *    transformed with wild animated alebrije-mirage aurora skies, rotating solar mandala,
 *    bioluminescent pulsing cactus flowers, neon mountain ridge-lines, shooting stars & drifting sparks.
 *
 * Watches `<html>` classes directly so it mounts zero DOM for all other themes and activates
 * instantaneously during both normal wear and Hold-to-Try previews.
 */
export function DesertBackdrop() {
  const [state, setState] = useState<{ variant: DesertVariant; isDark: boolean }>({
    variant: null,
    isDark: false,
  });

  useEffect(() => {
    const sync = () => {
      const next = readHtmlDesertState();
      setState((prev) =>
        prev.variant === next.variant && prev.isDark === next.isDark ? prev : next
      );
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  if (!state.variant) return null;

  const mago = state.variant === 'mago';
  const dark = state.isDark;

  // Carefully balanced palettes so the art glows richly around cards while never fighting text readability.
  const pal = mago
    ? dark
      ? {
          sunCore: '#FFF4B8',
          sunMid: '#FF52C4',
          sunRing: '#2EEBFF',
          mtnFar: '#2A124D',
          mtnFarRim: '#2EEBFF',
          mtnMid: '#45135C',
          mtnMidRim: '#FF52C4',
          mtnNear: '#1E0B38',
          mtnNearRim: '#FFD036',
          dune: '#140829',
          duneHighlight: '#7E22CE',
          cactusMain: '#128C6E',
          cactusShade: '#084D4A',
          cactusRib: '#38F5C8',
          nopal: '#18A87A',
          nopalShade: '#0B5E52',
          agave: '#14B8A6',
          flowerOuter: '#FF38B8',
          flowerInner: '#FF9CE3',
          flowerCenter: '#FFE047',
          flowerAltOuter: '#FF6B35',
          flowerAltInner: '#FFD036',
          flowerGlow: '#FF52C4',
          bird: '#FFE6FA',
          star: '#FFF5D6',
        }
      : {
          sunCore: '#FFF6C4',
          sunMid: '#FF70C8',
          sunRing: '#12C2D9',
          mtnFar: '#A96AC8',
          mtnFarRim: '#2EEBFF',
          mtnMid: '#9B3589',
          mtnMidRim: '#FFD036',
          mtnNear: '#58206E',
          mtnNearRim: '#FF52C4',
          dune: '#411554',
          duneHighlight: '#C41078',
          cactusMain: '#119B6E',
          cactusShade: '#085E48',
          cactusRib: '#5AF5C8',
          nopal: '#1AB87E',
          nopalShade: '#0E7554',
          agave: '#0E9AA7',
          flowerOuter: '#FF2A9E',
          flowerInner: '#FFA6DD',
          flowerCenter: '#FFE047',
          flowerAltOuter: '#FF6A2B',
          flowerAltInner: '#FFD447',
          flowerGlow: '#FF52C4',
          bird: '#4B1669',
          star: '#FF4FC3',
        }
    : dark
      ? {
          sunCore: '#FFF2CC',
          sunMid: '#F5B547',
          sunRing: '#FF7EA8',
          mtnFar: '#2A1D3D',
          mtnFarRim: '#8F5A82',
          mtnMid: '#3B233B',
          mtnMidRim: '#C46858',
          mtnNear: '#241524',
          mtnNearRim: '#8C4332',
          dune: '#1A101E',
          duneHighlight: '#542D30',
          cactusMain: '#236E48',
          cactusShade: '#13422B',
          cactusRib: '#49A874',
          nopal: '#2C8054',
          nopalShade: '#184F33',
          agave: '#2B7872',
          flowerOuter: '#F24B88',
          flowerInner: '#FFA8C6',
          flowerCenter: '#FFD54F',
          flowerAltOuter: '#EE6C3B',
          flowerAltInner: '#F9C449',
          flowerGlow: '#FF6B9C',
          bird: '#E8C5B0',
          star: '#FFF1D0',
        }
      : {
          sunCore: '#FFF7D6',
          sunMid: '#F7B543',
          sunRing: '#E8736B',
          mtnFar: '#D49A9A',
          mtnFarRim: '#F2C7A8',
          mtnMid: '#C7775A',
          mtnMidRim: '#EAB07A',
          mtnNear: '#9E4D38',
          mtnNearRim: '#D98555',
          dune: '#C98356',
          duneHighlight: '#E6AF7A',
          cactusMain: '#267A4B',
          cactusShade: '#164F30',
          cactusRib: '#49A66E',
          nopal: '#318F58',
          nopalShade: '#1B5E38',
          agave: '#277F7A',
          flowerOuter: '#D9266B',
          flowerInner: '#FF85B3',
          flowerCenter: '#FFD036',
          flowerAltOuter: '#E85D2A',
          flowerAltInner: '#F7BC38',
          flowerGlow: '#FF6B9C',
          bird: '#5E2D24',
          star: '#E69B14',
        };

  return (
    <div
      aria-hidden="true"
      className="alito-desert-backdrop pointer-events-none fixed inset-0 -z-10 select-none overflow-hidden"
      data-variant={state.variant}
    >
      {/* ── Layer 1: Celestial Sky, Sun/Moon Mandala, Aurora Ribbons, Stars & Soaring Desert Birds ── */}
      <svg
        className="absolute inset-x-0 top-0 h-[62vh] w-full"
        viewBox="0 0 1440 520"
        preserveAspectRatio="xMidYMin slice"
      >
        <defs>
          <radialGradient id="alito-sun-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={pal.sunCore} stopOpacity={mago ? 0.95 : 0.85} />
            <stop offset="42%" stopColor={pal.sunMid} stopOpacity={mago ? 0.52 : 0.36} />
            <stop offset="100%" stopColor={pal.sunRing} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="alito-aurora-1" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#FF52C4" stopOpacity="0" />
            <stop offset="28%" stopColor="#FF52C4" stopOpacity={dark ? 0.42 : 0.28} />
            <stop offset="56%" stopColor="#2EEBFF" stopOpacity={dark ? 0.46 : 0.28} />
            <stop offset="82%" stopColor="#FFD036" stopOpacity={dark ? 0.36 : 0.24} />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="alito-aurora-2" x1="1" y1="0" x2="0" y2="0.5">
            <stop offset="0%" stopColor="#30ED98" stopOpacity="0" />
            <stop offset="35%" stopColor="#30ED98" stopOpacity={dark ? 0.34 : 0.2} />
            <stop offset="68%" stopColor="#FF52C4" stopOpacity={dark ? 0.38 : 0.22} />
            <stop offset="100%" stopColor="#2EEBFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Crazy Mirage Aurora Ribbons (Alito el Mago only) */}
        {mago && (
          <g className="alito-aurora-wave">
            <path
              d="M-80 120 Q260 20 560 115 T1180 75 T1540 140 L1540 245 Q1180 185 840 230 T240 215 L-80 250 Z"
              fill="url(#alito-aurora-1)"
            />
            <path
              d="M-60 200 Q340 125 720 190 T1520 155 L1520 265 Q1080 235 720 275 T-60 285 Z"
              fill="url(#alito-aurora-2)"
              className="alito-aurora-wave-alt"
            />
          </g>
        )}

        {/* Twinkling Desert Stars (Dark mode for Macho; always on for Mago) */}
        {(dark || mago) && (
          <g>
            {[
              [112, 62, 2.2], [238, 118, 1.8], [362, 54, 2.5], [490, 96, 1.6],
              [625, 42, 2.1], [818, 52, 2.4], [956, 108, 1.8], [1084, 48, 2.5],
              [1224, 92, 1.9], [1345, 58, 2.3], [182, 186, 1.5], [1278, 174, 1.7],
              [542, 162, 1.6], [898, 152, 1.8], [720, 86, 2.2],
            ].map(([cx, cy, r], idx) => (
              <g
                key={idx}
                className="alito-star-twinkle"
                style={{ '--twinkle-delay': `${-(idx * 0.55)}s` } as CSSProperties}
              >
                <circle cx={cx} cy={cy} r={r} fill={pal.star} opacity={mago ? 0.88 : 0.72} />
                {(mago || idx % 3 === 0) && (
                  <path
                    d={`M${cx} ${cy - r * 3.1} L${cx + r * 0.6} ${cy - r * 0.6} L${cx + r * 3.1} ${cy} L${cx + r * 0.6} ${cy + r * 0.6} L${cx} ${cy + r * 3.1} L${cx - r * 0.6} ${cy + r * 0.6} L${cx - r * 3.1} ${cy} L${cx - r * 0.6} ${cy - r * 0.6} Z`}
                    fill={pal.star}
                    opacity={mago ? 0.72 : 0.45}
                  />
                )}
              </g>
            ))}
          </g>
        )}

        {/* Shooting stars streaking across the desert sky (Alito el Mago only) */}
        {mago && (
          <g>
            <g className="alito-meteor" style={{ '--meteor-delay': '0s' } as CSSProperties}>
              <line x1="210" y1="68" x2="310" y2="112" stroke="#FFF6C4" strokeWidth="2.4" strokeLinecap="round" opacity="0.88" />
              <circle cx="310" cy="112" r="3" fill="#2EEBFF" />
            </g>
            <g className="alito-meteor" style={{ '--meteor-delay': '-4.5s' } as CSSProperties}>
              <line x1="940" y1="54" x2="1055" y2="102" stroke="#FF9CE3" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
              <circle cx="1055" cy="102" r="2.8" fill="#FFD036" />
            </g>
          </g>
        )}

        {/* Sun / Crescent Moon / Mago Rotating Solar Mandala */}
        {mago ? (
          <g transform="translate(1060 175)">
            <circle r="195" fill="url(#alito-sun-glow)" />
            {/* Slow-rotating Mexican folk-art solar mandala */}
            <g className="alito-mandala-spin">
              <circle r="112" fill="none" stroke={pal.sunRing} strokeWidth="1.8" strokeDasharray="7 9" opacity="0.72" />
              <circle r="86" fill="none" stroke={pal.sunMid} strokeWidth="2" strokeDasharray="12 6" opacity="0.78" />
              {Array.from({ length: 16 }, (_, k) => (
                <polygon
                  key={k}
                  points="0,-106 7,-78 -7,-78"
                  transform={`rotate(${k * 22.5})`}
                  fill={k % 2 === 0 ? '#FFD036' : '#FF52C4'}
                  opacity="0.62"
                />
              ))}
            </g>
            <circle r="60" fill={pal.sunCore} opacity="0.92" />
            <circle r="52" fill="none" stroke="#FF52C4" strokeWidth="2.2" opacity="0.55" />
          </g>
        ) : dark ? (
          /* Warm Desert Crescent Moon */
          <g transform="translate(1110 135)">
            <circle r="115" fill="url(#alito-sun-glow)" opacity="0.65" />
            <path
              d="M8 -38 A38 38 0 1 0 38 14 A30 30 0 1 1 8 -38 Z"
              fill="#FFF2CC"
              opacity="0.92"
            />
          </g>
        ) : (
          /* Golden-Hour Sonoran Desert Sun */
          <g transform="translate(1090 160)">
            <circle r="180" fill="url(#alito-sun-glow)" />
            <circle r="92" fill="none" stroke="#E89A3C" strokeWidth="1.5" strokeDasharray="5 9" opacity="0.4" />
            <circle r="60" fill="#FFF4C8" opacity="0.88" />
            <circle r="48" fill="#FFD97D" opacity="0.55" />
          </g>
        )}

        {/* Soft Desert Clouds (Light mode Macho) */}
        {!mago && !dark && (
          <g opacity="0.34" fill="#FFF8EC">
            <path d="M130 135 Q165 110 212 122 Q245 104 286 126 Q315 124 328 142 L115 142 Z" />
            <path d="M770 96 Q805 76 848 88 Q878 74 912 96 L755 96 Z" />
          </g>
        )}

        {/* Graceful Soaring Desert Birds (Avian essence gliding above the Sierra Madre!) */}
        <g className="alito-birds-glide" fill="none" stroke={pal.bird} strokeLinecap="round" strokeLinejoin="round">
          <path d="M320 148 Q332 136 344 147 Q356 136 368 148" strokeWidth="2.4" opacity={mago ? 0.85 : 0.55} />
          <path d="M382 124 Q391 115 400 123 Q409 115 418 124" strokeWidth="2" opacity={mago ? 0.78 : 0.45} />
          <path d="M960 138 Q971 127 982 137 Q993 127 1004 138" strokeWidth="2.2" opacity={mago ? 0.82 : 0.5} />
          <path d="M1018 118 Q1025 111 1032 117 Q1039 111 1046 118" strokeWidth="1.7" opacity={mago ? 0.72 : 0.4} />
        </g>
      </svg>

      {/* ── Layer 2: Layered Sierra Madre Mexican Mountain Ranges & Desert Horizon ── */}
      <svg
        className="absolute inset-x-0 bottom-0 h-[56vh] w-full"
        viewBox="0 0 1440 460"
        preserveAspectRatio="xMidYMax slice"
      >
        <defs>
          <linearGradient id="alito-mtn-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.mtnFar} stopOpacity={mago ? 0.88 : 0.58} />
            <stop offset="100%" stopColor={pal.mtnFar} stopOpacity={mago ? 0.45 : 0.25} />
          </linearGradient>
          <linearGradient id="alito-mtn-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.mtnMid} stopOpacity={mago ? 0.9 : 0.65} />
            <stop offset="100%" stopColor={pal.mtnNear} stopOpacity={mago ? 0.75 : 0.45} />
          </linearGradient>
          <linearGradient id="alito-mtn-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.mtnNear} stopOpacity={mago ? 0.92 : 0.7} />
            <stop offset="100%" stopColor={pal.dune} stopOpacity={mago ? 0.95 : 0.78} />
          </linearGradient>
        </defs>

        {/* Range 1: Distant Hazy Sierra Madre Peaks */}
        <path
          d="M-20 315 L95 210 L185 248 L315 152 L428 212 L530 165 L668 232 L780 132 L895 198 L1035 118 L1158 192 L1275 148 L1390 218 L1460 195 L1460 460 L-20 460 Z"
          fill="url(#alito-mtn-far)"
        />
        <path
          d="M-20 315 L95 210 L185 248 L315 152 L428 212 L530 165 L668 232 L780 132 L895 198 L1035 118 L1158 192 L1275 148 L1390 218 L1460 195"
          fill="none"
          stroke={pal.mtnFarRim}
          strokeWidth={mago ? '2.6' : '1.4'}
          opacity={mago ? '0.85' : '0.45'}
        />

        {/* Range 2: Iconic Flat-Topped Desert Mesas & Jagged Canyon Crags */}
        <path
          d="M-20 345 L110 262 L215 262 L268 302 L385 224 L475 278 L580 250 L690 298 L818 228 L930 228 L985 276 L1120 210 L1245 274 L1350 236 L1460 288 L1460 460 L-20 460 Z"
          fill="url(#alito-mtn-mid)"
        />
        <path
          d="M-20 345 L110 262 L215 262 L268 302 L385 224 L475 278 L580 250 L690 298 L818 228 L930 228 L985 276 L1120 210 L1245 274 L1350 236 L1460 288"
          fill="none"
          stroke={pal.mtnMidRim}
          strokeWidth={mago ? '2.8' : '1.5'}
          opacity={mago ? '0.9' : '0.52'}
        />

        {/* Alebrije folk-art glowing geometric slope contours (Mago only) */}
        {mago && (
          <g fill="none" strokeWidth="1.5" opacity="0.42">
            <path d="M125 278 L160 292 L195 278 L230 292" stroke="#FFD036" />
            <path d="M365 256 L395 242 L425 262 L455 248" stroke="#2EEBFF" />
            <path d="M830 248 L868 262 L906 248 L944 262" stroke="#FF52C4" />
            <path d="M1085 242 L1122 226 L1158 248 L1195 232" stroke="#30ED98" />
          </g>
        )}

        {/* Range 3: Warm Terracotta Foothills & Rolling Sonoran Desert Floor */}
        <path
          d="M-20 380 Q180 322 390 364 T820 356 T1240 344 Q1360 338 1460 362 L1460 460 L-20 460 Z"
          fill="url(#alito-mtn-near)"
        />
        <path
          d="M-20 380 Q180 322 390 364 T820 356 T1240 344 Q1360 338 1460 362"
          fill="none"
          stroke={pal.mtnNearRim}
          strokeWidth={mago ? '2.4' : '1.4'}
          opacity={mago ? '0.88' : '0.45'}
        />
        {/* Sweeping foreground sand terrace */}
        <path
          d="M-20 416 Q290 384 620 408 T1220 398 Q1360 394 1460 410 L1460 460 L-20 460 Z"
          fill={pal.dune}
          opacity={mago ? '0.94' : '0.82'}
        />
        <path
          d="M-20 416 Q290 384 620 408 T1220 398 Q1360 394 1460 410"
          fill="none"
          stroke={pal.duneHighlight}
          strokeWidth={mago ? '2' : '1.2'}
          opacity={mago ? '0.72' : '0.42'}
        />
      </svg>

      {/* ── Layer 3A: Left Foreground Botanical Saguaro, Nopal & Blooming Cactus Flowers ── */}
      <svg
        className="absolute bottom-0 left-0 h-[50vh] w-[min(46vw,340px)] opacity-90 sm:h-[58vh] sm:w-[min(36vw,410px)]"
        viewBox="0 0 340 420"
        preserveAspectRatio="xMinYMax meet"
      >
        {/* Distant small silhouette saguaro on left ridge */}
        <g transform="translate(242 292) scale(0.45)" opacity="0.68">
          <rect x="-12" y="-75" width="24" height="120" rx="12" fill={pal.cactusShade} />
          <path d="M-10 -22 H-30 Q-42 -22 -42 -36 V-56" fill="none" stroke={pal.cactusShade} strokeWidth="16" strokeLinecap="round" />
          <path d="M10 -12 H28 Q40 -12 40 -26 V-44" fill="none" stroke={pal.cactusShade} strokeWidth="15" strokeLinecap="round" />
          <CactusFlower x={0} y={-76} scale={0.78} outer={pal.flowerOuter} inner={pal.flowerInner} center={pal.flowerCenter} mago={mago} />
        </g>

        {/* Grand Proud Left Saguaro Cactus */}
        <g transform="translate(96 245)">
          {/* Left outstretched curved arm */}
          <path
            d="M-16 8 H-46 Q-64 8 -64 -12 V-66"
            fill="none"
            stroke={pal.cactusShade}
            strokeWidth="30"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-16 6 H-46 Q-62 6 -62 -12 V-66"
            fill="none"
            stroke={pal.cactusMain}
            strokeWidth="24"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-62 -62 V-14 Q-62 2 -46 2 H-20"
            fill="none"
            stroke={pal.cactusRib}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity={mago ? 0.85 : 0.55}
          />

          {/* Right higher curved arm */}
          <path
            d="M16 -26 H48 Q66 -26 66 -46 V-108"
            fill="none"
            stroke={pal.cactusShade}
            strokeWidth="29"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 -28 H48 Q64 -28 64 -46 V-108"
            fill="none"
            stroke={pal.cactusMain}
            strokeWidth="23"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M64 -104 V-48 Q64 -32 48 -32 H20"
            fill="none"
            stroke={pal.cactusRib}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity={mago ? 0.85 : 0.55}
          />

          {/* Main towering trunk */}
          <rect x="-24" y="-175" width="48" height="350" rx="24" fill={pal.cactusShade} />
          <rect x="-20" y="-175" width="38" height="350" rx="19" fill={pal.cactusMain} />
          {/* Vertical botanical ribs */}
          <line x1="-10" y1="-166" x2="-10" y2="165" stroke={pal.cactusRib} strokeWidth="2.2" opacity={mago ? 0.85 : 0.55} />
          <line x1="0" y1="-170" x2="0" y2="165" stroke={pal.cactusRib} strokeWidth="2.4" opacity={mago ? 0.92 : 0.62} />
          <line x1="10" y1="-166" x2="10" y2="165" stroke={pal.cactusShade} strokeWidth="2" opacity="0.55" />
          {/* Delicate cactus spines along edges */}
          {[-148, -120, -92, -64, -36, -8, 22, 52, 82].map((sy) => (
            <g key={sy} stroke={pal.cactusRib} strokeWidth="1.2" opacity={mago ? 0.8 : 0.45}>
              <line x1="-24" y1={sy} x2="-28" y2={sy - 2} />
              <line x1="24" y1={sy + 8} x2="28" y2={sy + 6} />
            </g>
          ))}

          {/* Lush Blooming Cactus Flowers crowning every tip! */}
          <CactusFlower
            x={-2}
            y={-176}
            scale={1.32}
            outer={pal.flowerOuter}
            inner={pal.flowerInner}
            center={pal.flowerCenter}
            glow={pal.flowerGlow}
            mago={mago}
            delay="0s"
          />
          <CactusFlower
            x={-63}
            y={-76}
            scale={1.08}
            outer={pal.flowerAltOuter}
            inner={pal.flowerAltInner}
            center={pal.flowerCenter}
            glow={pal.flowerGlow}
            mago={mago}
            delay="-1.4s"
          />
          <CactusFlower
            x={65}
            y={-118}
            scale={1.12}
            outer={pal.flowerOuter}
            inner={pal.flowerInner}
            center={pal.flowerCenter}
            glow={pal.flowerGlow}
            mago={mago}
            delay="-2.6s"
          />
        </g>

        {/* Prickly Pear (Nopal) Cluster with Blooming Tuna Flowers */}
        <g transform="translate(186 355)">
          {/* Base pad */}
          <ellipse cx="0" cy="24" rx="26" ry="34" transform="rotate(-8)" fill={pal.nopalShade} />
          <ellipse cx="-2" cy="22" rx="22" ry="31" transform="rotate(-8)" fill={pal.nopal} />
          {/* Left upper pad */}
          <ellipse cx="-26" cy="-12" rx="20" ry="28" transform="rotate(-26 -26 -12)" fill={pal.nopalShade} />
          <ellipse cx="-28" cy="-14" rx="17" ry="25" transform="rotate(-26 -28 -14)" fill={pal.nopal} />
          {/* Right upper pad */}
          <ellipse cx="22" cy="-14" rx="19" ry="26" transform="rotate(24 22 -14)" fill={pal.nopalShade} />
          <ellipse cx="20" cy="-16" rx="16" ry="23" transform="rotate(24 20 -16)" fill={pal.nopal} />
          {/* Areole dots */}
          {[[-28, -20], [-22, -6], [18, -22], [24, -8], [-4, 14], [6, 26]].map(([ax, ay], i) => (
            <circle key={i} cx={ax} cy={ay} r="1.4" fill={pal.cactusRib} opacity="0.75" />
          ))}
          {/* Blooming cactus flowers perched on nopal pads */}
          <CactusFlower
            x={-38}
            y={-36}
            scale={0.92}
            outer={pal.flowerOuter}
            inner={pal.flowerInner}
            center={pal.flowerCenter}
            glow={pal.flowerGlow}
            mago={mago}
            delay="-0.8s"
          />
          <CactusFlower
            x={30}
            y={-38}
            scale={0.86}
            outer={pal.flowerAltOuter}
            inner={pal.flowerAltInner}
            center={pal.flowerCenter}
            glow={pal.flowerGlow}
            mago={mago}
            delay="-2.1s"
          />
        </g>

        {/* Blue Agave (Maguey) Rosette at Left Edge */}
        <g transform="translate(26 408)">
          {[-56, -34, -12, 10, 32, 54].map((deg, idx) => (
            <path
              key={deg}
              d="M-6 10 Q-2 -26 0 -58 Q4 -26 6 10 Z"
              transform={`rotate(${deg})`}
              fill={idx % 2 === 0 ? pal.agave : pal.cactusShade}
              stroke={mago ? '#2EEBFF' : pal.cactusRib}
              strokeWidth={mago ? '0.9' : '0.5'}
              strokeOpacity="0.6"
            />
          ))}
        </g>
      </svg>

      {/* ── Layer 3B: Right Foreground Saguaro, Organ Pipe & Flowering Barrel Cactus ── */}
      <svg
        className="absolute bottom-0 right-0 h-[50vh] w-[min(46vw,340px)] opacity-90 sm:h-[58vh] sm:w-[min(36vw,410px)]"
        viewBox="0 0 340 420"
        preserveAspectRatio="xMaxYMax meet"
      >
        {/* Organ Pipe / Cardón Multi-Stem Cactus */}
        <g transform="translate(115 342)">
          <rect x="-24" y="-82" width="15" height="150" rx="7.5" fill={pal.cactusShade} />
          <rect x="-22" y="-82" width="11" height="150" rx="5.5" fill={pal.cactusMain} />
          <rect x="-5" y="-114" width="16" height="182" rx="8" fill={pal.cactusShade} />
          <rect x="-3" y="-114" width="12" height="182" rx="6" fill={pal.cactusMain} />
          <rect x="15" y="-74" width="15" height="142" rx="7.5" fill={pal.cactusShade} />
          <rect x="17" y="-74" width="11" height="142" rx="5.5" fill={pal.cactusMain} />
          <line x1="3" y1="-108" x2="3" y2="62" stroke={pal.cactusRib} strokeWidth="1.6" opacity={mago ? 0.85 : 0.55} />
          <CactusFlower
            x={3}
            y={-116}
            scale={0.86}
            outer={pal.flowerAltOuter}
            inner={pal.flowerAltInner}
            center={pal.flowerCenter}
            glow={pal.flowerGlow}
            mago={mago}
            delay="-1.9s"
          />
          <CactusFlower
            x={-16}
            y={-84}
            scale={0.72}
            outer={pal.flowerOuter}
            inner={pal.flowerInner}
            center={pal.flowerCenter}
            mago={mago}
            delay="-0.4s"
          />
        </g>

        {/* Tall Right Companion Saguaro */}
        <g transform="translate(248 258)">
          {/* Left curved arm */}
          <path
            d="M-15 -34 H-46 Q-62 -34 -62 -52 V-108"
            fill="none"
            stroke={pal.cactusShade}
            strokeWidth="27"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-15 -36 H-46 Q-60 -36 -60 -52 V-108"
            fill="none"
            stroke={pal.cactusMain}
            strokeWidth="21"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M-60 -104 V-54 Q-60 -40 -46 -40 H-18"
            fill="none"
            stroke={pal.cactusRib}
            strokeWidth="2"
            strokeLinecap="round"
            opacity={mago ? 0.85 : 0.55}
          />

          {/* Right lower curved arm */}
          <path
            d="M15 4 H44 Q58 4 58 -14 V-58"
            fill="none"
            stroke={pal.cactusShade}
            strokeWidth="25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 2 H44 Q56 2 56 -14 V-58"
            fill="none"
            stroke={pal.cactusMain}
            strokeWidth="19"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Main trunk */}
          <rect x="-22" y="-160" width="44" height="330" rx="22" fill={pal.cactusShade} />
          <rect x="-18" y="-160" width="35" height="330" rx="17.5" fill={pal.cactusMain} />
          <line x1="-8" y1="-152" x2="-8" y2="155" stroke={pal.cactusRib} strokeWidth="2.1" opacity={mago ? 0.85 : 0.55} />
          <line x1="2" y1="-156" x2="2" y2="155" stroke={pal.cactusRib} strokeWidth="2.2" opacity={mago ? 0.92 : 0.6} />

          {/* Blooming cactus flower crowns */}
          <CactusFlower
            x={-1}
            y={-161}
            scale={1.26}
            outer={pal.flowerOuter}
            inner={pal.flowerInner}
            center={pal.flowerCenter}
            glow={pal.flowerGlow}
            mago={mago}
            delay="-0.7s"
          />
          <CactusFlower
            x={-61}
            y={-118}
            scale={1.04}
            outer={pal.flowerAltOuter}
            inner={pal.flowerAltInner}
            center={pal.flowerCenter}
            glow={pal.flowerGlow}
            mago={mago}
            delay="-2.3s"
          />
          <CactusFlower
            x={57}
            y={-68}
            scale={0.94}
            outer={pal.flowerOuter}
            inner={pal.flowerInner}
            center={pal.flowerCenter}
            mago={mago}
            delay="-1.1s"
          />
        </g>

        {/* Plump Flowering Golden Barrel Cactus (Biznaga) */}
        <g transform="translate(182 396)">
          <ellipse cx="0" cy="4" rx="30" ry="26" fill={pal.nopalShade} />
          <ellipse cx="-2" cy="2" rx="27" ry="24" fill={pal.nopal} />
          <path d="M-14 -18 Q-18 2 -12 22 M0 -22 V24 M12 -18 Q16 2 10 22" fill="none" stroke={pal.cactusRib} strokeWidth="1.6" opacity={mago ? 0.85 : 0.55} />
          <CactusFlower x={-10} y={-20} scale={0.78} outer={pal.flowerOuter} inner={pal.flowerInner} center={pal.flowerCenter} mago={mago} delay="-0.3s" />
          <CactusFlower x={4} y={-23} scale={0.84} outer={pal.flowerAltOuter} inner={pal.flowerAltInner} center={pal.flowerCenter} glow={pal.flowerGlow} mago={mago} delay="-1.6s" />
          <CactusFlower x={15} y={-17} scale={0.7} outer={pal.flowerOuter} inner={pal.flowerInner} center={pal.flowerCenter} mago={mago} delay="-2.8s" />
        </g>
      </svg>

      {/* ── Layer 4: Drifting Warm Desert Dust Motes (Macho) or Bioluminescent Mirage Sparks (Mago) ── */}
      <div className="absolute inset-0 overflow-hidden">
        {(mago ? SPARKS : SPARKS.slice(0, 10)).map((s) => (
          <span
            key={s.id}
            className={mago ? 'alito-spark-mago' : 'alito-spark-macho'}
            data-hue={s.hue}
            style={
              {
                left: `${s.leftPct}%`,
                top: `${s.topPct}%`,
                width: `${mago ? s.sizePx * 1.25 : s.sizePx}px`,
                height: `${mago ? s.sizePx * 1.25 : s.sizePx}px`,
                '--spark-dur': `${mago ? s.durSec * 0.8 : s.durSec}s`,
                '--spark-delay': `${s.delaySec}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
