'use client';

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, RefreshCw } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { socialGet } from '@/lib/social-client';
import { ratingBand } from '@/lib/ranked/elo';
import { PageBar } from '@/components/page-bar';
import { SectionSwitch } from '@/components/section-switch';
import { BarChart3 as RanksStatsIcon, Trophy as RanksIcon } from 'lucide-react';
import { cn } from '@/lib/utils';


const RANKS_PAGES = [
  { href: '/leaderboard', label: 'Standings', Icon: RanksIcon },
  { href: '/statistics', label: 'My stats', Icon: RanksStatsIcon },
];

type Row = {
  rank: number;
  uid: string;
  name: string;
  value: number;
  games?: number;
  wins?: number;
  losses?: number;
  draws?: number;
  peak?: number;
  level?: number;
};
type Board = { rows: Row[]; me: { rank: number; value: number; games?: number } | null };
type Kind = 'elo' | 'xp';

const PODIUM = [
  { ink: 'bg-sun', ring: 'hsl(var(--sun))', h: 'h-28' },
  { ink: 'bg-cobalt', ring: 'hsl(var(--cobalt))', h: 'h-20' },
  { ink: 'bg-pink', ring: 'hsl(var(--pink))', h: 'h-14' },
];

const initials = (n: string) => n.replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || '?';

export default function LeaderboardPage() {
  const router = useRouter();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const [kind, setKind] = useState<Kind>('elo');
  const [boards, setBoards] = useState<Partial<Record<Kind, Board>>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [stamp, setStamp] = useState(0);

  const load = useCallback(async (k: Kind) => {
    setLoading(true);
    setError(null);
    try {
      const data = await socialGet<Board>(`/api/leaderboard?kind=${k}&limit=50`);
      setBoards((b) => ({ ...b, [k]: data }));
      setStamp(Date.now());
    } catch {
      setError('Couldn’t load the standings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(kind);
    const id = window.setInterval(() => void load(kind), 30_000);
    return () => window.clearInterval(id);
  }, [kind, load]);

  const board = boards[kind];
  const rows = useMemo(() => board?.rows ?? [], [board]);
  const top = rows[0]?.value ?? 1;
  const floor = kind === 'elo' ? Math.min(...rows.map((r) => r.value), 1000) - 50 : 0;
  const meInTable = rows.some((r) => r.uid === userId);
  const podium = useMemo(() => [rows[1], rows[0], rows[2]], [rows]);

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-3xl px-4 pb-safe sm:px-6">
      <PageBar
        title="Standings"
        extra={
        <button
          type="button"
          onClick={() => void load(kind)}
          className="grid h-10 w-10 place-items-center rounded-md hover:bg-ink/[0.06]"
          aria-label="Refresh"
        >
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
        </button>
        }
      />

      <header className="text-center">
        <div className="rule-thick" />
        <h1 className="masthead py-2 text-[clamp(2.8rem,12vw,5rem)]">Standings</h1>
        <div className="rule-double" />
        <SectionSwitch className="mt-3" pages={RANKS_PAGES} />
      </header>

      {/* Tabs */}
      <div role="tablist" className="mt-4 flex justify-center gap-6">
        {(
          [
            ['elo', 'Rating'],
            ['xp', 'Level'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={kind === k}
            type="button"
            onClick={() => {
              playSound('click_pallo');
              setKind(k);
            }}
            className={cn(
              'relative pb-1 font-display text-xl font-bold transition-colors',
              kind === k ? 'text-ink' : 'text-ink-soft hover:text-ink'
            )}
          >
            {label}
            <span className={cn('absolute inset-x-0 -bottom-0.5 h-[3px] origin-left bg-pink transition-transform duration-300', kind === k ? 'scale-x-100' : 'scale-x-0')} />
          </button>
        ))}
      </div>

      {error && <p className="mt-8 text-center text-tomato">{error}</p>}

      {!board && !error && (
        <div className="mt-10 space-y-2" aria-busy>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-md bg-ink/[0.06]" />
          ))}
        </div>
      )}

      {board && rows.length === 0 && (
        <div className="mt-12 text-center">
          <p className="font-display text-2xl font-bold">No {kind === 'elo' ? 'ranked games' : 'players'} yet</p>
          {kind === 'elo' && <p className="mt-1 text-ink-soft">Start a Ranked game from With friends.</p>}
        </div>
      )}

      {/* Podium */}
      {rows.length > 0 && (
        <section key={`${kind}-${stamp > 0}`} className="mt-8 grid grid-cols-3 items-end gap-2 sm:gap-4" aria-label="Top three">
          {podium.map((r, col) => {
            const place = col === 1 ? 0 : col === 0 ? 1 : 2;
            const p = PODIUM[place];
            if (!r) return <div key={col} />;
            const me = r.uid === userId;
            return (
              <div key={r.uid} className="flex min-w-0 flex-col items-center text-center animate-press-in" style={{ '--d': `${120 + place * 140}ms` } as CSSProperties}>
                <div className="relative">
                  {place === 0 && (
                    <svg viewBox="0 0 100 100" className="absolute -inset-5 h-[calc(100%+2.5rem)] w-[calc(100%+2.5rem)] animate-[fx-spin_18s_linear_infinite]" aria-hidden>
                      {Array.from({ length: 16 }, (_, i) => (
                        <rect key={i} x="48.5" y="0" width="3" height="14" rx="1.5" fill="hsl(var(--sun))" transform={`rotate(${i * 22.5} 50 50)`} />
                      ))}
                    </svg>
                  )}
                  <span
                    className={cn(
                      'relative grid place-items-center rounded-full border-[3px] border-ink font-display font-black text-ink',
                      place === 0 ? 'h-20 w-20 text-2xl' : 'h-16 w-16 text-xl',
                      me ? 'bg-pink text-on-pink' : 'bg-card'
                    )}
                    style={{ boxShadow: `4px 4px 0 ${p.ring}` }}
                  >
                    {initials(r.name)}
                  </span>
                </div>
                <p className={cn('mt-3 w-full truncate font-display font-bold', place === 0 ? 'text-lg' : 'text-base')}>{r.name}</p>
                <p className="numeral text-xl font-extrabold">{r.value.toLocaleString()}</p>
                {kind === 'elo' && <p className="text-xs text-ink-soft">{ratingBand(r.value)}</p>}
                {kind === 'xp' && r.level != null && <p className="text-xs text-ink-soft">Level {r.level}</p>}
                <div className={cn('halftone mt-2 grid w-full place-items-center rounded-t-md border-2 border-b-0 border-ink', p.ink, p.h)}>
                  <span className="numeral text-4xl font-black text-ink">{place + 1}</span>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Table */}
      {rows.length > 3 && (
        <section className="border-t-[3px] border-ink">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-ink text-xs text-ink-soft">
                <th className="w-10 py-2 font-semibold">#</th>
                <th className="py-2 font-semibold">Player</th>
                {kind === 'elo' && <th className="hidden py-2 text-center font-semibold sm:table-cell">W–L–D</th>}
                <th className="w-[38%] py-2 text-right font-semibold">{kind === 'elo' ? 'Rating' : 'XP'}</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(3).map((r, i) => {
                const me = r.uid === userId;
                const pct = Math.max(6, ((r.value - floor) / Math.max(1, top - floor)) * 100);
                return (
                  <tr
                    key={r.uid}
                    className={cn('border-b border-ink/15 animate-press-in', me && 'bg-pink/10')}
                    style={{ '--d': `${500 + Math.min(i, 15) * 35}ms` } as CSSProperties}
                  >
                    <td className="numeral py-2.5 text-lg font-bold text-ink-soft">{r.rank}</td>
                    <td className="py-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink text-xs font-black', me ? 'bg-pink text-on-pink' : 'bg-card')}>
                          {initials(r.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{r.name}{me && <span className="ml-1.5 text-xs text-pink">you</span>}</span>
                          <span className="block text-xs text-ink-soft">{kind === 'elo' ? ratingBand(r.value) : `Level ${r.level ?? 1}`}</span>
                        </span>
                      </div>
                    </td>
                    {kind === 'elo' && (
                      <td className="numeral hidden py-2.5 text-center text-sm sm:table-cell">
                        {r.wins ?? 0}–{r.losses ?? 0}–{r.draws ?? 0}
                      </td>
                    )}
                    <td className="py-2.5">
                      <div className="flex items-center justify-end gap-2">
                        <span className="relative hidden h-2.5 flex-1 overflow-hidden rounded-full bg-ink/[0.07] sm:block">
                          <span
                            className={cn('absolute inset-y-0 left-0 origin-left rounded-full animate-[fx-ray_700ms_ease-out_both]', me ? 'bg-pink' : 'bg-cobalt')}
                            style={{ width: `${pct}%`, animationDelay: `${600 + i * 35}ms` }}
                          />
                        </span>
                        <span className="numeral w-16 text-right text-lg font-extrabold">{r.value.toLocaleString()}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* You, if outside the table */}
      {board?.me && !meInTable && (
        <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] mt-6 sm:bottom-3 flex items-center gap-3 rounded-md border-2 border-ink bg-card px-4 py-3 shadow-print">
          <span className="numeral text-xl font-black">#{board.me.rank}</span>
          <span className="flex-1 font-semibold">You</span>
          <span className="numeral text-xl font-extrabold">{board.me.value.toLocaleString()}</span>
        </div>
      )}
      <div className="h-10" />
    </div>
  );
}
