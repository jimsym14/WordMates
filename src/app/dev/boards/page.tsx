'use client';

// Dev-only: the word-game boards with sample data, for checking input and layout.
import { useState } from 'react';
import { notFound } from 'next/navigation';

import { RackBoard } from '@/components/play/rack-board';
import { TrailBoard } from '@/components/play/trail-board';
import { OpenAsksBoard } from '@/components/play/open-asks-board';
import type { WordVerdict } from '@/components/play/board-kit';
import { makeBoard, type RackBoard as R, type TrailBoard as T } from '@/lib/play/engine';
import type { OpenQ } from '@/lib/play/modes';

export default function DevBoards() {
  if (process.env.NODE_ENV === 'production') notFound();
  const [found, setFound] = useState<string[]>([]);
  const onWord = async (w: string): Promise<WordVerdict> => {
    if (found.includes(w)) return 'repeat';
    setFound((f) => [...f, w]);
    return 'ok';
  };
  const [qa, setQa] = useState<Record<string, OpenQ[]>>({
    me: [
      { q: 'Is it alive?', guess: false, at: 1, a: 'no' },
      { q: 'Can you hold it?', guess: false, at: 2, a: 'depends', note: 'Only the small ones' },
      { q: 'Is it found near water?', guess: false, at: 3 },
    ],
    them: [{ q: 'Is it bigger than a car?', guess: false, at: 1 }],
  });
  return (
    <div className="mx-auto max-w-2xl space-y-12 px-4 py-6">
      <section>
        <h2 className="mb-3 font-display text-2xl font-bold">Rack</h2>
        <RackBoard board={makeBoard('rack', 'devseed1') as R} found={found} team={[]} dict={null} disabled={false} onWord={onWord} />
      </section>
      <section>
        <h2 className="mb-3 font-display text-2xl font-bold">Trail</h2>
        <TrailBoard board={makeBoard('trail', 'devseed1') as T} found={found} team={[]} dict={null} disabled={false} onWord={onWord} />
      </section>
      <section>
        <h2 className="mb-3 font-display text-2xl font-bold">Twenty-One, anything</h2>
        <OpenAsksBoard
          me="me"
          other="them"
          names={{ me: 'You', them: 'Sam' }}
          qa={qa}
          iWrote="a lighthouse"
          finished={false}
          otherHere
          onAsk={async () => null}
          onAnswer={async (i, a, note) => {
            setQa((q) => ({ ...q, them: q.them.map((x, k) => (k === i ? { ...x, a, note } : x)) }));
            return null;
          }}
        />
      </section>
    </div>
  );
}
