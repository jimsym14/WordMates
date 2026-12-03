import { CornerDownLeft, Delete } from 'lucide-react';

import { cn } from '@/lib/utils';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
/** A few played letters, so the marked keys show too. */
const MARKS: Record<string, 'correct' | 'present' | 'absent'> = { w: 'correct', o: 'present', r: 'absent', d: 'correct', s: 'present' };

/** The whole keyboard in miniature, wearing whichever keyboard style is on. A picture only: nothing to press. */
export function KeyboardMirror({ className }: { className?: string }) {
  return (
    <span className={cn('flex flex-col gap-[5px] [&_.key]:h-7 [&_.key]:text-xs sm:[&_.key]:h-9 sm:[&_.key]:text-sm', className)} aria-hidden>
      {ROWS.map((row, r) => (
        <span key={row} className={cn('flex gap-1', r === 1 && 'px-[4.5%]')}>
          {r === 2 && (
            <span className="key key-wide">
              <CornerDownLeft className="h-3.5 w-3.5" />
            </span>
          )}
          {row.split('').map((letter) => (
            <span key={letter} className="key" data-state={MARKS[letter]}>
              {letter}
            </span>
          ))}
          {r === 2 && (
            <span className="key key-wide">
              <Delete className="h-3.5 w-3.5" />
            </span>
          )}
        </span>
      ))}
    </span>
  );
}
