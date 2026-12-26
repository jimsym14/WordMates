'use client';

import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

import { ACCENT, type Accent } from './mode-kit';

export interface WizardChip {
  label: string;
  onClick?: () => void;
  accent?: Accent;
}

/**
 * Animated bubbly multi-step shell for every game setup modal.
 * Keeps each step short, tactile, and readable without awkward scrollbars.
 */
export function WizardFrame({
  stepKey,
  direction = 1,
  stepIndex,
  totalSteps,
  title,
  subtitle,
  accent,
  chips = [],
  onBack,
  children,
}: {
  stepKey: string;
  /** +1 when stepping forward, -1 when stepping back. */
  direction?: number;
  /** 0-based index for the progress pill bar. */
  stepIndex: number;
  totalSteps: number;
  title?: string;
  subtitle?: string;
  accent: Accent;
  chips?: WizardChip[];
  onBack?: () => void;
  children: ReactNode;
}) {
  const { playSound, triggerHaptic } = useSound();
  const reduced = useReducedMotion();
  const a = ACCENT[accent];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Top navigation & progress */}
      {(onBack || totalSteps > 1) && (
        <div className="flex min-h-[2rem] items-center justify-between gap-2">
          {onBack ? (
            <button
              type="button"
              onClick={() => {
                playSound('quick_pop');
                triggerHaptic('light');
                onBack();
              }}
              className="btn-bubble h-8 shrink-0 gap-1 rounded-full bg-card px-3 text-xs text-ink"
            >
              <ChevronLeft className="h-3.5 w-3.5" strokeWidth={3} />
              Back
            </button>
          ) : (
            <span className="text-[0.72rem] font-extrabold uppercase tracking-wider text-ink-soft">
              Step {Math.min(stepIndex + 1, totalSteps)} of {totalSteps}
            </span>
          )}

          {totalSteps > 1 && (
            <div className="flex items-center gap-1.5" aria-label={`Step ${stepIndex + 1} of ${totalSteps}`}>
              {Array.from({ length: totalSteps }, (_, i) => {
                const active = i === stepIndex;
                const done = i < stepIndex;
                return (
                  <motion.span
                    key={i}
                    layout
                    transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 32 }}
                    className={cn(
                      'h-2 rounded-full border-[1.5px] border-ink transition-colors',
                      active ? cn('w-6', a.bg) : done ? cn('w-2.5 opacity-80', a.bg) : 'w-2 bg-paper-sunk'
                    )}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Summary pills from earlier choices (tap to jump back) */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => {
            const ca = ACCENT[c.accent ?? accent];
            if (c.onClick) {
              return (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    triggerHaptic('light');
                    c.onClick?.();
                  }}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.72rem] font-extrabold transition-transform hover:-translate-y-px active:translate-y-px',
                    ca.bg,
                    ca.on
                  )}
                >
                  {c.label}
                </button>
              );
            }
            return (
              <span
                key={c.label}
                className={cn('inline-flex items-center rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.72rem] font-extrabold', ca.bg, ca.on)}
              >
                {c.label}
              </span>
            );
          })}
        </div>
      )}

      {/* Animated step content */}
      <AnimatePresence mode="wait" custom={direction} initial={false}>
        <motion.div
          key={stepKey}
          custom={direction}
          initial={reduced ? { opacity: 0 } : { opacity: 0, x: direction >= 0 ? 30 : -30, scale: 0.97 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: direction >= 0 ? -24 : 24, scale: 0.97 }}
          transition={
            reduced
              ? { duration: 0.12 }
              : { type: 'spring', stiffness: 440, damping: 34, mass: 0.85 }
          }
          className="space-y-3"
        >
          {(title || subtitle) && (
            <div className="space-y-0.5">
              {title && <h3 className="font-display text-xl font-black leading-tight text-ink">{title}</h3>}
              {subtitle && <p className="text-xs font-semibold leading-snug text-ink-soft">{subtitle}</p>}
            </div>
          )}
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/**
 * Chunky, bubbly interactive card button used to choose modes, opponents, and variants.
 */
export function BubbleChoice({
  icon,
  title,
  description,
  accent,
  selected = false,
  badge,
  visual,
  trailing = 'chevron',
  disabled = false,
  compact = false,
  onClick,
  className,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  accent: Accent;
  selected?: boolean;
  badge?: string;
  visual?: ReactNode;
  trailing?: 'chevron' | 'check' | 'none';
  disabled?: boolean;
  compact?: boolean;
  onClick: () => void;
  className?: string;
}) {
  const { playSound, triggerHaptic } = useSound();
  const reduced = useReducedMotion();
  const a = ACCENT[accent];

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={() => {
        playSound('pop_tap');
        triggerHaptic('light');
        onClick();
      }}
      whileHover={reduced || disabled ? undefined : { y: -2, scale: 1.015 }}
      whileTap={reduced || disabled ? undefined : { y: 2, scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
      className={cn(
        'bubble-card group flex w-full min-w-0 items-center gap-3 overflow-hidden text-left disabled:pointer-events-none disabled:opacity-55',
        compact ? 'px-3 py-2.5' : 'px-3.5 py-3',
        selected ? cn(a.bg, a.on) : 'bg-card text-ink hover:bg-paper-raised',
        className
      )}
    >
      <span
        className={cn(
          'grid shrink-0 place-items-center rounded-xl border-2 border-ink shadow-[0_2px_0_var(--shadow-ink)] transition-transform group-hover:scale-105',
          compact ? 'h-9 w-9' : 'h-11 w-11',
          selected ? 'bg-paper text-ink' : cn(a.bg, a.on)
        )}
      >
        {icon}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className={cn('font-display font-black leading-tight', compact ? 'text-[0.98rem]' : 'text-[1.06rem]')}>{title}</span>
          {badge && (
            <span
              className={cn(
                'inline-flex shrink-0 items-center rounded-full border-[1.5px] border-ink px-2 py-0.5 text-[0.65rem] font-black uppercase leading-none tracking-wide',
                selected ? 'bg-paper text-ink' : cn(a.bg, a.on)
              )}
            >
              {badge}
            </span>
          )}
        </span>
        {description && (
          <span className={cn('mt-0.5 block text-xs font-semibold leading-snug', selected ? 'opacity-90' : 'text-ink-soft')}>
            {description}
          </span>
        )}
        {visual && <span className="mt-2 block">{visual}</span>}
      </span>

      {trailing === 'check' && selected && (
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper text-ink">
          <Check className="h-4 w-4" strokeWidth={3.2} />
        </span>
      )}
      {trailing === 'chevron' && (
        <span
          className={cn(
            'grid h-7 w-7 shrink-0 place-items-center rounded-full border-[1.5px] transition-transform group-hover:translate-x-0.5',
            selected ? 'border-current/40 bg-paper/20' : 'border-ink/20 bg-paper-sunk text-ink-soft group-hover:border-ink group-hover:text-ink'
          )}
        >
          <ChevronRight className="h-4 w-4" strokeWidth={3} />
        </span>
      )}
    </motion.button>
  );
}

/**
 * Row of tactile rounded pill choices (word lengths, clocks, rounds, difficulty, etc.).
 */
export function BubblePillGroup<T extends string | number>({
  label,
  hint,
  icon,
  value,
  options,
  accent,
  onChange,
  columns,
  ariaLabel,
}: {
  label?: string;
  hint?: string;
  icon?: ReactNode;
  value: T;
  options: { value: T; label: ReactNode; sub?: string; badge?: string }[];
  accent: Accent;
  onChange: (value: T) => void;
  columns?: number;
  ariaLabel?: string;
}) {
  const { playSound, triggerHaptic } = useSound();
  const a = ACCENT[accent];

  return (
    <div className="space-y-1.5">
      {(label || hint) && (
        <div className="flex items-baseline justify-between gap-2">
          <span className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
            {icon && <span className="text-ink-soft">{icon}</span>}
            {label}
          </span>
          {hint && <span className="text-[0.72rem] font-semibold text-ink-soft">{hint}</span>}
        </div>
      )}
      <div
        role="radiogroup"
        aria-label={ariaLabel ?? label}
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
      >
        {options.map((opt) => {
          const on = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                if (!on) {
                  playSound('click_pallo');
                  triggerHaptic('light');
                }
                onChange(opt.value);
              }}
              className={cn(
                'btn-bubble h-auto min-h-[2.65rem] min-w-0 flex-col gap-0.5 rounded-2xl px-2 py-2 text-center text-sm leading-tight',
                on ? cn(a.bg, a.on, '-translate-y-0.5') : 'bg-card text-ink hover:bg-paper-raised'
              )}
            >
              <span className="flex items-center justify-center gap-1 font-extrabold">{opt.label}</span>
              {opt.sub && <span className={cn('text-[0.68rem] font-bold leading-none', on ? 'opacity-90' : 'text-ink-soft')}>{opt.sub}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Primary vibrant bubbly CTA button for launching or advancing a setup wizard.
 */
export function BubbleCta({
  accent,
  loading = false,
  disabled = false,
  icon,
  className,
  onClick,
  children,
}: {
  accent: Accent;
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
  className?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const a = ACCENT[accent];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={cn('btn-bubble h-12 w-full rounded-2xl px-4 text-base tracking-tight', a.bg, a.on, className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      <span className="truncate">{children}</span>
    </button>
  );
}
