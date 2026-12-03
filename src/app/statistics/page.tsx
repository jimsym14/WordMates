'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useRewards } from '@/components/rewards-provider';
import { useDailyStats } from '@/hooks/use-daily-stats';
import { useGameHistory, type GameHistoryEntry } from '@/hooks/use-game-history';
import { usePlayerNames } from '@/hooks/use-player-names';
import { ratingBand } from '@/lib/ranked/elo';
import { PageBar } from '@/components/page-bar';
import { SectionSwitch } from '@/components/section-switch';
import { BarChart3 as RanksStatsIcon, Trophy as RanksIcon } from 'lucide-react';
import { cn } from '@/lib/utils';


const RANKS_PAGES = [
  { href: '/leaderboard', label: 'Standings', Icon: RanksIcon },
  { href: '/statistics', label: 'My stats', Icon: RanksStatsIcon },
];

type Mode = 'solo' | 'coop' | 'pvp';
const MODE_OF = (g: GameHistoryEntry): Mode =>
  g.gameType === 'solo' ? 'solo' : g.multiplayerMode === 'co-op' ? 'coop' : 'pvp';
const MODE_LABEL: Record<Mode, string> = { solo: 'Solo', coop: 'Co-op', pvp: 'Versus' };
const MODE_INK: Record<Mode, string> = { solo: 'bg-pink', coop: 'bg-kelly', pvp: 'bg-cobalt' };
const RESULT_STATE = { win: 'correct', loss: 'absent', draw: 'present' } as const;

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const shortTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
};

export default function StatisticsPage() {
  const router = useRouter();
  const { db, userId, profile } = useFirebase();
  const { games, loading } = useGameHistory(db, userId);
  const { streak: dailyStreak, maxStreak: dailyBest } = useDailyStats(profile);
  const rewards = useRewards();
  const [shown, setShown] = useState(20);

  const ids = useMemo(() => {
    const s = new Set<string>();
    games.forEach((g) => (Array.isArray(g.players) ? g.players : []).forEach((p) => s.add(p)));
    return Array.from(s);
  }, [games]);
  const { getPlayerName } = usePlayerNames({ db, playerIds: ids });

  const s = useMemo(() => {
    const won = games.filter((g) => g.result === 'win').length;
    const lost = games.filter((g) => g.result === 'loss').length;
    const drawn = games.length - won - lost;

    // Runs (games are newest first).
    let current = 0;
    for (const g of games) {
      if (g.result === 'win') current++;
      else break;
    }
    let best = 0;
    let run = 0;
    for (const g of games) {
      run = g.result === 'win' ? run + 1 : 0;
      best = Math.max(best, run);
    }

    // Solo wins by number of guesses.
    const dist = [0, 0, 0, 0, 0, 0, 0];
    games.forEach((g) => {
      if (g.gameType !== 'solo' || g.result !== 'win') return;
      const n = Array.isArray(g.guesses) ? g.guesses.length : 0;
      if (n >= 1) dist[Math.min(n, 7) - 1]++;
    });
    const soloWins = dist.reduce((a, b) => a + b, 0);
    const avg = soloWins ? dist.reduce((a, c, i) => a + c * (i + 1), 0) / soloWins : null;

    const modes = (['solo', 'coop', 'pvp'] as Mode[]).map((m) => {
      const list = games.filter((g) => MODE_OF(g) === m);
      return {
        mode: m,
        total: list.length,
        win: list.filter((g) => g.result === 'win').length,
        loss: list.filter((g) => g.result === 'loss').length,
        draw: list.filter((g) => g.result === 'draw').length,
      };
    });

    return {
      played: games.length,
      won,
      lost,
      drawn,
      rate: games.length ? Math.round((won / games.length) * 100) : 0,
      current,
      best,
      dist,
      distMax: Math.max(1, ...dist),
      avg,
      modes,
      form: games.slice(0, 20).reverse(),
    };
  }, [games]);

  const nameOf = (id: string) => (id === userId ? profile?.username ?? 'You' : getPlayerName(id) ?? 'Player');
  const rating = rewards.state?.rating ?? null;

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-5xl px-4 pb-safe sm:px-6">
      <PageBar title="Statistics" />

      <header className="text-center">
        <div className="rule-thick" />
        <h1 className="masthead py-2 text-[clamp(2.6rem,11vw,4.6rem)]">Statistics</h1>
        <div className="rule-double" />
        <SectionSwitch className="mt-3" pages={RANKS_PAGES} />
        <p className="py-2 text-sm text-ink-soft">{profile?.username ? `@${profile.username}, last ${Math.min(s.played, 100)} games` : ' '}</p>
      </header>

      {/* Box score */}
      <section className="mt-4 grid grid-cols-2 border-y-[3px] border-ink sm:grid-cols-4" aria-label="Totals">
        <Figure label="Played" value={s.played} d={0} />
        <Figure label="Win rate" value={`${s.rate}%`} d={1} />
        <Figure label="Current run" value={s.current} d={2} />
        <Figure label="Best run" value={s.best} d={3} />
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10">
        <div className="min-w-0 space-y-8">
          {/* Guess distribution */}
          <section aria-labelledby="dist-h">
            <SectionHead id="dist-h" title="Solo solves">
              {s.avg != null && <span className="text-sm text-ink-soft">Average <b className="numeral text-base text-ink">{s.avg.toFixed(1)}</b> guesses</span>}
            </SectionHead>
            <ol className="mt-3 space-y-1.5">
              {s.dist.slice(0, 6).map((n, i) => (
                <li key={i} className="flex items-center gap-2.5">
                  <span className="numeral w-4 text-right text-lg font-bold">{i + 1}</span>
                  <span className="relative h-8 flex-1">
                    <span
                      className={cn(
                        'absolute inset-y-0 left-0 flex min-w-8 origin-left items-center justify-end rounded-[4px] border-2 border-ink px-2 animate-[fx-ray_700ms_cubic-bezier(.3,1.4,.5,1)_both]',
                        n === s.distMax && n > 0 ? 'bg-kelly text-on-kelly shadow-print-sm' : 'bg-card'
                      )}
                      style={{ width: `${Math.max(8, (n / s.distMax) * 100)}%`, animationDelay: `${300 + i * 80}ms` }}
                    >
                      <span className="numeral text-sm font-extrabold">{n}</span>
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* Recent form as a tile row */}
          <section aria-labelledby="form-h">
            <SectionHead id="form-h" title="Recent form">
              <span className="text-sm text-ink-soft">Oldest to newest</span>
            </SectionHead>
            {s.form.length ? (
              <div className="mt-3 grid grid-cols-10 gap-1.5">
                {s.form.map((g, i) => (
                  <span
                    key={g.id}
                    className="tile text-sm"
                    data-state={RESULT_STATE[g.result ?? 'draw'] ?? 'present'}
                    data-reveal="true"
                    style={{ '--d': `${400 + i * 45}ms` } as CSSProperties}
                    title={`${MODE_LABEL[MODE_OF(g)]}, ${g.result}, ${shortDate(g.completedAt)}`}
                  >
                    {g.result === 'win' ? 'W' : g.result === 'loss' ? 'L' : 'D'}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-ink-soft">{loading ? 'Loading…' : 'No finished games yet.'}</p>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-8">
          {/* By mode */}
          <section aria-labelledby="mode-h">
            <SectionHead id="mode-h" title="By mode" />
            <ul className="mt-1 divide-y divide-ink/15">
              {s.modes.map((m, i) => (
                <li key={m.mode} className="py-3">
                  <div className="flex items-baseline justify-between">
                    <span className="flex items-center gap-2 font-display text-lg font-bold">
                      <span className={cn('h-3 w-3 rounded-sm border-[1.5px] border-ink', MODE_INK[m.mode])} aria-hidden />
                      {MODE_LABEL[m.mode]}
                    </span>
                    <span className="numeral text-sm text-ink-soft">
                      {m.win}–{m.loss}
                      {m.mode !== 'solo' ? `–${m.draw}` : ''}
                    </span>
                  </div>
                  <div className="mt-2 flex h-3 overflow-hidden rounded-full border-[1.5px] border-ink bg-ink/[0.05]">
                    {m.total > 0 && (
                      <>
                        <span className="h-full origin-left bg-kelly animate-[fx-ray_600ms_ease-out_both]" style={{ width: `${(m.win / m.total) * 100}%`, animationDelay: `${500 + i * 120}ms` }} />
                        <span className="h-full origin-left bg-sun animate-[fx-ray_600ms_ease-out_both]" style={{ width: `${(m.draw / m.total) * 100}%`, animationDelay: `${600 + i * 120}ms` }} />
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Daily and rating */}
          <section className="sheet-flat grid grid-cols-3 divide-x divide-ink/20 p-4 text-center" aria-label="Daily and rating">
            <div>
              <p className="numeral text-3xl font-extrabold leading-none">{dailyStreak}</p>
              <p className="mt-1 text-xs text-ink-soft">Daily streak</p>
            </div>
            <div>
              <p className="numeral text-3xl font-extrabold leading-none">{dailyBest}</p>
              <p className="mt-1 text-xs text-ink-soft">Daily best</p>
            </div>
            <button type="button" onClick={() => router.push('/leaderboard')} className="group">
              <p className="numeral text-3xl font-extrabold leading-none group-hover:text-pink">{typeof rating?.elo === 'number' ? rating.elo : '—'}</p>
              <p className="mt-1 text-xs text-ink-soft">{typeof rating?.elo === 'number' ? ratingBand(rating.elo) : 'Unrated'}</p>
            </button>
          </section>
        </aside>
      </div>

      {/* Game log */}
      <section className="mt-10" aria-labelledby="log-h">
        <SectionHead id="log-h" title="Game log" />
        {loading ? (
          <div className="mt-3 space-y-2" aria-busy>
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-md bg-ink/[0.06]" />
            ))}
          </div>
        ) : games.length === 0 ? (
          <p className="py-10 text-center text-ink-soft">Finished games show up here.</p>
        ) : (
          <>
            <table className="mt-1 w-full border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-ink text-xs text-ink-soft">
                  <th className="py-2 font-semibold">Date</th>
                  <th className="py-2 font-semibold">Game</th>
                  <th className="hidden py-2 text-right font-semibold sm:table-cell">Guesses</th>
                  <th className="py-2 text-right font-semibold">Result</th>
                </tr>
              </thead>
              <tbody>
                {games.slice(0, shown).map((g) => {
                  const mode = MODE_OF(g);
                  const others = (Array.isArray(g.players) ? g.players : []).filter((p) => p !== userId);
                  return (
                    <tr key={g.id} className="border-b border-ink/15">
                      <td className="py-2.5 pr-3 align-top">
                        <span className="block font-semibold">{shortDate(g.completedAt)}</span>
                        <span className="block text-xs text-ink-soft">{shortTime(g.completedAt)}</span>
                      </td>
                      <td className="py-2.5 pr-3 align-top">
                        <span className="flex items-center gap-2 font-semibold">
                          <span className={cn('h-2.5 w-2.5 shrink-0 rounded-sm border-[1.5px] border-ink', MODE_INK[mode])} aria-hidden />
                          {MODE_LABEL[mode]}
                          {g.wordLength ? <span className="text-xs font-normal text-ink-soft">{g.wordLength} letters</span> : null}
                        </span>
                        {others.length > 0 && (
                          <span className="block truncate text-sm text-ink-soft">
                            {mode === 'coop' ? 'with ' : 'vs '}
                            {others.map(nameOf).join(', ')}
                          </span>
                        )}
                      </td>
                      <td className="numeral hidden py-2.5 text-right align-top text-lg font-bold sm:table-cell">
                        {Array.isArray(g.guesses) ? g.guesses.length : '—'}
                      </td>
                      <td className="py-2.5 text-right align-top">
                        <span
                          className={cn(
                            'stamp text-xs',
                            g.result === 'win' ? 'text-kelly' : g.result === 'loss' ? 'text-tomato' : 'text-ink-soft'
                          )}
                        >
                          {g.result === 'win' ? 'Won' : g.result === 'loss' ? 'Lost' : 'Draw'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {games.length > shown && (
              <button
                type="button"
                onClick={() => setShown((n) => n + 20)}
                className="mx-auto mt-4 block text-sm font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-pink"
              >
                Show more
              </button>
            )}
          </>
        )}
      </section>
      <div className="h-10" />
    </div>
  );
}

function Figure({ label, value, d }: { label: string; value: number | string; d: number }) {
  return (
    <div
      className={cn(
        'px-2 py-4 text-center animate-press-in',
        d % 2 === 1 && 'border-l border-ink/20',
        d >= 2 && 'border-t border-ink/20 sm:border-t-0',
        d === 2 && 'sm:border-l'
      )}
      style={{ '--d': `${80 + d * 90}ms` } as CSSProperties}
    >
      <p className="numeral text-[clamp(2.4rem,8vw,3.4rem)] font-extrabold leading-none">{value}</p>
      <p className="mt-1 text-sm text-ink-soft">{label}</p>
    </div>
  );
}

function SectionHead({ id, title, children }: { id: string; title: string; children?: React.ReactNode }) {
  return (
    <>
      <div className="rule-thick" />
      <div className="flex items-baseline justify-between gap-3 py-2">
        <h2 id={id} className="font-display text-xl font-bold italic">
          {title}
        </h2>
        {children}
      </div>
      <div className="rule" />
    </>
  );
}
