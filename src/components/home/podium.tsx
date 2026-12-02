'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { Crown, Flame, Medal, Sparkles, Trophy } from 'lucide-react';

import { ProfileFrame } from '@/components/profile-frame';
import { useSound } from '@/components/sound-provider';
import type { LeaderboardStat } from '@/hooks/use-overview-stats';
import { cn } from '@/lib/utils';

/* ── Flames ─────────────────────────────────────────────────────────────── */

/** A cartoon flame that licks upward. Size it with width/height classes. */
export function FlameMark({ className, style, dim }: { className?: string; style?: CSSProperties; dim?: boolean }) {
  return (
    <svg viewBox="0 0 32 44" className={cn('overflow-visible', className)} style={style} aria-hidden>
      <g className="flame">
        <path
          d="M16 1c3 7 12 13 12 25a12 12 0 0 1-24 0c0-6 3-10 6-13 0 4 2 7 4 7-1-7 0-13 2-19Z"
          fill={dim ? 'hsl(var(--ink) / 0.18)' : 'hsl(var(--tomato))'}
          stroke="hsl(var(--line))"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>
      {!dim && (
        <g className="flame-inner">
          <path d="M16 18c2 4 7 7 7 14a7 7 0 0 1-14 0c0-4 2-6 4-8 0 2 1 4 2 4 0-4 0-7 1-10Z" fill="hsl(var(--sun))" />
        </g>
      )}
    </svg>
  );
}

/** A few embers drifting up out of whatever they sit in. */
function Embers({ n = 6 }: { n?: number }) {
  return (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 h-0" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className="ember absolute bottom-0 h-1.5 w-1.5 rounded-full bg-sun"
          style={
            {
              left: `${12 + ((i * 37) % 76)}%`,
              '--dx': `${(i % 2 ? 1 : -1) * (6 + (i % 3) * 5)}px`,
              '--d': `${i * 260}ms`,
              '--t': `${1300 + (i % 3) * 400}ms`,
              boxShadow: '0 0 6px hsl(var(--sun))',
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

/* ── Podium ─────────────────────────────────────────────────────────────── */

const PLACES = [
  { place: 2, h: 'h-16', tone: 'bg-cobalt text-on-cobalt', ring: 'hsl(var(--cobalt))', Icon: Medal },
  { place: 1, h: 'h-24', tone: 'bg-sun text-on-sun', ring: 'hsl(var(--sun))', Icon: Crown },
  { place: 3, h: 'h-11', tone: 'bg-tomato text-on-tomato', ring: 'hsl(var(--tomato))', Icon: Medal },
] as const;

/**
 * Today's and this month's top three, on a winners' podium: rays turning
 * behind first place, flames along its step, and the counts on the blocks.
 */
export function LeaderPodium({
  today,
  month,
  solvedToday,
}: {
  today: LeaderboardStat[];
  month: LeaderboardStat[];
  solvedToday: number | null;
}) {
  const { playSound } = useSound();
  const [range, setRange] = useState<'today' | 'month'>('today');
  const list = range === 'today' ? today : month;
  const byPlace = (p: number) => list[p - 1] ?? null;
  const empty = list.length === 0;

  return (
    <section className="sheet relative overflow-hidden p-4 sm:p-5" aria-labelledby="podium-heading">
      <div className="flex items-center justify-between gap-2">
        <h3 id="podium-heading" className="flex items-center gap-1.5 font-display text-xl font-extrabold">
          <Trophy className="h-5 w-5 text-[hsl(var(--sun-text))]" /> Top players
        </h3>
        <div role="tablist" aria-label="When" className="flex rounded-full border-2 border-ink p-0.5 text-xs font-bold">
          {(
            [
              ['today', 'Today'],
              ['month', 'Month'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              type="button"
              aria-selected={range === k}
              onClick={() => {
                if (range === k) return;
                playSound('click_pallo');
                setRange(k);
              }}
              className={cn('rounded-full px-3 py-1 transition-colors', range === k ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Stage */}
      <div key={range} className="relative mt-3 grid grid-cols-3 items-end gap-1.5 pt-4">
        {/* Rays behind first place */}
        <span className="podium-rays pointer-events-none absolute left-1/2 top-[38%] h-[22rem] w-[22rem] -translate-x-1/2 -translate-y-1/2 rounded-full" aria-hidden />
        {PLACES.map(({ place, h, tone, ring, Icon }, i) => {
          const e = byPlace(place);
          const first = place === 1;
          return (
            <div key={place} className="relative flex min-w-0 flex-col items-center">
              {/* Who */}
              <div className={cn('relative flex flex-col items-center', first ? 'mb-2' : 'mb-1.5')}>
                {first && e && <Icon className="crown-bob absolute -top-5 h-6 w-6 fill-sun text-ink" />}
                <span className="rounded-full p-[3px]" style={{ background: e ? ring : 'transparent' }}>
                  {e ? (
                    <ProfileFrame name={e.displayName} size={first ? 54 : 42} />
                  ) : (
                    <span className={cn('grid place-items-center rounded-full border-2 border-dashed border-ink/40 text-ink-soft', first ? 'h-[54px] w-[54px]' : 'h-[42px] w-[42px]')}>
                      ?
                    </span>
                  )}
                </span>
                <span className={cn('mt-1 max-w-full truncate px-1 text-center font-bold', first ? 'text-sm' : 'text-xs')}>
                  {e ? e.displayName : 'Open'}
                </span>
              </div>
              {/* Step */}
              <div
                className={cn('podium-step relative w-full rounded-t-md border-2 border-b-0 border-ink', h, tone)}
                style={{ '--d': `${[180, 0, 320][i]}ms` } as CSSProperties}
              >
                {first && e && (
                  <>
                    <span className="absolute -top-3.5 left-1 flex" aria-hidden>
                      <FlameMark className="h-6 w-5" style={{ '--d': '0ms' } as CSSProperties} />
                    </span>
                    <span className="absolute -top-3.5 right-1 flex" aria-hidden>
                      <FlameMark className="h-6 w-5" style={{ '--d': '300ms' } as CSSProperties} />
                    </span>
                    <Embers n={5} />
                  </>
                )}
                <span className="flex h-full flex-col items-center justify-center leading-none">
                  <span className={cn('numeral font-black', first ? 'text-3xl' : 'text-xl')}>{place}</span>
                  {e && <span className="mt-0.5 text-[0.7rem] font-bold opacity-90">{e.count} {e.count === 1 ? 'win' : 'wins'}</span>}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="h-1.5 rounded-b-md border-2 border-t-0 border-ink bg-ink/20" aria-hidden />

      {empty && <p className="mt-3 text-center text-sm text-ink-soft">{range === 'today' ? 'No winners yet today. Take the top step.' : 'Nobody has won this month yet.'}</p>}

      {range === 'today' && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-md bg-ink/[0.05] px-3 py-2">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-pink" /> Words solved today
          </span>
          <span className="numeral text-2xl font-black">{solvedToday != null ? solvedToday.toLocaleString() : '—'}</span>
        </div>
      )}
    </section>
  );
}

/* ── Record ─────────────────────────────────────────────────────────────── */

/**
 * Your streak, best and total as three printed tiles. The streak tile burns
 * hotter (bigger flame, embers) the longer the streak runs.
 */
export function RecordCard({
  streak,
  best,
  solved,
  action,
}: {
  streak: number;
  best: number;
  solved: number;
  action?: ReactNode;
}) {
  const heat = Math.min(1, streak / 14);
  const flameSize = 1.6 + heat * 1.1; // rem
  return (
    <section className="sheet relative overflow-hidden p-4 sm:p-5" aria-labelledby="record-heading">
      <div className="flex items-center justify-between">
        <h3 id="record-heading" className="font-display text-xl font-extrabold">Your record</h3>
        {action}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {/* Streak */}
        <div
          className={cn(
            'relative flex flex-col items-center overflow-hidden rounded-lg border-2 border-ink px-1 pb-2 pt-1.5 shadow-print-sm -rotate-1',
            streak > 0 ? 'bg-tomato text-on-tomato' : 'bg-paper-sunk text-ink'
          )}
        >
          {streak > 0 && <Embers n={Math.min(7, 2 + streak)} />}
          <FlameMark dim={streak === 0} style={{ width: `${flameSize * 0.75}rem`, height: `${flameSize}rem` }} />
          <dd className="numeral text-[2rem] font-black leading-none">{streak}</dd>
          <dt className="mt-0.5 text-[0.72rem] font-bold opacity-90">day streak</dt>
        </div>
        {/* Best */}
        <div className="flex flex-col items-center rounded-lg border-2 border-ink bg-sun px-1 pb-2 pt-1.5 text-on-sun shadow-print-sm rotate-1">
          <Crown className="h-7 w-7" strokeWidth={2.25} />
          <dd className="numeral text-[2rem] font-black leading-none">{best}</dd>
          <dt className="mt-0.5 text-[0.72rem] font-bold opacity-90">best streak</dt>
        </div>
        {/* Solved */}
        <div className="flex flex-col items-center rounded-lg border-2 border-ink bg-kelly px-1 pb-2 pt-1.5 text-on-kelly shadow-print-sm -rotate-[0.5deg]">
          <span className="flex h-7 items-end gap-[2px]" aria-hidden>
            {[0, 1, 2].map((k) => (
              <span key={k} className="h-4 w-3 rounded-[3px] border-[1.5px] border-current" style={{ transform: `translateY(${k === 1 ? -3 : 0}px)` }} />
            ))}
          </span>
          <dd className="numeral text-[2rem] font-black leading-none">{solved}</dd>
          <dt className="mt-0.5 text-[0.72rem] font-bold opacity-90">dailies solved</dt>
        </div>
      </dl>
      {streak > 0 ? (
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-sm font-semibold">
          <Flame className="h-4 w-4 text-tomato" />
          {streak >= best && best > 0 ? 'Your best run ever. Keep it lit.' : `${Math.max(1, best - streak + 1)} more to beat your best`}
        </p>
      ) : (
        <p className="mt-3 text-center text-sm text-ink-soft">Solve today’s word to light a streak.</p>
      )}
    </section>
  );
}
