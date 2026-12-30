'use client';

import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight, Hourglass, Shuffle, Timer, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import {
  formatSpeedClock,
  SPEED_DIFFICULTIES,
  speedDifficultyLabel,
  speedMinutes,
  type SpeedDifficulty,
  type SpeedLetters,
} from '@/lib/play/speed';
import { cn } from '@/lib/utils';

import { ACCENT, type Accent } from './mode-primitives';

/**
 * Tactile single-page setting card (e.g. stylized Letters or Time card).
 * Tapping opens the matching visual picker modal right over the setup sheet.
 */
export function SettingCard({
  label,
  value,
  sub,
  visual,
  accent,
  onClick,
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  visual: ReactNode;
  accent: Accent;
  onClick: () => void;
  className?: string;
}) {
  const { playSound, triggerHaptic } = useSound();
  const a = ACCENT[accent];
  return (
    <button
      type="button"
      onClick={() => {
        playSound('pop_tap');
        triggerHaptic('light');
        onClick();
      }}
      className={cn(
        'group relative flex h-full w-full min-w-0 flex-col items-center justify-between gap-2 overflow-hidden rounded-2xl border-2 border-ink bg-card p-3 text-center shadow-print-sm transition-[transform,box-shadow] hover:-translate-y-0.5 hover:bg-paper-raised hover:shadow-[4px_4px_0_var(--shadow-ink)] active:translate-y-0.5 active:shadow-none',
        className
      )}
    >
      <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-1.5', a.bg)} />

      <div className="flex w-full min-w-0 items-center justify-between gap-1 pt-0.5">
        <span className="truncate text-[0.65rem] font-black uppercase tracking-wider text-ink-soft">
          {label}
        </span>
        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-ink/25 bg-paper px-1.5 py-0.5 text-[0.58rem] font-extrabold text-ink-soft group-hover:border-ink group-hover:text-ink">
          Edit <ChevronRight className="h-2.5 w-2.5" />
        </span>
      </div>

      <div className="flex min-h-[2.6rem] w-full min-w-0 items-center justify-center overflow-hidden px-0.5">{visual}</div>

      <div className="space-y-0.5">
        <span className="numeral block font-display text-base font-black leading-none text-ink">
          {value}
        </span>
        {sub && <span className="block text-[0.68rem] font-bold text-ink-soft">{sub}</span>}
      </div>
    </button>
  );
}

/**
 * Clean nested overlay picker rendered inside a DialogContent so Escape/backdrop
 * clicks only dismiss the picker (never the parent setup modal) and avoid Radix focus-trap clashes.
 */
export function SubPickerModal({
  open,
  title,
  subtitle,
  accent,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  accent: Accent;
  onClose: () => void;
  children: ReactNode;
}) {
  const { playSound } = useSound();
  const a = ACCENT[accent];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="absolute inset-0 z-40 flex items-end justify-center bg-ink/45 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={title}
            className="flex max-h-full w-full flex-col overflow-hidden rounded-2xl border-2 border-ink bg-paper shadow-print"
          >
            <div className={cn('flex items-center justify-between gap-2 border-b-2 border-ink px-4 py-3', a.bg, a.on)}>
              <div className="min-w-0">
                <h4 className="font-display text-lg font-black leading-none">{title}</h4>
                {subtitle && <p className="mt-0.5 text-[0.7rem] font-bold opacity-90">{subtitle}</p>}
              </div>
              <button
                type="button"
                aria-label="Close picker"
                onClick={() => {
                  playSound('quick_pop');
                  onClose();
                }}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)] active:translate-y-px active:shadow-none"
              >
                <X className="h-4 w-4" strokeWidth={2.8} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Mini colored Wordle tiles visual preview for any letter count or Mix. Fits fluidly inside any container width. */
export function LettersVisual({ length, compact = false }: { length: SpeedLetters; compact?: boolean }) {
  if (length === 'mix') {
    return (
      <span className="inline-flex max-w-full items-center justify-center gap-1 overflow-hidden" aria-hidden>
        <Shuffle className={cn(compact ? 'h-3.5 w-3.5' : 'h-4 w-4', 'shrink-0 text-tomato')} strokeWidth={2.8} />
        <span className="flex items-end gap-[2px]">
          {[3, 4, 5, 6].map((n, i) => (
            <span
              key={n}
              className={cn(
                'grid shrink-0 place-items-center rounded-[3px] border-[1.5px] border-ink font-display font-black leading-none',
                i === 0
                  ? 'h-4 w-4 bg-kelly text-[0.55rem] text-on-kelly'
                  : i === 2
                    ? 'h-[1.15rem] w-[1.15rem] bg-sun text-[0.58rem] text-on-sun'
                    : 'h-4 w-4 bg-paper text-[0.55rem] text-ink'
              )}
            >
              {n}
            </span>
          ))}
        </span>
      </span>
    );
  }
  const sample = { 3: 'CAT', 4: 'WORD', 5: 'SLATE', 6: 'PLANET' }[length] ?? 'SLATE';
  const tileSizeCls = compact
    ? length >= 6
      ? 'max-w-[1.05rem] text-[0.5rem]'
      : length === 5
        ? 'max-w-[1.18rem] text-[0.56rem]'
        : 'max-w-[1.35rem] text-[0.62rem]'
    : length >= 6
      ? 'max-w-[1.18rem] text-[0.56rem]'
      : length === 5
        ? 'max-w-[1.36rem] text-[0.64rem]'
        : length === 4
          ? 'max-w-[1.52rem] text-[0.7rem]'
          : 'max-w-[1.68rem] text-[0.75rem]';

  return (
    <span className="flex w-full max-w-full items-center justify-center gap-[2px] overflow-hidden" aria-hidden>
      {sample.split('').map((ch, idx) => (
        <span
          key={idx}
          className={cn(
            'aspect-square flex-1 min-w-0 grid place-items-center rounded-[4px] border-[1.5px] border-ink font-display font-black leading-none',
            tileSizeCls,
            idx === 0
              ? 'bg-kelly text-on-kelly'
              : idx === sample.length - 1
                ? 'bg-sun text-on-sun'
                : 'bg-paper text-ink'
          )}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

export function LettersPickerModal<T extends SpeedLetters>({
  open,
  value,
  includeMix = false,
  accent,
  onSelect,
  onClose,
}: {
  open: boolean;
  value: T;
  includeMix?: boolean;
  accent: Accent;
  onSelect: (next: T) => void;
  onClose: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const a = ACCENT[accent];
  const items: { n: SpeedLetters; title: string; hint: string }[] = [
    { n: 3, title: '3 letters', hint: 'Quick warm-up' },
    { n: 4, title: '4 letters', hint: 'Snappy & fun' },
    { n: 5, title: '5 letters', hint: 'The classic' },
    { n: 6, title: '6 letters', hint: 'Big brain mode' },
    ...(includeMix ? [{ n: 'mix' as const, title: 'Mixed 3–6', hint: 'New length every word' }] : []),
  ];

  return (
    <SubPickerModal
      open={open}
      title="Pick word length"
      subtitle="Tap a tile rack to apply immediately."
      accent={accent}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-2.5">
        {items.map(({ n, title, hint }) => {
          const active = value === n;
          return (
            <button
              key={String(n)}
              type="button"
              onClick={() => {
                playSound('click_pallo');
                triggerHaptic('light');
                onSelect(n as T);
                onClose();
              }}
              className={cn(
                'relative flex min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-ink px-2 pb-3 pt-5 text-center transition-transform hover:-translate-y-0.5 active:translate-y-0.5',
                n === 'mix' && 'col-span-2',
                active ? cn(a.bg, a.on, 'shadow-print-sm') : 'bg-card text-ink hover:bg-paper-raised'
              )}
            >
              {active && (
                <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full border-[1.5px] border-ink bg-paper text-ink">
                  <Check className="h-2.5 w-2.5" strokeWidth={3.2} />
                </span>
              )}
              <LettersVisual length={n} />
              <div className="space-y-0.5">
                <span className="numeral block font-display text-sm font-black leading-none">{title}</span>
                <span className={cn('block text-[0.68rem] font-bold', active ? 'opacity-90' : 'text-ink-soft')}>
                  {hint}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </SubPickerModal>
  );
}

/** Stylized timer bar graphic used inside Time SettingCards and picker cards. */
export function TimeBarVisual({
  mode,
}: {
  mode: 'unlimited' | '3' | '5' | 'fast' | 'medium' | 'slow';
}) {
  const fill =
    mode === 'unlimited'
      ? 'w-full bg-kelly/50'
      : mode === '3' || mode === 'fast'
        ? 'w-2/5 bg-tomato'
        : mode === '5' || mode === 'medium'
          ? 'w-3/4 bg-sun'
          : 'w-11/12 bg-cobalt';

  return (
    <div className="flex w-full min-w-0 max-w-[6.5rem] items-center gap-1.5 overflow-hidden" aria-hidden>
      <Timer className="h-3.5 w-3.5 shrink-0 text-ink" strokeWidth={2.5} />
      <div className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full border-[1.5px] border-ink bg-paper">
        <div className={cn('h-full rounded-r-full transition-all duration-300', fill)} />
      </div>
    </div>
  );
}

export function ClassicTimePickerModal({
  open,
  matchTime,
  turnTime,
  showTurnClock = false,
  accent,
  onChangeMatch,
  onChangeTurn,
  onClose,
}: {
  open: boolean;
  matchTime: 'unlimited' | '3' | '5';
  turnTime?: 'unlimited' | '30' | '60';
  showTurnClock?: boolean;
  accent: Accent;
  onChangeMatch: (next: 'unlimited' | '3' | '5') => void;
  onChangeTurn?: (next: 'unlimited' | '30' | '60') => void;
  onClose: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const a = ACCENT[accent];
  const matchOpts: { value: 'unlimited' | '3' | '5'; label: string; sub: string }[] = [
    { value: 'unlimited', label: 'Off', sub: 'Chill pace' },
    { value: '3', label: '3 min', sub: 'Brisk' },
    { value: '5', label: '5 min', sub: 'Classic' },
  ];
  const turnOpts: { value: 'unlimited' | '30' | '60'; label: string; sub: string }[] = [
    { value: 'unlimited', label: 'Off', sub: 'Any speed' },
    { value: '30', label: '30 sec', sub: 'Snappy' },
    { value: '60', label: '60 sec', sub: 'Relaxed' },
  ];

  return (
    <SubPickerModal
      open={open}
      title={showTurnClock ? 'Set round & turn clocks' : 'Pick your clock'}
      subtitle={showTurnClock ? 'Tune pacing for the table.' : 'Take it easy or race the timer.'}
      accent={accent}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-ink-soft">
            <Timer className="h-3.5 w-3.5" /> Round clock
          </span>
          <div className="grid grid-cols-3 gap-2">
            {matchOpts.map((opt) => {
              const active = matchTime === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    triggerHaptic('light');
                    onChangeMatch(opt.value);
                    if (!showTurnClock) onClose();
                  }}
                  className={cn(
                    'flex min-w-0 flex-col items-center gap-2 overflow-hidden rounded-2xl border-2 border-ink p-2.5 text-center transition-transform hover:-translate-y-0.5',
                    active ? cn(a.bg, a.on, 'shadow-print-sm') : 'bg-card text-ink'
                  )}
                >
                  <TimeBarVisual mode={opt.value} />
                  <span className="numeral block font-display text-sm font-black leading-none">{opt.label}</span>
                  <span className={cn('text-[0.65rem] font-bold', active ? 'opacity-90' : 'text-ink-soft')}>
                    {opt.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {showTurnClock && onChangeTurn && (
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-ink-soft">
              <Hourglass className="h-3.5 w-3.5" /> Turn clock (per guess)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {turnOpts.map((opt) => {
                const active = turnTime === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      triggerHaptic('light');
                      onChangeTurn(opt.value);
                    }}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-2xl border-2 border-ink p-3 text-center transition-transform hover:-translate-y-0.5',
                      active ? cn(a.bg, a.on, 'shadow-print-sm') : 'bg-card text-ink'
                    )}
                  >
                    <span className="numeral font-display text-sm font-black leading-none">{opt.label}</span>
                    <span className={cn('text-[0.65rem] font-bold', active ? 'opacity-90' : 'text-ink-soft')}>
                      {opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onClose}
              className={cn('btn-bubble h-10 w-full rounded-xl text-sm', a.bg, a.on)}
            >
              Done
            </button>
          </div>
        )}
      </div>
    </SubPickerModal>
  );
}

export function SpeedTimePickerModal({
  open,
  difficulty,
  letters,
  noBonus,
  onSelectDifficulty,
  onToggleNoBonus,
  onClose,
}: {
  open: boolean;
  difficulty: SpeedDifficulty;
  letters: SpeedLetters;
  noBonus: boolean;
  onSelectDifficulty: (d: SpeedDifficulty) => void;
  onToggleNoBonus: (noBonus: boolean) => void;
  onClose: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  return (
    <SubPickerModal
      open={open}
      title="Speed clock & bonus"
      subtitle="Starting time scales with word length."
      accent="tomato"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          {SPEED_DIFFICULTIES.map((c, idx) => {
            const active = difficulty === c.id;
            const mins = speedMinutes(letters, c.id);
            const barMode = idx === 0 ? 'slow' : idx === 1 ? 'medium' : 'fast';
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  triggerHaptic('light');
                  onSelectDifficulty(c.id);
                }}
                className={cn(
                  'relative flex min-w-0 flex-col items-center gap-1.5 overflow-hidden rounded-2xl border-2 border-ink p-3 text-center transition-transform hover:-translate-y-0.5',
                  active ? 'bg-tomato text-on-tomato shadow-print-sm' : 'bg-card text-ink'
                )}
              >
                <TimeBarVisual mode={barMode} />
                <span className="numeral font-display text-lg font-black leading-none">
                  {formatSpeedClock(mins)}
                </span>
                <span className={cn('text-xs font-extrabold', active ? 'opacity-90' : 'text-ink-soft')}>
                  {speedDifficultyLabel(c.id)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-black uppercase tracking-wider text-ink-soft">Bonus per solve</span>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border-2 border-ink bg-card p-1">
            {(
              [
                { v: false, label: '+Bonus time', sub: '+5–16s / solve' },
                { v: true, label: 'No bonus', sub: 'Strict clock' },
              ] as const
            ).map((opt) => {
              const on = noBonus === opt.v;
              return (
                <button
                  key={String(opt.v)}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    onToggleNoBonus(opt.v);
                  }}
                  className={cn(
                    'rounded-lg border-[1.5px] px-2 py-2 text-center transition-colors',
                    on ? 'border-ink bg-sun text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)]' : 'border-transparent text-ink-soft hover:text-ink'
                  )}
                >
                  <span className="block font-display text-xs font-black leading-tight">{opt.label}</span>
                  <span className="block text-[0.65rem] font-semibold opacity-85">{opt.sub}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-bubble h-10 w-full rounded-xl bg-tomato text-sm text-on-tomato"
        >
          Done
        </button>
      </div>
    </SubPickerModal>
  );
}
