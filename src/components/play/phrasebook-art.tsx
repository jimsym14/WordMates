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

/**
 * Bespoke Risograph Press-Owl companion drawn purely with WordMates semantic tokens.
 * Reacts smoothly to audio playback, streaks, wins, and gentle misses.
 */
export function PhraseMascot({
  mood = 'idle',
  size = 54,
  className,
}: {
  mood?: MascotMood;
  size?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();

  const animate = reduce
    ? { scale: 1, y: 0, rotate: 0 }
    : mood === 'celebrate'
      ? { scale: [1, 1.14, 0.96, 1.04, 1], y: [0, -9, 2, -2, 0], rotate: [0, -6, 6, -2, 0] }
      : mood === 'streak'
        ? { scale: [1, 1.18, 1.02, 1.08, 1], y: [0, -11, -2, -5, 0], rotate: [0, 8, -8, 3, 0] }
        : mood === 'oops'
          ? { x: [0, -5, 5, -3, 2, 0], rotate: [0, -4, 4, -2, 0] }
          : mood === 'listening'
            ? { rotate: [-4, 4, -4], y: [0, -2, 0] }
            : mood === 'thinking'
              ? { rotate: [0, 5, 0], y: [0, -1, 0] }
              : { y: [0, -2.5, 0] };

  const transition =
    mood === 'celebrate' || mood === 'streak' || mood === 'oops'
      ? { duration: 0.55, ease: 'easeOut' as const }
      : { duration: mood === 'listening' ? 1.1 : 2.6, repeat: Infinity, ease: 'easeInOut' as const };

  const bellyFill =
    mood === 'streak'
      ? 'hsl(var(--sun))'
      : mood === 'celebrate'
        ? 'hsl(var(--kelly))'
        : mood === 'oops'
          ? 'hsl(var(--pink))'
          : 'hsl(var(--cobalt))';

  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden
      animate={animate}
      transition={transition}
      className={cn('shrink-0 overflow-visible', className)}
    >
      {/* Offset Riso ink shadow */}
      <ellipse cx="34" cy="39" rx="19" ry="20" fill="hsl(var(--ink))" opacity="0.16" />

      {/* Ears / feather tufts */}
      <path d="M18 22 L15 9 L27 17 Z" fill={bellyFill} stroke="hsl(var(--ink))" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M46 22 L49 9 L37 17 Z" fill={bellyFill} stroke="hsl(var(--ink))" strokeWidth="2.8" strokeLinejoin="round" />

      {/* Body */}
      <ellipse cx="32" cy="37" rx="19" ry="20" fill={bellyFill} stroke="hsl(var(--ink))" strokeWidth="2.8" />

      {/* Paper belly bib */}
      <ellipse cx="32" cy="44" rx="12.5" ry="11.5" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="2" />

      {/* Wings */}
      <motion.path
        d="M13 36 C7 38, 7 47, 15 47"
        fill={bellyFill}
        stroke="hsl(var(--ink))"
        strokeWidth="2.6"
        strokeLinecap="round"
        animate={
          reduce
            ? undefined
            : mood === 'celebrate' || mood === 'streak'
              ? { rotate: [0, -24, 6, -14, 0] }
              : { rotate: 0 }
        }
        style={{ originX: '15px', originY: '38px' }}
        transition={{ duration: 0.55 }}
      />
      <motion.path
        d="M51 36 C57 38, 57 47, 49 47"
        fill={bellyFill}
        stroke="hsl(var(--ink))"
        strokeWidth="2.6"
        strokeLinecap="round"
        animate={
          reduce
            ? undefined
            : mood === 'celebrate' || mood === 'streak'
              ? { rotate: [0, 24, -6, 14, 0] }
              : { rotate: 0 }
        }
        style={{ originX: '49px', originY: '38px' }}
        transition={{ duration: 0.55 }}
      />

      {/* Eyes */}
      <circle cx="24.5" cy="29" r="7.2" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="2.4" />
      <circle cx="39.5" cy="29" r="7.2" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="2.4" />

      {mood === 'celebrate' || mood === 'streak' ? (
        <>
          <path d="M21 29.5 Q24.5 24.5 28 29.5" stroke="hsl(var(--ink))" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M36 29.5 Q39.5 24.5 43 29.5" stroke="hsl(var(--ink))" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </>
      ) : mood === 'oops' ? (
        <>
          <path d="M21.8 26.8 L27.2 31.2 M27.2 26.8 L21.8 31.2" stroke="hsl(var(--ink))" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M36.8 26.8 L42.2 31.2 M42.2 26.8 L36.8 31.2" stroke="hsl(var(--ink))" strokeWidth="2.3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx={mood === 'thinking' ? '26' : '24.5'} cy="29" r="3" fill="hsl(var(--ink))" />
          <circle cx={mood === 'thinking' ? '41' : '39.5'} cy="29" r="3" fill="hsl(var(--ink))" />
          <circle cx={mood === 'thinking' ? '25' : '23.4'} cy="27.8" r="1.1" fill="hsl(var(--paper))" />
          <circle cx={mood === 'thinking' ? '40' : '38.4'} cy="27.8" r="1.1" fill="hsl(var(--paper))" />
        </>
      )}

      {/* Beak (shaped like an ink nib!) */}
      <path d="M28.5 34 L35.5 34 L32 41 Z" fill="hsl(var(--sun))" stroke="hsl(var(--ink))" strokeWidth="2" strokeLinejoin="round" />

      {/* Tiny fountain-pen belly notch */}
      <line x1="32" y1="43" x2="32" y2="50" stroke="hsl(var(--ink))" strokeWidth="1.6" strokeLinecap="round" opacity="0.35" />
      <circle cx="32" cy="46.5" r="1.4" fill="hsl(var(--ink))" opacity="0.35" />

      {/* Streak sparkle crown */}
      {mood === 'streak' && (
        <motion.path
          d="M32 1 L33.8 5.2 L38 7 L33.8 8.8 L32 13 L30.2 8.8 L26 7 L30.2 5.2 Z"
          fill="hsl(var(--sun))"
          stroke="hsl(var(--ink))"
          strokeWidth="1.5"
          strokeLinejoin="round"
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: [0.9, 1.15, 1], rotate: 0 }}
          transition={{ duration: 0.45 }}
        />
      )}
    </motion.svg>
  );
}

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

/** Visually unmistakable CEFR difficulty crest (1★ / 2★ / 3★). */
export function DifficultyCrest({
  tier,
  compact = false,
  className,
}: {
  tier: PhraseTier;
  compact?: boolean;
  className?: string;
}) {
  const meta = TIER_META[tier];
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink px-2 py-0.5 font-display text-[0.65rem] font-black uppercase tracking-wide shadow-[1.5px_1.5px_0_var(--shadow-ink)]',
        meta.cls,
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

/** Smooth spring-driven progress bar that turns gilded gold during hot streaks. */
export function LiquidProgressBar({
  current,
  total,
  streak = 0,
  className,
}: {
  current: number;
  total: number;
  streak?: number;
  className?: string;
}) {
  const pct = total > 0 ? Math.max(0, Math.min(100, (current / total) * 100)) : 0;
  const hot = streak >= 3;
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
        className={cn(
          'relative h-full rounded-full transition-colors duration-300',
          hot ? 'bg-sun' : 'bg-kelly'
        )}
      >
        <span
          aria-hidden
          className="absolute inset-x-1.5 top-[2px] h-[3px] rounded-full bg-paper/45"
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
  label = 'Listen',
  onPlay,
  onPlaySlow,
  compact = false,
  className,
}: {
  playing: boolean;
  slowPlaying?: boolean;
  disabled?: boolean;
  label?: string;
  onPlay: () => void;
  onPlaySlow?: () => void;
  compact?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <div className={cn('inline-flex items-center gap-1.5', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={onPlay}
        className={cn(
          'btn-press inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cobalt text-on-cobalt [--press:2px] disabled:opacity-50',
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
            slowPlaying && 'bg-sun text-on-sun'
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

/** Authentic 9-stripe Greek flag stamp drawn purely with WordMates semantic tokens. */
export function GreekFlagStamp({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 27 18"
      className={cn('block h-full w-full overflow-hidden rounded-[6px]', className)}
      aria-hidden
    >
      <rect width="27" height="18" fill="hsl(var(--paper))" />
      <rect y="0" width="27" height="2" fill="hsl(var(--cobalt))" />
      <rect y="4" width="27" height="2" fill="hsl(var(--cobalt))" />
      <rect y="8" width="27" height="2" fill="hsl(var(--cobalt))" />
      <rect y="12" width="27" height="2" fill="hsl(var(--cobalt))" />
      <rect y="16" width="27" height="2" fill="hsl(var(--cobalt))" />
      <rect width="10" height="10" fill="hsl(var(--cobalt))" />
      <rect x="4" width="2" height="10" fill="hsl(var(--paper))" />
      <rect y="4" width="10" height="2" fill="hsl(var(--paper))" />
    </svg>
  );
}

/** Authentic 1:2:1 Spanish Rojigualda flag stamp with Risograph Pillars-of-Hercules & crown crest. */
export function SpanishFlagStamp({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 27 18"
      className={cn('block h-full w-full overflow-hidden rounded-[6px]', className)}
      aria-hidden
    >
      <rect width="27" height="18" fill="hsl(var(--tomato))" />
      <rect y="4.5" width="27" height="9" fill="hsl(var(--sun))" />
      {/* Minimalist Risograph crest inspired by the Spanish coat of arms */}
      <g transform="translate(8.4 6.2)">
        {/* Pillars of Hercules */}
        <rect x="0.1" y="1.4" width="0.7" height="4.2" rx="0.25" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="0.35" />
        <rect x="4.4" y="1.4" width="0.7" height="4.2" rx="0.25" fill="hsl(var(--paper))" stroke="hsl(var(--ink))" strokeWidth="0.35" />
        {/* Scroll ribbons */}
        <rect x="-0.2" y="2.8" width="1.3" height="0.55" rx="0.2" fill="hsl(var(--tomato))" />
        <rect x="4.1" y="2.8" width="1.3" height="0.55" rx="0.2" fill="hsl(var(--tomato))" />
        {/* Shield */}
        <path
          d="M1.15 1.5 H4.05 V3.9 C4.05 4.85 3.35 5.55 2.6 5.75 C1.85 5.55 1.15 4.85 1.15 3.9 Z"
          fill="hsl(var(--tomato))"
          stroke="hsl(var(--ink))"
          strokeWidth="0.4"
        />
        <path d="M2.6 1.5 V5.7 M1.15 3.45 H4.05" stroke="hsl(var(--sun))" strokeWidth="0.45" />
        <rect x="2.15" y="2.95" width="0.9" height="0.95" rx="0.4" fill="hsl(var(--cobalt))" stroke="hsl(var(--paper))" strokeWidth="0.2" />
        {/* Crown */}
        <path
          d="M1.3 1.25 L1.55 0.35 L2.15 0.85 L2.6 0.1 L3.05 0.85 L3.65 0.35 L3.9 1.25 Z"
          fill="hsl(var(--sun))"
          stroke="hsl(var(--ink))"
          strokeWidth="0.32"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
