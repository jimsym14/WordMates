'use client';

// Dev-only: open the daily paper in each state without signing in.
import { useState } from 'react';
import { notFound } from 'next/navigation';

import { DailyNewspaperModal } from '@/components/daily/daily-newspaper-modal';

type S = 'won' | 'lost' | 'none';

export default function PaperProof() {
  const [open, setOpen] = useState<S | null>(null);
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <div className="flex gap-3 p-8">
      {(['won', 'lost', 'none'] as const).map((s) => (
        <button key={s} type="button" className="btn-press h-10 bg-card px-4 [--press:3px]" onClick={() => setOpen(s)}>
          {s}
        </button>
      ))}
      <DailyNewspaperModal
        key={open ?? 'x'}
        manualOpen={open !== null}
        preventAutoOpen
        resultState={open === 'won' || open === 'lost' ? open : null}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}
