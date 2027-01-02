'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Star, Volume2 } from 'lucide-react';

import type { PhraseTier } from '@/lib/play/phrasebook-types';
import { cn } from '@/lib/utils';

export type MascotMood =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'celebrate'
  | 'streak'
  | 'oops';

const GREEK_BLUE = '#0D5EAF';
const GREEK_WHITE = '#FAF8F2';
const GREEK_GOLD = '#E5B32E';
const GREEK_OLIVE = '#4F7A46';

const SPANISH_RED = '#C60B1E';
const SPANISH_GOLD = '#F5C000';
const SPANISH_CREAM = '#FFF9EC';
const SPANISH_INK = '#1B130C';

/**
 * Original WordMates Cartoon Letterpress Tile Buddy (no owl!).
 * Vintage cream-paper letter tile with 3D pressed rim, rubber-hose arms,
 * glossy cartoon eyes, stubby sneakers, and language-specific pressman cap:
 *   - 'el': Aegean blue & white striped cap + olive sprig + Ω badge
 *   - 'es': Spanish crimson & Andalusian gold cap + sunburst pin + Ñ badge
 *   - 'both': Classic WordMates ink & sun cap
 */
export function WordMatesBuddy({
  mood = 'idle',
  lang = 'both',
  size = 54,
  className,
}: {
  mood?: MascotMood;
  lang?: 'el' | 'es' | 'both';
  size?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();

  const isGreek = lang === 'el';
  const isSpanish = lang === 'es';

  const capPrimary = isGreek ? GREEK_BLUE : isSpanish ? SPANISH_RED : '#1B2140';
  const capStripe = isGreek ? '#FFFFFF' : isSpanish ? SPANISH_GOLD : '#FFC21A';
  const capBadgeText = isGreek ? 'Ω' : isSpanish ? 'Ñ' : 'W';
  const capBadgeBg = isGreek ? GREEK_WHITE : isSpanish ? SPANISH_GOLD : '#FFC21A';
  const capBadgeInk = isGreek ? GREEK_BLUE : SPANISH_INK;
  const sneakerColor = isGreek ? GREEK_BLUE : isSpanish ? SPANISH_RED : '#D11E68';
  const bodyFace = isGreek ? '#FFFDF7' : isSpanish ? '#FFF9EC' : '#FAF6EC';
  const bodyRim = isGreek ? '#DCE8F5' : isSpanish ? '#F3DFB4' : '#E7DEC8';
  const blushColor = isGreek ? '#E87EA1' : isSpanish ? '#F05B4F' : '#F0759A';
  const strokeInk = '#1B1A1F';

  const bodyAnimate = reduce
    ? { scale: 1, y: 0, rotate: 0 }
    : mood === 'celebrate'
      ? { scale: [1, 1.08, 0.94, 1.04, 1], y: [0, -10, 1, -3, 0], rotate: [0, -5, 5, -2, 0] }
      : mood === 'streak'
        ? { scale: [1, 1.11, 0.97, 1.05, 1], y: [0, -12, -1, -5, 0], rotate: [0, 6, -6, 2, 0] }
        : mood === 'oops'
          ? { x: [0, -4, 4, -2.5, 1.5, 0], rotate: [0, -4, 4, -2, 0] }
          : mood === 'listening'
            ? { rotate: [-4, 4, -4], y: [0, -2, 0] }
            : mood === 'thinking'
              ? { rotate: [0, 4, 0], y: [0, -1.5, 0] }
              : { y: [0, -3, 0], rotate: [0, -1.2, 0, 1.2, 0] };

  const bodyTransition =
    mood === 'celebrate' || mood === 'streak' || mood === 'oops'
      ? { duration: 0.62, ease: 'easeOut' as const }
      : { duration: mood === 'listening' ? 1.15 : 2.8, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden
      animate={bodyAnimate}
      transition={bodyTransition}
      className={cn('shrink-0 overflow-visible', className)}
    >
      {/* Ground bounce shadow */}
      <motion.ellipse
        cx="60"
        cy="108"
        rx="28"
        ry="5.5"
        fill={strokeInk}
        opacity="0.16"
        animate={
          reduce
            ? undefined
            : mood === 'celebrate' || mood === 'streak'
              ? { rx: [28, 20, 30, 25, 28], opacity: [0.16, 0.1, 0.18, 0.14, 0.16] }
              : { rx: [28, 25, 28] }
        }
        transition={bodyTransition}
      />

      {/* Tiny cartoon legs + sneakers */}
      <g>
        <path d="M47 93 L45 102" stroke={strokeInk} strokeWidth="5" strokeLinecap="round" />
        <path d="M73 93 L75 102" stroke={strokeInk} strokeWidth="5" strokeLinecap="round" />
        {/* Left sneaker */}
        <path
          d="M34 103 C34 98, 42 97, 49 99 C51 100, 52 103, 50 105 L36 105 C34.5 105, 34 104, 34 103 Z"
          fill={sneakerColor}
          stroke={strokeInk}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <line x1="36" y1="103.6" x2="49" y2="103.6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
        {/* Right sneaker */}
        <path
          d="M86 103 C86 98, 78 97, 71 99 C69 100, 68 103, 70 105 L84 105 C85.5 105, 86 104, 86 103 Z"
          fill={sneakerColor}
          stroke={strokeInk}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <line x1="71" y1="103.6" x2="84" y2="103.6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* Rubber-hose arms (mood-reactive!) */}
      {mood === 'celebrate' || mood === 'streak' ? (
        <g>
          {/* Left cheering arm */}
          <path d="M27 61 C15 54, 13 38, 17 29" stroke={strokeInk} strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="17" cy="27" r="6" fill={bodyFace} stroke={strokeInk} strokeWidth="2.8" />
          {/* Right cheering arm */}
          <path d="M93 61 C105 54, 107 38, 103 29" stroke={strokeInk} strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="103" cy="27" r="6" fill={bodyFace} stroke={strokeInk} strokeWidth="2.8" />
        </g>
      ) : mood === 'thinking' ? (
        <g>
          {/* Left relaxed arm */}
          <path d="M27 65 C18 70, 17 80, 22 84" stroke={strokeInk} strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="22" cy="85" r="5.5" fill={bodyFace} stroke={strokeInk} strokeWidth="2.8" />
          {/* Right hand on chin holding tiny pencil */}
          <path d="M93 66 C100 72, 95 83, 83 79" stroke={strokeInk} strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="81" cy="78" r="5.5" fill={bodyFace} stroke={strokeInk} strokeWidth="2.8" />
          <g transform="translate(81 63) rotate(28)">
            <rect x="0" y="0" width="5" height="16" rx="1.5" fill="#F5C000" stroke={strokeInk} strokeWidth="1.8" />
            <polygon points="0,16 5,16 2.5,20.5" fill="#FAF6EC" stroke={strokeInk} strokeWidth="1.4" strokeLinejoin="round" />
          </g>
        </g>
      ) : mood === 'listening' ? (
        <g>
          {/* Left arm waving */}
          <path d="M27 64 C16 62, 13 52, 18 46" stroke={strokeInk} strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="18" cy="45" r="5.5" fill={bodyFace} stroke={strokeInk} strokeWidth="2.8" />
          {/* Right hand cupped curiously */}
          <path d="M93 64 C104 60, 105 49, 98 46" stroke={strokeInk} strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="98" cy="45" r="5.5" fill={bodyFace} stroke={strokeInk} strokeWidth="2.8" />
          {/* Floating musical notes */}
          <motion.g
            animate={reduce ? undefined : { y: [0, -5, 0], opacity: [0.6, 1, 0.6] }}
            transition={{ duration: 1.2, repeat: Infinity }}
          >
            <circle cx="106" cy="28" r="3.2" fill={capPrimary} stroke={strokeInk} strokeWidth="1.6" />
            <path d="M109 28 V17 L115 19" stroke={strokeInk} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </motion.g>
        </g>
      ) : (
        <g>
          {/* Friendly relaxed rubber-hose arms */}
          <path d="M27 64 C17 69, 15 78, 21 82" stroke={strokeInk} strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="21" cy="83" r="5.5" fill={bodyFace} stroke={strokeInk} strokeWidth="2.8" />
          <motion.g
            animate={
              reduce
                ? undefined
                : mood === 'oops'
                  ? { rotate: [0, 12, -8, 10, 0] }
                  : { rotate: [0, 8, -4, 0] }
            }
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformOrigin: '93px 64px' }}
          >
            <path d="M93 64 C104 61, 108 51, 103 44" stroke={strokeInk} strokeWidth="5.2" strokeLinecap="round" />
            <circle cx="103" cy="42" r="5.5" fill={bodyFace} stroke={strokeInk} strokeWidth="2.8" />
          </motion.g>
        </g>
      )}

      {/* 3D Letterpress Tile Body */}
      <rect x="27" y="34" width="66" height="62" rx="18" fill={strokeInk} />
      <rect x="25" y="31" width="68" height="62" rx="18" fill={bodyRim} stroke={strokeInk} strokeWidth="3.2" />
      <rect x="25" y="29" width="68" height="56" rx="17" fill={bodyFace} stroke={strokeInk} strokeWidth="3.2" />

      {/* Glossy Risograph corner sheen */}
      <path d="M36 37 C43 34, 52 34, 59 35" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />

      {/* Cute Rosy Halftone Blush Cheeks */}
      <ellipse cx="40" cy="65" rx="6.5" ry="3.8" fill={blushColor} opacity="0.45" />
      <ellipse cx="78" cy="65" rx="6.5" ry="3.8" fill={blushColor} opacity="0.45" />

      {/* Eyes & Eyebrows per mood */}
      {mood === 'celebrate' ? (
        <g>
          <path d="M40 57 Q46 47 52 57" stroke={strokeInk} strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M66 57 Q72 47 78 57" stroke={strokeInk} strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      ) : mood === 'streak' ? (
        <g>
          {/* Superstar golden star-shades */}
          <line x1="29" y1="53" x2="89" y2="53" stroke={strokeInk} strokeWidth="3.2" strokeLinecap="round" />
          <polygon
            points="45,42 48.5,49 56,50 50.5,55 51.8,62.5 45,58.8 38.2,62.5 39.5,55 34,50 41.5,49"
            fill={SPANISH_GOLD}
            stroke={strokeInk}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="73,42 76.5,49 84,50 78.5,55 79.8,62.5 73,58.8 66.2,62.5 67.5,55 62,50 69.5,49"
            fill={SPANISH_GOLD}
            stroke={strokeInk}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <line x1="41" y1="49" x2="45" y2="53" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="69" y1="49" x2="73" y2="53" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          {/* Expressive Eyebrows */}
          {mood === 'thinking' ? (
            <>
              <path d="M40 44 Q46 42 52 45" stroke={strokeInk} strokeWidth="2.8" strokeLinecap="round" />
              <path d="M66 42 Q72 37 78 41" stroke={strokeInk} strokeWidth="2.8" strokeLinecap="round" />
            </>
          ) : mood === 'oops' ? (
            <>
              <path d="M40 46 Q45 41 51 42" stroke={strokeInk} strokeWidth="2.8" strokeLinecap="round" />
              <path d="M67 42 Q73 41 78 46" stroke={strokeInk} strokeWidth="2.8" strokeLinecap="round" />
            </>
          ) : null}

          {/* Big expressive cartoon oval eyes */}
          <ellipse cx="46" cy="54" rx="7" ry="8.5" fill={strokeInk} />
          <ellipse cx="72" cy="54" rx="7" ry="8.5" fill={strokeInk} />
          {/* Eye catchlights */}
          <circle cx={mood === 'thinking' ? '48' : '44'} cy={mood === 'thinking' ? '50' : '51'} r="2.8" fill="#FFFFFF" />
          <circle cx={mood === 'thinking' ? '74' : '70'} cy={mood === 'thinking' ? '50' : '51'} r="2.8" fill="#FFFFFF" />
          <circle cx="48.5" cy="57.5" r="1.2" fill="#FFFFFF" opacity="0.85" />
          <circle cx="74.5" cy="57.5" r="1.2" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}

      {/* Expressive Cartoon Mouth */}
      {mood === 'celebrate' || mood === 'streak' ? (
        <g>
          <path d="M49 66 Q59 80 69 66 Z" fill={strokeInk} stroke={strokeInk} strokeWidth="2" strokeLinejoin="round" />
          <path d="M53.5 72.5 Q59 77 64.5 72.5 Q59 70.5 53.5 72.5 Z" fill="#F05B4F" />
        </g>
      ) : mood === 'oops' ? (
        <g>
          <path d="M51 71 Q55 67 59 71 Q63 75 67 70" stroke={strokeInk} strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* Cute cartoon sweat drop */}
          <path
            d="M84 40 C84 40, 89 47, 89 50 C89 53, 86.8 55, 84 55 C81.2 55, 79 53, 79 50 C79 47, 84 40, 84 40 Z"
            fill="#6EC1F6"
            stroke={strokeInk}
            strokeWidth="2"
          />
        </g>
      ) : mood === 'thinking' ? (
        <path d="M52 70 Q60 69 66 67" stroke={strokeInk} strokeWidth="3" strokeLinecap="round" fill="none" />
      ) : (
        <path d="M49 67 Q59 76 69 67" stroke={strokeInk} strokeWidth="3.2" strokeLinecap="round" fill="none" />
      )}

      {/* Vintage Pressman Cap (Flag-Styled for Greek & Spanish!) */}
      <g transform="translate(59 29) rotate(-10) translate(-59 -29)">
        {/* Cap crown */}
        <path
          d="M27 32 C28 11, 90 11, 91 32 Z"
          fill={capPrimary}
          stroke={strokeInk}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* National stripe across the cap crown */}
        {isGreek && (
          <path d="M32 23 H86" stroke={capStripe} strokeWidth="4.2" strokeLinecap="round" />
        )}
        {isSpanish && (
          <path d="M28 24.5 C46 21, 72 21, 90 24.5 L91 31 H27 Z" fill={capStripe} stroke={strokeInk} strokeWidth="2.2" />
        )}
        {/* Cap brim */}
        <path
          d="M22 32 C42 26, 78 26, 97 33 C95 36.5, 42 36.5, 22 32 Z"
          fill={capPrimary}
          stroke={strokeInk}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        {/* Emblem badge on front of cap */}
        <circle cx="59" cy="24.5" r="8.2" fill={capBadgeBg} stroke={strokeInk} strokeWidth="2.2" />
        <text
          x="59"
          y="28.3"
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="900"
          fill={capBadgeInk}
          fontFamily="system-ui, sans-serif"
        >
          {capBadgeText}
        </text>
        {/* Tiny cultural garnish pin on the side of the cap */}
        {isGreek && (
          <g transform="translate(79 20) rotate(18)">
            <ellipse cx="0" cy="0" rx="6.5" ry="3" fill={GREEK_OLIVE} stroke={strokeInk} strokeWidth="1.7" />
            <line x1="-5" y1="0" x2="5" y2="0" stroke="#B7D9A8" strokeWidth="1" />
          </g>
        )}
        {isSpanish && (
          <g transform="translate(81 18)">
            <circle cx="0" cy="0" r="4.8" fill={SPANISH_GOLD} stroke={strokeInk} strokeWidth="1.7" />
            <circle cx="0" cy="0" r="2.2" fill={SPANISH_RED} />
          </g>
        )}
      </g>

      {/* Streak Sparkles */}
      {mood === 'streak' && (
        <>
          <motion.path
            d="M15 16 L17.4 21.6 L23 24 L17.4 26.4 L15 32 L12.6 26.4 L7 24 L12.6 21.6 Z"
            fill={SPANISH_GOLD}
            stroke={strokeInk}
            strokeWidth="1.8"
            strokeLinejoin="round"
            animate={reduce ? undefined : { scale: [0.85, 1.2, 0.85], rotate: [0, 12, 0] }}
            transition={{ duration: 0.9, repeat: Infinity }}
            style={{ transformOrigin: '15px 24px' }}
          />
          <motion.path
            d="M106 10 L107.8 14.2 L112 16 L107.8 17.8 L106 22 L104.2 17.8 L100 16 L104.2 14.2 Z"
            fill={isGreek ? GREEK_BLUE : SPANISH_RED}
            stroke={strokeInk}
            strokeWidth="1.6"
            strokeLinejoin="round"
            animate={reduce ? undefined : { scale: [1.1, 0.8, 1.1], rotate: [0, -14, 0] }}
            transition={{ duration: 0.9, repeat: Infinity, delay: 0.2 }}
            style={{ transformOrigin: '106px 16px' }}
          />
        </>
      )}
    </motion.svg>
  );
}

/** Alias kept so all existing imports render the new WordMates Cartoon Buddy. */
export const PhraseMascot = WordMatesBuddy;

const BURST_SHAPES = [
  { angle: 0, dist: 48, color: 'hsl(var(--sun))', shape: 'star' },
  { angle: 36, dist: 42, color: 'hsl(var(--kelly))', shape: 'dot' },
  { angle: 72, dist: 54, color: 'hsl(var(--pink))', shape: 'diamond' },
  { angle: 108, dist: 40, color: 'hsl(var(--cobalt))', shape: 'dot' },
  { angle: 144, dist: 52, color: 'hsl(var(--sun))', shape: 'star' },
  { angle: 180, dist: 46, color: 'hsl(var(--kelly))', shape: 'diamond' },
  { angle: 216, dist: 50, color: 'hsl(var(--pink))', shape: 'dot' },
  { angle: 252, dist: 44, color: 'hsl(var(--cobalt))', shape: 'star' },
  { angle: 288, dist: 55, color: 'hsl(var(--sun))', shape: 'diamond' },
  { angle: 324, dist: 42, color: 'hsl(var(--kelly))', shape: 'dot' },
] as const;

/** Celebratory geometric Risograph burst (respects reduced motion). */
export function InkBurst({ trigger, className }: { trigger: string | number; className?: string }) {
  const reduce = useReducedMotion();
  if (reduce) return null;

  return (
    <span
      key={trigger}
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible', className)}
    >
      {BURST_SHAPES.map((p, i) => {
        const rad = (p.angle * Math.PI) / 180;
        const tx = Math.cos(rad) * p.dist;
        const ty = Math.sin(rad) * p.dist;
        return (
          <motion.span
            key={i}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
            animate={{ x: tx, y: ty, scale: [0, 1.25, 0.3], opacity: [1, 1, 0], rotate: i % 2 === 0 ? 110 : -110 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1], delay: (i % 3) * 0.02 }}
            className="absolute block"
            style={{
              width: p.shape === 'dot' ? 7 : 9,
              height: p.shape === 'dot' ? 7 : 9,
              borderRadius: p.shape === 'dot' ? '9999px' : p.shape === 'diamond' ? '2px' : '1px',
              backgroundColor: p.color,
              border: '1.5px solid hsl(var(--ink))',
              transform: p.shape === 'diamond' ? 'rotate(45deg)' : undefined,
            }}
          />
        );
      })}
    </span>
  );
}

/** Rising score stamp pill shown on lesson wins. */
export function FloatingScorePill({
  points,
  streak,
  className,
}: {
  points: number;
  streak: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      initial={reduce ? { opacity: 1 } : { y: 12, scale: 0.72, opacity: 0 }}
      animate={reduce ? { opacity: 1 } : { y: 0, scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 460, damping: 24 }}
      className={cn(
        'numeral inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-xs font-black text-on-sun shadow-[2px_2px_0_var(--shadow-ink)]',
        className
      )}
    >
      +{points}
      {streak >= 2 && <span className="opacity-85">· {streak}×</span>}
    </motion.span>
  );
}

const TIER_META: Record<PhraseTier, { label: string; cefr: string; stars: number; cls: string }> = {
  starter: { label: 'First Steps', cefr: 'A1', stars: 1, cls: 'bg-kelly text-on-kelly' },
  everyday: { label: 'Everyday', cefr: 'A2–B1', stars: 2, cls: 'bg-cobalt text-on-cobalt' },
  fluent: { label: 'Wordsmith', cefr: 'B2–C1', stars: 3, cls: 'bg-pink text-on-pink' },
};

/** Visually unmistakable CEFR difficulty crest (1★ / 2★ / 3★), optionally dressed in Greek/Spanish colors. */
export function DifficultyCrest({
  tier,
  lang,
  compact = false,
  className,
}: {
  tier: PhraseTier;
  lang?: 'el' | 'es';
  compact?: boolean;
  className?: string;
}) {
  const meta = TIER_META[tier];
  const colorCls =
    lang === 'el'
      ? tier === 'starter'
        ? 'bg-[#FAF8F2] text-[#0D5EAF]'
        : tier === 'everyday'
          ? 'bg-[#0D5EAF] text-white'
          : 'bg-[#093E78] text-[#FAF8F2]'
      : lang === 'es'
        ? tier === 'starter'
          ? 'bg-[#F5C000] text-[#1B130C]'
          : tier === 'everyday'
            ? 'bg-[#C60B1E] text-white'
            : 'bg-[#8F0816] text-[#F5C000]'
        : meta.cls;

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink px-2 py-0.5 font-display text-[0.65rem] font-black uppercase tracking-wide shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
        colorCls,
        className
      )}
    >
      <span className="inline-flex items-center gap-[1px]" aria-label={`${meta.stars} of 3 difficulty`}>
        {[0, 1, 2].map((i) => (
          <Star
            key={i}
            className={cn('h-2.5 w-2.5', i < meta.stars ? 'fill-current' : 'opacity-30')}
            strokeWidth={2.5}
          />
        ))}
      </span>
      <span>{compact ? meta.cefr : `${meta.label} · ${meta.cefr}`}</span>
    </span>
  );
}

/** Smooth spring-driven progress bar styled with authentic Greek/Spanish hues. */
export function LiquidProgressBar({
  current,
  total,
  streak = 0,
  lang,
  className,
}: {
  current: number;
  total: number;
  streak?: number;
  lang?: 'el' | 'es';
  className?: string;
}) {
  const pct = total > 0 ? Math.max(0, Math.min(100, (current / total) * 100)) : 0;
  const hot = streak >= 3;
  const fillCls =
    lang === 'el'
      ? hot
        ? 'bg-[#E5B32E]'
        : 'bg-[#0D5EAF]'
      : lang === 'es'
        ? hot
          ? 'bg-[#F5C000]'
          : 'bg-[#C60B1E]'
        : hot
          ? 'bg-sun'
          : 'bg-kelly';

  return (
    <div
      role="progressbar"
      aria-valuenow={current}
      aria-valuemin={0}
      aria-valuemax={total}
      className={cn(
        'relative h-3.5 w-full overflow-hidden rounded-full border-2 border-ink bg-paper shadow-[inset_0_2px_0_hsl(var(--ink)/0.08)]',
        className
      )}
    >
      <motion.div
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        className={cn('relative h-full rounded-full transition-colors duration-300', fillCls)}
      >
        <span
          aria-hidden
          className="absolute inset-x-1.5 top-[2px] h-[3px] rounded-full bg-white/40"
        />
      </motion.div>
    </div>
  );
}

/** Tactile speaker stamp button with animated 4-bar equalizer wave + 0.8× slow button. */
export function AudioPlayButton({
  playing,
  slowPlaying = false,
  disabled = false,
  lang,
  label = 'Listen',
  onPlay,
  onPlaySlow,
  compact = false,
  className,
}: {
  playing: boolean;
  slowPlaying?: boolean;
  disabled?: boolean;
  lang?: 'el' | 'es';
  label?: string;
  onPlay: () => void;
  onPlaySlow?: () => void;
  compact?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const btnCls =
    lang === 'el'
      ? 'bg-[#0D5EAF] text-white'
      : lang === 'es'
        ? 'bg-[#C60B1E] text-white'
        : 'bg-cobalt text-on-cobalt';

  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={onPlay}
        className={cn(
          'btn-press inline-flex items-center gap-2 rounded-xl border-2 border-ink [--press:2px] disabled:opacity-50',
          btnCls,
          compact ? 'h-8 px-2.5 text-xs' : 'h-10 px-3.5 text-xs'
        )}
        aria-label={label}
      >
        {playing && !slowPlaying ? (
          <span className="inline-flex h-4 items-end gap-[2px]" aria-hidden>
            {[0, 1, 2, 3].map((b) => (
              <motion.span
                key={b}
                animate={
                  reduce
                    ? { height: 10 }
                    : { height: [5, 14, 7, 13, 5] }
                }
                transition={{ duration: 0.55, repeat: Infinity, delay: b * 0.08 }}
                className="w-[2.5px] rounded-full bg-current"
              />
            ))}
          </span>
        ) : (
          <Volume2 className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} strokeWidth={2.5} />
        )}
        <span className="font-display font-black">{label}</span>
      </button>
      {onPlaySlow && (
        <button
          type="button"
          disabled={disabled}
          onClick={onPlaySlow}
          className={cn(
            'inline-flex items-center justify-center rounded-xl border-2 border-ink bg-paper font-display text-[0.7rem] font-black text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-50',
            compact ? 'h-8 px-2' : 'h-10 px-2.5',
            slowPlaying && (lang === 'es' ? 'bg-[#F5C000] text-[#1B130C]' : 'bg-[#E5B32E] text-[#1B1A1F]')
          )}
          title="Play slower (0.8×)"
          aria-label="Play slower at 0.8x speed"
        >
          0.8×
        </button>
      )}
    </div>
  );
}

/** Authentic 9-stripe Greek flag stamp in crisp Aegean Blue (#0D5EAF) & Santorini White. */
export function GreekFlagStamp({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 27 18"
      className={cn('block h-full w-full overflow-hidden rounded-[6px]', className)}
      aria-hidden
    >
      <rect width="27" height="18" fill="#FFFFFF" />
      <rect y="0" width="27" height="2" fill={GREEK_BLUE} />
      <rect y="4" width="27" height="2" fill={GREEK_BLUE} />
      <rect y="8" width="27" height="2" fill={GREEK_BLUE} />
      <rect y="12" width="27" height="2" fill={GREEK_BLUE} />
      <rect y="16" width="27" height="2" fill={GREEK_BLUE} />
      <rect width="10" height="10" fill={GREEK_BLUE} />
      <rect x="4" width="2" height="10" fill="#FFFFFF" />
      <rect y="4" width="10" height="2" fill="#FFFFFF" />
    </svg>
  );
}

/** Authentic 1:2:1 Spanish Rojigualda flag stamp (#C60B1E / #F5C000) with Risograph Pillars & crown crest. */
export function SpanishFlagStamp({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 27 18"
      className={cn('block h-full w-full overflow-hidden rounded-[6px]', className)}
      aria-hidden
    >
      <rect width="27" height="18" fill={SPANISH_RED} />
      <rect y="4.5" width="27" height="9" fill={SPANISH_GOLD} />
      <g transform="translate(7.9 6.0)">
        {/* Pillars of Hercules */}
        <rect x="0.1" y="1.4" width="0.8" height="4.4" rx="0.25" fill="#FFFFFF" stroke={SPANISH_INK} strokeWidth="0.35" />
        <rect x="4.5" y="1.4" width="0.8" height="4.4" rx="0.25" fill="#FFFFFF" stroke={SPANISH_INK} strokeWidth="0.35" />
        {/* Scroll ribbons */}
        <rect x="-0.25" y="2.8" width="1.45" height="0.6" rx="0.2" fill={SPANISH_RED} />
        <rect x="4.2" y="2.8" width="1.45" height="0.6" rx="0.2" fill={SPANISH_RED} />
        {/* Quartered shield */}
        <path
          d="M1.2 1.5 H4.2 V4.0 C4.2 5.0 3.45 5.65 2.7 5.85 C1.95 5.65 1.2 5.0 1.2 4.0 Z"
          fill={SPANISH_RED}
          stroke={SPANISH_INK}
          strokeWidth="0.4"
        />
        <path d="M2.7 1.5 V5.8 M1.2 3.5 H4.2" stroke={SPANISH_GOLD} strokeWidth="0.45" />
        <rect x="2.2" y="3.0" width="1.0" height="1.0" rx="0.45" fill={GREEK_BLUE} stroke="#FFFFFF" strokeWidth="0.22" />
        {/* Royal Crown */}
        <path
          d="M1.35 1.3 L1.6 0.35 L2.25 0.9 L2.7 0.1 L3.15 0.9 L3.8 0.35 L4.05 1.3 Z"
          fill={SPANISH_GOLD}
          stroke={SPANISH_INK}
          strokeWidth="0.32"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/** Seamless geometric Greek Key / Meander frieze band in Aegean Blue & Santorini White. */
export function GreekMeanderBand({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('w-full shrink-0 overflow-hidden bg-[#FAF8F2]', className)}
      style={{ height: 12 }}
    >
      <svg width="100%" height="12" preserveAspectRatio="none" className="block h-full w-full">
        <defs>
          <pattern id="wm-greek-meander" width="24" height="12" patternUnits="userSpaceOnUse">
            <rect width="24" height="12" fill={GREEK_WHITE} />
            <path
              d="M0 10 H18 V3 H6 V7 H13 V5 H11 V4 H15 V8 H4 V2 H20 V10 H24"
              fill="none"
              stroke={GREEK_BLUE}
              strokeWidth="2"
              strokeLinecap="square"
            />
          </pattern>
        </defs>
        <rect width="100%" height="12" fill="url(#wm-greek-meander)" />
      </svg>
    </div>
  );
}

/** Seamless geometric Spanish Azulejo diamond-and-star tile frieze in Crimson, Gold & Seville Cream. */
export function SpanishAzulejoBand({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('w-full shrink-0 overflow-hidden bg-[#FFF9EC]', className)}
      style={{ height: 12 }}
    >
      <svg width="100%" height="12" preserveAspectRatio="none" className="block h-full w-full">
        <defs>
          <pattern id="wm-spanish-azulejo" width="24" height="12" patternUnits="userSpaceOnUse">
            <rect width="24" height="12" fill={SPANISH_CREAM} />
            <rect width="24" height="2" fill={SPANISH_RED} />
            <rect y="10" width="24" height="2" fill={SPANISH_RED} />
            <polygon points="12,1.5 19,6 12,10.5 5,6" fill={SPANISH_RED} />
            <polygon points="12,3.2 15.8,6 12,8.8 8.2,6" fill={SPANISH_GOLD} />
            <circle cx="0" cy="6" r="2.1" fill={SPANISH_GOLD} stroke={SPANISH_RED} strokeWidth="0.9" />
            <circle cx="24" cy="6" r="2.1" fill={SPANISH_GOLD} stroke={SPANISH_RED} strokeWidth="0.9" />
          </pattern>
        </defs>
        <rect width="100%" height="12" fill="url(#wm-spanish-azulejo)" />
      </svg>
    </div>
  );
}
