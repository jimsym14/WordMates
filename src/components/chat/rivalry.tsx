'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, Handshake, Swords } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { MODE_ORDER, modeMeta, type ModeKey } from '@/components/play/mode-meta';
import { socialGet } from '@/lib/social-client';
import type { PairDoc } from '@/lib/play/pairs.server';
import { cn } from '@/lib/utils';

/**
 * You against one friend, game by game: this sitting, today, all time.
 * One fetch per conversation, shared by every game card in it, refreshed
 * whenever a card sees a game finish.
 */

type PairCtx = { pair: PairDoc | null | undefined; other: string; refresh: () => void };
const Ctx = createContext<PairCtx | null>(null);

export function PairProvider({ other, children }: { other: string | null | undefined; children: ReactNode }) {
  const [held, setHeld] = useState<{ other: string; pair: PairDoc | null } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!other) return;
    let on = true;
    socialGet<{ pair: PairDoc | null }>(`/api/pairs?with=${encodeURIComponent(other)}`)
      .then((r) => on && setHeld({ other, pair: r.pair ?? null }))
      .catch(() => on && setHeld({ other, pair: null }));
    return () => {
      on = false;
    };
  }, [other, tick]);
  const pair = other && held?.other === other ? held.pair : undefined;
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const value = useMemo(() => (other ? { pair, other, refresh } : null), [pair, other, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const usePair = () => useContext(Ctx);

export type Span = 'session' | 'day' | 'all';
const SPANS: { id: Span; label: string }[] = [
  { id: 'session', label: 'This sitting' },
  { id: 'day', label: 'Today' },
  { id: 'all', label: 'All time' },
];

export type Line = { mode: ModeKey; kind: 'pvp'; me: number; them: number; draws: number } | { mode: ModeKey; kind: 'coop'; games: number; best: number };

/** Every game you two have a record in, for one span. */
export function pairLines(pair: PairDoc | null | undefined, me: string, other: string, span: Span): Line[] {
  if (!pair || typeof pair !== 'object') return [];
  const out: Line[] = [];
  for (const mode of MODE_ORDER) {
    const v = pair.versus?.[mode];
    if (v && typeof v === 'object') {
      const w = span === 'all' ? { wins: v.wins, draws: v.draws } : span === 'day' ? v.day : v.session;
      if (w && typeof w === 'object') {
        const wins = w.wins && typeof w.wins === 'object' ? w.wins : {};
        const line = { mode, kind: 'pvp' as const, me: Number(wins[me]) || 0, them: Number(wins[other]) || 0, draws: Number(w.draws) || 0 };
        if (span === 'all' || line.me + line.them + line.draws > 0) out.push(line);
      }
    }
    const c = pair.coop?.[mode];
    if (c && typeof c === 'object') {
      const w = span === 'all' ? { games: c.games, best: c.best } : span === 'day' ? c.day : c.session;
      if (w && typeof w === 'object') {
        const games = Number(w.games) || 0;
        const best = Number(w.best) || 0;
        if (span === 'all' || games > 0) out.push({ mode, kind: 'coop', games, best });
      }
    }
  }
  return out;
}

export function totals(lines: Line[]) {
  return lines.reduce(
    (t, l) => (l.kind === 'pvp' ? { ...t, me: t.me + l.me, them: t.them + l.them, draws: t.draws + l.draws } : { ...t, together: t.together + l.games }),
    { me: 0, them: 0, draws: 0, together: 0 }
  );
}

/** One game's record as a short line, for chat cards: "Today 3–1 · Sitting 2–0". */
export function useModeRecord(mode: ModeKey, kind: 'pvp' | 'coop') {
  const ctx = usePair();
  const { userId } = useFirebase();
  if (!ctx || !userId || !ctx.pair) return null;
  const find = (span: Span) => pairLines(ctx.pair, userId, ctx.other, span).find((l) => l.mode === mode && l.kind === kind) ?? null;
  return { session: find('session'), day: find('day'), all: find('all') };
}

/**
 * A slim scoreboard that hangs under a chat's header: the sitting's score (or
 * today's), with the full board a tap away.
 */
export function RivalryStrip({ otherName, hidden }: { otherName: string; hidden?: boolean }) {
  const ctx = usePair();
  const { userId } = useFirebase();
  const { playSound } = useSound();
  const [open, setOpen] = useState(false);
  if (!ctx || !userId || !ctx.pair || hidden) return null;
  const session = totals(pairLines(ctx.pair, userId, ctx.other, 'session'));
  const day = totals(pairLines(ctx.pair, userId, ctx.other, 'day'));
  const all = totals(pairLines(ctx.pair, userId, ctx.other, 'all'));
  if (all.me + all.them + all.draws + all.together === 0) return null;
  const live = session.me + session.them + session.draws + session.together > 0;
  const head = live ? session : day.me + day.them + day.draws + day.together > 0 ? day : all;
  const label = live ? 'This sitting' : head === day ? 'Today' : 'All time';
  const lead = head.me === head.them ? 'Level' : head.me > head.them ? 'You lead' : `${otherName} leads`;

  return (
    <div className="relative shrink-0 border-b-2 border-ink bg-paper-sunk/70">
      <button
        type="button"
        onClick={() => {
          playSound('click_pallo');
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        className="flex h-10 w-full items-center gap-2 px-3 text-left text-xs font-bold"
      >
        <Swords className="h-3.5 w-3.5 shrink-0" />
        <span className="shrink-0 text-ink-soft">{label}</span>
        <span className="numeral shrink-0 rounded-md border-2 border-ink bg-card px-1.5 text-sm font-black leading-5">
          <span className={cn(head.me > head.them && 'text-kelly-text')}>{head.me}</span>
          <span className="mx-0.5 text-ink-soft">–</span>
          <span className={cn(head.them > head.me && 'text-tomato-text')}>{head.them}</span>
        </span>
        <span className="min-w-0 flex-1 truncate">{lead}</span>
        {live && <span className="hidden shrink-0 text-ink-soft sm:inline">All time {all.me}–{all.them}</span>}
        <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute inset-x-0 top-full z-20 max-h-[60vh] overflow-y-auto border-b-2 border-ink bg-paper px-3 pb-3 pt-2 shadow-print animate-press-in">
          <RivalryBoard pair={ctx.pair} me={userId} other={ctx.other} otherName={otherName} />
        </div>
      )}
    </div>
  );
}

/** The full head-to-head: pick a span, see the total and a tug of war per game. */
export function RivalryBoard({ pair, me, other, otherName, initial = 'all', compact = false }: { pair: PairDoc | null | undefined; me: string; other: string; otherName: string; initial?: Span; compact?: boolean }) {
  const { playSound } = useSound();
  const [span, setSpan] = useState<Span>(initial);
  const lines = pairLines(pair, me, other, span);
  const t = totals(lines);
  return (
    <div>
      <div role="tablist" aria-label="When" className="grid grid-cols-3 gap-1 rounded-full border-2 border-ink bg-card p-0.5">
        {SPANS.map((s) => (
          <button
            key={s.id}
            role="tab"
            type="button"
            aria-selected={span === s.id}
            onClick={() => {
              playSound('click_pallo');
              setSpan(s.id);
            }}
            className={cn(compact ? 'h-7' : 'h-8', 'rounded-full text-xs font-bold transition-colors', span === s.id ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink')}
          >
            {s.label}
          </button>
        ))}
      </div>
      {lines.length === 0 ? (
        <p className={cn(compact ? 'py-4' : 'py-6', 'text-center text-sm text-ink-soft')}>{span === 'session' ? 'No games this sitting yet.' : span === 'day' ? 'No games today yet.' : 'No games together yet.'}</p>
      ) : (
        <>
          <div className={cn(compact ? 'mt-2' : 'mt-3', 'flex items-end justify-between px-1')}>
            <span>
              <span className={cn('numeral block font-black leading-none', compact ? 'text-3xl' : 'text-4xl')}>{t.me}</span>
              <span className="text-[0.7rem] font-bold text-ink-soft">You</span>
            </span>
            <span className="pb-1 text-center text-[0.7rem] font-bold text-ink-soft">
              {t.draws ? `${t.draws} drawn` : ''}
              {t.together ? <span className="block">{t.together} together</span> : null}
            </span>
            <span className="text-right">
              <span className={cn('numeral block font-black leading-none', compact ? 'text-3xl' : 'text-4xl')}>{t.them}</span>
              <span className="block max-w-[8rem] truncate text-[0.7rem] font-bold text-ink-soft">{otherName}</span>
            </span>
          </div>
          {compact ? (
            <ul className="mt-2 grid grid-cols-2 gap-1.5">
              {lines.map((l) => {
                const m = modeMeta(l.mode);
                return (
                  <li key={`${l.mode}-${l.kind}`} className="flex min-w-0 items-center gap-1.5 rounded-lg border-[1.5px] border-ink/20 bg-paper px-1.5 py-1">
                    <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded border-[1.5px] border-ink', m.band)}>
                      {l.kind === 'coop' ? <Handshake className="h-3 w-3" /> : <m.Icon className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 text-[0.66rem] leading-none">
                        <span className="truncate font-bold">{m.name}</span>
                        <span className="numeral shrink-0 font-black">
                          {l.kind === 'pvp' ? `${l.me}–${l.them}` : `${l.games}`}
                        </span>
                      </div>
                      {l.kind === 'pvp' ? (
                        <Tug me={l.me} them={l.them} slim />
                      ) : (
                        <span className="block truncate text-[0.6rem] text-ink-soft">best {l.best}</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {lines.map((l) => {
                const m = modeMeta(l.mode);
                return (
                  <li key={`${l.mode}-${l.kind}`} className="flex items-center gap-2">
                    <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-md border-2 border-ink', m.band)}>
                      {l.kind === 'coop' ? <Handshake className="h-3.5 w-3.5" /> : <m.Icon className="h-3.5 w-3.5" />}
                    </span>
                    <span className="w-[4.6rem] shrink-0 truncate text-xs font-bold">{m.name}</span>
                    {l.kind === 'pvp' ? (
                      <>
                        <span className="numeral w-5 shrink-0 text-right text-sm font-black">{l.me}</span>
                        <Tug me={l.me} them={l.them} />
                        <span className="numeral w-5 shrink-0 text-sm font-black">{l.them}</span>
                      </>
                    ) : (
                      <span className="min-w-0 flex-1 truncate text-xs text-ink-soft">
                        {l.games} together, best {l.best}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** A rope pulled from both ends: your share in pink, theirs in cobalt, a knot at the middle mark. */
function Tug({ me, them, slim = false }: { me: number; them: number; slim?: boolean }) {
  const n = me + them;
  const share = n ? me / n : 0.5;
  return (
    <span className={cn('relative block min-w-0 overflow-hidden rounded-full border border-ink bg-cobalt', slim ? 'mt-1 h-2 w-full' : 'h-3 flex-1 border-2')} aria-hidden>
      <span className="absolute inset-y-0 left-0 bg-pink transition-[width] duration-500" style={{ width: `${share * 100}%` }} />
      <span className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-ink/50" />
    </span>
  );
}
