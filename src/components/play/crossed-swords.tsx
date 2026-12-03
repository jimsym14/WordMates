'use client';

import { Sword } from 'lucide-react';

import { cn } from '@/lib/utils';

/** Ranked's mark: two blades that swing in and cross. `armed` replays the clash and keeps them sparring. */
export function CrossedSwords({ armed, className }: { armed: boolean; className?: string }) {
  return (
    <span className={cn('swords', className)} data-armed={armed} aria-hidden>
      <Sword className="sword sword-l" strokeWidth={2.5} />
      <Sword className="sword sword-r" strokeWidth={2.5} />
    </span>
  );
}
