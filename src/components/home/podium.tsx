'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

import { ProfileFrame } from '@/components/profile-frame';
import { useSound } from '@/components/sound-provider';
import type { LeaderboardStat } from '@/hooks/use-overview-stats';
import { cn } from '@/lib/utils';

/* ── Flame ──────────────────────────────────────────────────────────────── */

/** A small printed flame that flickers. Size it with width/height classes. */
export function FlameMark({ className, style, dim }: { className?: string; style?: CSSProperties; dim?: boolean }) {
  return (
    <svg viewBox="0 0 32 44" className={cn('overflow-visible', className)} style={style} aria-hidden>
      <g className={dim ? undefined : 'flame'}>
        <path
          d="M16 1c3 7 12 13 12 25a12 12 0 0 1-24 0c0-6 3-10 6-13 0 4 2 7 4 7-1-7 0-13 2-19Z"
          fill={dim ? 'hsl(var(--ink) / 0.14)' : 'hsl(var(--tomato))'}
          stroke={dim ? 'hsl(var(--ink) / 0.35)' : 'hsl(var(--line))'}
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

/** Counts up from zero once, so numbers land instead of just appearing. */
function useCountUp(target: number, ms = 700) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const span = reduced || target <= 0 ? 0 : ms;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = span ? Math.min(1, (t - t0) / span) : 1;
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}

/* ── Top players ────────────────────────────────────────────────────────── */

const RANK_TONE = [
  { text: 'text-[hsl(var(--sun-text))]', bar: 'bg-sun' },
  { text: 'text-cobalt', bar: 'bg-cobalt' },
  { text: 'text-tomato', bar: 'bg-tomato' },
] as const;

/**
 * Today's and this month's top three as a box score: rank, reader, and a bar
 * for wins measured against the leader. Always three rows, so the card keeps
 * its height whether or not anyone has played yet.
 */
export function TopPlayers({
  today,
  month,
  solvedToday,
  meId,
  className,
}: {
  today: LeaderboardStat[];
  month: LeaderboardStat[];
  solvedToday: number | null;
  meId?: string | null;
  className?: string;
}) {
  const { playSound } = useSound();
  const [range, setRange] = useState<'today' | 'month'>('today');
  const list = range === 'today' ? today : month;
  const max = Math.max(1, ...list.map((e) => e.count));
  const solved = useCountUp(solvedToday ?? 0);

  return (
    <section className={cn('sheet flex flex-col p-4 sm:p-5', className)} aria-labelledby="top-heading">
      <div className="flex items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
        <h3 id="top-heading" className="font-display text-xl font-extrabold">
          Top players
        </h3>
        <div role="tablist" aria-label="When" className="flex gap-3 text-sm font-semibold">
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
              className={cn(
                'relative pb-0.5 transition-colors',
                range === k ? 'text-ink after:absolute after:inset-x-0 after:-bottom-[2px] after:h-[3px] after:rounded-full after:bg-pink' : 'text-ink-soft hover:text-ink'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <ol key={range} className="divide-y divide-ink/15">
        {[0, 1, 2].map((i) => {
          const e = list[i] ?? null;
          const tone = RANK_TONE[i];
          const me = Boolean(e?.playerId && e.playerId === meId);
          return (
            <li
              key={i}
              className={cn('relative flex items-center gap-3 py-2.5 animate-press-in', !e && 'opacity-55')}
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <span className={cn('numeral w-6 shrink-0 text-center font-display text-[1.7rem] font-black italic leading-none', tone.text)}>{i + 1}</span>
              {e ? (
                <ProfileFrame uid={e.playerId} name={e.displayName} size={34} />
              ) : (
                <span className="h-[34px] w-[34px] shrink-0 rounded-full border-2 border-dashed border-ink/35" aria-hidden />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className={cn('truncate font-semibold', !e && 'italic text-ink-soft')}>{e ? e.displayName : 'Open seat'}</span>
                  {me && <span className="shrink-0 rounded-sm bg-pink px-1 text-[0.65rem] font-bold uppercase text-on-pink">You</span>}
                  {i === 0 && e && <FlameMark className="h-4 w-3 shrink-0" />}
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-ink/10">
                  <span
                    className={cn('home-bar block h-full rounded-full', tone.bar)}
                    style={{ width: e ? `${Math.max(8, (e.count / max) * 100)}%` : '0%', animationDelay: `${120 + i * 90}ms` }}
                  />
                </span>
              </span>
              <span className="w-9 shrink-0 text-right">
                <span className="numeral block text-lg font-black leading-none">{e ? e.count : '–'}</span>
                <span className="block text-[0.65rem] text-ink-soft">{e?.count === 1 ? 'win' : 'wins'}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <p className="mt-auto flex items-baseline justify-between border-t-2 border-ink pt-2 text-sm">
        <span className="text-ink-soft">{list.length === 0 ? (range === 'today' ? 'No winners yet today' : 'No winners yet this month') : 'Words solved today'}</span>
        {list.length > 0 && <span className="numeral text-lg font-black">{solvedToday != null ? solved.toLocaleString() : '–'}</span>}
      </p>
    </section>
  );
}

/* ── Record ─────────────────────────────────────────────────────────────── */

type DayResult = 'won' | 'lost' | null;

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

/** The last seven dailies ending today, oldest first. */
function lastWeek(history: Record<string, { result: 'won' | 'lost' }> | undefined, todayKey: string) {
  const end = new Date(`${todayKey}T12:00:00Z`);
  return Array.from({ length: 7 }, (_, k) => {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - (6 - k));
    const key = dayKey(d);
    return {
      key,
      initial: d.toLocaleDateString(undefined, { weekday: 'narrow', timeZone: 'UTC' }),
      result: (history?.[key]?.result ?? null) as DayResult,
      today: key === todayKey,
    };
  });
}

/** Hand-stamped pose per day slot so neighboring editions vary organically in size and tilt. */
const STAMP_POSE = [
  { rot: -6.5, scale: 0.94, dy: 1 },
  { rot: 5.5, scale: 1.03, dy: -1.5 },
  { rot: -4.5, scale: 0.96, dy: 1.5 },
  { rot: 7, scale: 1.04, dy: -1 },
  { rot: -6, scale: 0.95, dy: 1 },
  { rot: 5.5, scale: 1.05, dy: -1.5 },
  { rot: -3.5, scale: 1.09, dy: -1 },
] as const;

/** A tiny folded gazette sheet, either freshly stamped (won/lost), waiting (today) or a quiet unprinted slot. */
function MiniPaper({ result, today }: { result: DayResult; today: boolean }) {
  const stamped = result === 'won' || result === 'lost';
  const fill =
    result === 'won'
      ? 'hsl(var(--kelly))'
      : result === 'lost'
        ? 'hsl(var(--tomato))'
        : today
          ? 'hsl(var(--pink) / 0.08)'
          : 'hsl(var(--ink) / 0.035)';
  const ink =
    result === 'won'
      ? 'hsl(var(--on-kelly))'
      : result === 'lost'
        ? 'hsl(var(--on-tomato))'
        : today
          ? 'hsl(var(--pink))'
          : 'hsl(var(--ink))';
  const edge = stamped
    ? 'hsl(var(--line))'
    : today
      ? 'hsl(var(--pink))'
      : 'hsl(var(--ink) / 0.24)';

  return (
    <svg viewBox="0 0 38 44" className="h-full w-full overflow-visible" aria-hidden>
      {/* Crisp print offset shadow that rotates with stamped editions */}
      {stamped && <rect x="5.5" y="5.5" width="28.5" height="34.5" rx="3" fill="var(--shadow-ink)" opacity="0.65" />}

      {/* Folded second page peeking out on the right for stamped & today's waiting edition */}
      {(stamped || today) && (
        <path
          d="M29.5 6.5h2.2a2 2 0 0 1 2 2v26.8a2.2 2.2 0 0 1-2.2 2.2h-2Z"
          fill={fill}
          stroke={edge}
          strokeWidth={stamped ? 1.8 : 1.5}
          strokeDasharray={stamped ? undefined : '2.5 2'}
          strokeLinejoin="round"
        />
      )}
      {stamped && <path d="M29.5 6.5h2.2a2 2 0 0 1 2 2v26.8a2.2 2.2 0 0 1-2.2 2.2h-2Z" fill={ink} opacity="0.14" />}

      {/* Main front broadsheet */}
      <rect
        x="3"
        y="3"
        width="26.5"
        height="34.5"
        rx="3"
        fill={fill}
        stroke={edge}
        strokeWidth={stamped ? 2 : 1.5}
        strokeDasharray={stamped ? undefined : '3 2.5'}
        strokeLinejoin="round"
      />

      {/* Mini masthead bar + editorial rule */}
      <rect
        x="6.5"
        y="7"
        width="19.5"
        height="3.2"
        rx="1"
        fill={ink}
        opacity={stamped ? 0.85 : today ? 0.55 : 0.14}
      />
      <line
        x1="6.5"
        y1="12.2"
        x2="26"
        y2="12.2"
        stroke={ink}
        strokeWidth="1"
        opacity={stamped ? 0.45 : today ? 0.35 : 0.1}
      />

      {/* Tiny printed photo box + column copy lines */}
      <rect
        x="6.5"
        y="14.6"
        width="7.2"
        height="6.2"
        rx="1"
        fill={ink}
        opacity={stamped ? 0.22 : today ? 0.16 : 0.08}
      />
      <line x1="15.8" y1="15.8" x2="25.4" y2="15.8" stroke={ink} strokeWidth="1.4" strokeLinecap="round" opacity={stamped ? 0.3 : today ? 0.22 : 0.09} />
      <line x1="15.8" y1="18.6" x2="23.8" y2="18.6" stroke={ink} strokeWidth="1.4" strokeLinecap="round" opacity={stamped ? 0.28 : today ? 0.2 : 0.08} />
      <line x1="15.8" y1="21.4" x2="25" y2="21.4" stroke={ink} strokeWidth="1.4" strokeLinecap="round" opacity={stamped ? 0.22 : today ? 0.16 : 0.07} />
      <line x1="6.5" y1="25" x2="17.5" y2="25" stroke={ink} strokeWidth="1.4" strokeLinecap="round" opacity={stamped ? 0.22 : today ? 0.14 : 0.07} />
      <line x1="6.5" y1="28.2" x2="23.5" y2="28.2" stroke={ink} strokeWidth="1.4" strokeLinecap="round" opacity={stamped ? 0.18 : today ? 0.12 : 0.06} />
      <line x1="6.5" y1="31.4" x2="15.5" y2="31.4" stroke={ink} strokeWidth="1.4" strokeLinecap="round" opacity={stamped ? 0.16 : today ? 0.1 : 0.05} />

      {/* Crisp stamped mark on top of the printed page */}
      {result === 'won' && (
        <path
          d="M10.2 24.4 14.8 29l8.6-10.2"
          fill="none"
          stroke={ink}
          strokeWidth="3.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {result === 'lost' && (
        <path
          d="m11.8 19 9.2 9.2m0-9.2-9.2 9.2"
          fill="none"
          stroke={ink}
          strokeWidth="3.1"
          strokeLinecap="round"
        />
      )}
      {!result && today && (
        <text
          x="16.25"
          y="29.5"
          textAnchor="middle"
          fill={ink}
          fontSize="14"
          fontWeight="900"
          fontFamily="var(--font-display), Georgia, serif"
        >
          ?
        </text>
      )}
    </svg>
  );
}

/** The last seven dailies as cute mini newspapers stamped onto a printed press strip. */
export function WeekStrip({
  history,
  todayKey,
  className,
}: {
  history?: Record<string, { result: 'won' | 'lost' }>;
  todayKey: string;
  className?: string;
}) {
  const week = lastWeek(history, todayKey);
  return (
    <div className={cn('daily-week-bay rounded-[5px] border border-ink/15 bg-ink/[0.025] px-2 pb-2 pt-2.5', className)}>
      <ol className="grid grid-cols-7 gap-1" aria-label="Last seven days">
        {week.map((d, idx) => {
          const stamped = d.result === 'won' || d.result === 'lost';
          const pose = STAMP_POSE[idx % STAMP_POSE.length];
          const paperStyle = stamped
            ? ({
                '--rot': `${pose.rot}deg`,
                '--scale': pose.scale,
                '--dy': `${pose.dy}px`,
                '--d': `${idx * 45}ms`,
              } as CSSProperties)
            : d.today
              ? ({ '--rot': '-2.5deg', '--scale': 1.04, '--dy': '-1px' } as CSSProperties)
              : undefined;

          return (
            <li key={d.key} className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  'relative block aspect-[38/44] w-full max-w-[2.45rem]',
                  stamped && 'paper-stamp',
                  !d.result && d.today && 'record-today paper-today'
                )}
                style={paperStyle}
                aria-label={`${d.key}: ${d.result === 'won' ? 'solved' : d.result === 'lost' ? 'missed' : d.today ? 'not played yet' : 'no play'}`}
              >
                <MiniPaper result={d.result} today={d.today} />
              </span>
              <span
                className={cn(
                  'relative text-[0.65rem] leading-none tracking-[0.04em]',
                  d.today
                    ? 'font-extrabold text-ink after:absolute after:-bottom-1 after:left-1/2 after:h-[2px] after:w-2.5 after:-translate-x-1/2 after:rounded-full after:bg-pink'
                    : stamped
                      ? 'font-bold text-ink/85'
                      : 'text-ink-soft/80'
                )}
              >
                {d.initial}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Streak with its flame, then best and total, on one printed line. */
export function StreakLine({ streak, best, solved, action }: { streak: number; best: number; solved: number; action?: ReactNode }) {
  const shown = useCountUp(streak);
  const heat = Math.min(1, streak / 14);
  return (
    <div className="flex items-end gap-2">
      <FlameMark dim={streak === 0} style={{ width: `${1.15 + heat * 0.5}rem`, height: `${1.55 + heat * 0.65}rem` }} />
      <p className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-0.5 leading-none">
        <span>
          <span className="numeral font-display text-[1.9rem] font-black leading-none">{shown}</span>
          <span className="ml-1 text-sm font-semibold">day streak</span>
        </span>
        <span className="text-sm text-ink-soft">
          best <b className="numeral text-ink">{best}</b> · solved <b className="numeral text-ink">{solved}</b>
        </span>
      </p>
      {action}
    </div>
  );
}
