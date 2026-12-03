'use client';

import { useEffect, useState } from 'react';

import { useFirebase } from '@/components/firebase-provider';
import { socialGet } from '@/lib/social-client';
import { WORD_GAME_BY_ID, type WordGameId } from '@/lib/play/modes';
import type { PairDoc } from '@/lib/play/pairs.server';
import { cn } from '@/lib/utils';

export const modeName = (mode: string) => (mode === 'classic' ? 'Classic' : mode === 'anything' ? 'Anything' : WORD_GAME_BY_ID.get(mode as WordGameId)?.name ?? mode);

/** Your running score and today's score with one player, for one game. */
export function PairRecord({ other, otherName, mode, kind, pair: given }: { other: string; otherName: string; mode: string; kind: 'pvp' | 'coop'; pair?: PairDoc | null }) {
  const { userId } = useFirebase();
  const [pair, setPair] = useState<PairDoc | null | undefined>(given);
  useEffect(() => {
    if (given !== undefined) return;
    let on = true;
    socialGet<{ pair: PairDoc | null }>(`/api/pairs?with=${encodeURIComponent(other)}`)
      .then((r) => on && setPair(r.pair))
      .catch(() => on && setPair(null));
    return () => {
      on = false;
    };
  }, [other, given]);
  if (!userId || pair === undefined) return <div className="h-[5.5rem] animate-pulse rounded-md bg-ink/[0.05]" />;

  if (kind === 'coop') {
    const r = pair?.coop?.[mode];
    return (
      <div className="sheet-flat p-4">
        <p className="kicker">{modeName(mode)} together</p>
        <div className="mt-2 grid grid-cols-3 divide-x divide-ink/20 text-center">
          <Cell label="Games" value={r?.games ?? 0} />
          <Cell label="Best" value={r?.best ?? 0} />
          <Cell label="Today" value={r?.day.games ?? 0} />
        </div>
      </div>
    );
  }
  const r = pair?.versus?.[mode];
  const line = (wins: Record<string, number> | undefined, draws: number | undefined) => ({
    me: wins?.[userId] ?? 0,
    them: wins?.[other] ?? 0,
    draws: draws ?? 0,
  });
  const all = line(r?.wins, r?.draws);
  const day = line(r?.day.wins, r?.day.draws);
  return (
    <div className="sheet-flat p-4">
      <p className="kicker">{modeName(mode)}: you and {otherName}</p>
      <div className="mt-2 grid grid-cols-2 divide-x divide-ink/20 text-center">
        <Score label="All time" {...all} />
        <Score label="Today" {...day} />
      </div>
    </div>
  );
}

function Score({ label, me, them, draws }: { label: string; me: number; them: number; draws: number }) {
  return (
    <div className="px-2">
      <p className="numeral text-3xl font-black leading-none">
        <span className={cn(me > them && 'text-kelly')}>{me}</span>
        <span className="mx-1 text-ink-soft">–</span>
        <span className={cn(them > me && 'text-tomato')}>{them}</span>
      </p>
      <p className="mt-1 text-xs text-ink-soft">
        {label}
        {draws ? `, ${draws} drawn` : ''}
      </p>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="numeral text-2xl font-black leading-none">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-ink-soft">{label}</p>
    </div>
  );
}
