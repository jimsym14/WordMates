import { cn } from '@/lib/utils';
import { useSound } from '@/components/sound-provider';
import { ACCENT, type Accent } from '@/components/play/mode-kit';

export interface SettingsSegmentedControlProps<T extends string | number> {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  gameType?: 'solo' | 'multiplayer' | null;
  /** The mode's colour for the sliding block (wins over gameType). */
  accent?: Accent;
  'aria-label'?: string;
}

/**
 * A row of printer's slugs: one ink block slides under the chosen option.
 * Only transform animates, so it stays smooth on low-end phones.
 */
export function SettingsSegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  gameType,
  accent,
  'aria-label': ariaLabel,
}: SettingsSegmentedControlProps<T>) {
  const { playSound, triggerHaptic } = useSound();
  const currentIndex = options.findIndex((opt) => opt.value === value);
  const activeIndex = currentIndex === -1 ? 0 : currentIndex;
  const fill = accent ? ACCENT[accent].bg : gameType === 'solo' ? 'bg-pink' : gameType === 'multiplayer' ? 'bg-cobalt' : 'bg-ink';
  const onText = accent ? ACCENT[accent].on : gameType === 'solo' ? 'text-on-pink' : gameType ? 'text-on-cobalt' : 'text-paper';

  return (
    <div role="radiogroup" aria-label={ariaLabel} className="relative isolate flex rounded-md border-2 border-ink bg-card p-1">
      <div
        aria-hidden
        className={cn('absolute inset-y-1 left-1 -z-10 rounded-[0.25rem] transition-transform duration-200 ease-out', fill)}
        style={{
          width: `calc((100% - 0.5rem) / ${options.length})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => {
              if (isActive) return;
              triggerHaptic('light');
              onChange(option.value);
              playSound('click_pallo');
            }}
            className={cn(
              'relative flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[0.25rem] px-2 text-[0.95rem] font-bold transition-colors duration-150',
              isActive ? onText : 'text-ink-soft hover:text-ink'
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
