import { CornerDownLeft, Delete } from 'lucide-react';

import { cn } from '@/lib/utils';

const SAMPLES: { letter: string; state?: 'correct' | 'present' | 'absent' }[] = [
  { letter: 'A' },
  { letter: 'W', state: 'correct' },
  { letter: 'O', state: 'present' },
  { letter: 'R', state: 'absent' },
];

/**
 * Compact one-row keyboard preview: Enter, one solved (correct), one found
 * (present), one unavailable (absent), and Delete — wearing whichever keyboard
 * skin is currently active. A picture only: nothing to press.
 */
export function KeyboardMirror({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center gap-1 [&_.key]:h-8 [&_.key]:min-w-[2rem] [&_.key]:text-xs sm:[&_.key]:h-9 sm:[&_.key]:min-w-[2.25rem] sm:[&_.key]:text-sm',
        className
      )}
      aria-hidden
    >
      <span className="key key-wide !min-w-[2.75rem] px-2">
        <CornerDownLeft className="h-3.5 w-3.5" />
      </span>
      {SAMPLES.map(({ letter, state }) => (
        <span key={letter} className="key" data-state={state}>
          {letter}
        </span>
      ))}
      <span className="key key-wide !min-w-[2.75rem] px-2">
        <Delete className="h-3.5 w-3.5" />
      </span>
    </span>
  );
}
