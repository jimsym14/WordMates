'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { Crown, Handshake, Lock } from 'lucide-react';

import { useFirebase } from '@/components/firebase-provider';
import { ProfileFrame } from '@/components/profile-frame';
import { ModeArt, modeMeta, type ModeKey } from '@/components/play/mode-meta';
import { useModeRecord, usePair, type Line } from '@/components/chat/rivalry';
import { socialGet } from '@/lib/social-client';
import { ASK_BUDGET, STYLE_LABEL, openSolved, type DuelState } from '@/lib/play/modes';
import type { PlayView } from '@/lib/play/server';
import { cn } from '@/lib/utils';

export const PLAY_LINK = /(?:https?:\/\/[^\s/]+)?\/play\/([A-Za-z0-9_-]{6,})/;

/**
 * A game inside a chat, kept live and dressed as its game: a band in the game's
 * colour with a sliver of its board, who's in, the score or how far along it is,
 * and how you two stand in this game today and this sitting.
 * It refreshes when either player makes a move (the game's live channel), not on a timer.
 */
export function PlayChatCard({ id, mine, onOpen }: { id: string; mine: boolean; onOpen: (href: string) => void }) {
  const { rtdb, userId } = useFirebase();
  const pair = usePair();
  const [view, setView] = useState<PlayView | null>(null);
  const [missing, setMissing] = useState(false);
  const [here, setHere] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    try {
      setView(await socialGet<PlayView>(`/api/play/${id}`));
    } catch {
      setMissing(true);
    }
  }, [id]);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    if (!rtdb) return;
    const base = `games/play_${id}`;
    const off1 = onValue(
      ref(rtdb, `${base}/presence`),
      (s) => {
        const v = (s.val() ?? {}) as Record<string, { online?: boolean }>;
        setHere(Object.fromEntries(Object.entries(v).map(([k, p]) => [k, Boolean(p?.online)])));
      },
      () => {}
    );
    let first = true;
    const off2 = onValue(
      ref(rtdb, `${base}/typing`),
      () => {
        if (!first) void load();
        first = false;
      },
      () => {}
    );
    return () => {
      off1();
      off2();
    };
  }, [rtdb, id, load]);

  // A game finishing changes the head-to-head: ask for it again.
  const wasDone = useRef<boolean | null>(null);
  useEffect(() => {
    if (!view) return;
    const d = view.status === 'done';
    if (wasDone.current === false && d) pair?.refresh();
    wasDone.current = d;
  }, [view, pair]);

  const duel = (view?.duel ?? null) as DuelState | null;
  const mode: ModeKey = !view ? 'classic' : duel || view.variant === 'open' ? 'anything' : view.game;
  const meta = modeMeta(mode);
  const record = useModeRecord(mode, view?.style === 'coop' ? 'coop' : 'pvp');

  if (missing)
    return (
      <div className="w-64 max-w-full rounded-xl border-2 border-dashed border-ink/40 p-3 text-sm text-ink-soft">
        <p className="font-semibold">This game is gone</p>
      </div>
    );
  if (!view)
    return (
      <div className="w-64 max-w-full overflow-hidden rounded-xl border-2 border-ink bg-card" aria-busy>
        <div className="h-[4.25rem] animate-pulse bg-ink/10" />
        <div className="space-y-2 p-3">
          <div className="h-3 w-2/3 animate-pulse rounded bg-ink/10" />
          <div className="h-9 animate-pulse rounded-md bg-ink/[0.07]" />
        </div>
      </div>
    );

  const players = Array.isArray(view.players) ? view.players : [];
  const amPlayer = Boolean(userId && players.includes(userId));
  const inGame = players.filter((p) => here[p]);
  const nameOf = (p: string) => (p === userId ? 'You' : (view.names?.[p] ?? 'Player'));
  const [a, b] = players;
  const r = view.result;
  const done = view.status === 'done';
  const live = view.status === 'live';
  const isImposter = view.game === 'imposter' && Boolean(view.imposter);

  let status = '';
  let action: string | null = null;
  if (isImposter && view.imposter) {
    const imp = view.imposter;
    status =
      imp.phase === 'lobby'
        ? `${players.length}/${imp.config.maxPlayers} seated · ${imp.config.category}`
        : imp.phase === 'reveal'
          ? `Round ${imp.round} unmasked · ${players.length} at the table`
          : `Round ${imp.round} in progress · ${players.length} at the table`;
    action = amPlayer ? 'Rejoin table' : imp.phase === 'lobby' || imp.phase === 'reveal' ? 'Sit down' : 'Peek';
  } else if (done) {
    action = 'See how it went';
    if (duel?.asker) {
      const log = view.qa?.[duel.asker] ?? [];
      status = openSolved(log) ? `${nameOf(duel.asker)} cracked it in ${log.length}` : `The secret held${duel.quitter ? '' : ` for ${ASK_BUDGET}`}`;
    } else if (view.style === 'coop') status = `Team score ${r?.scores?.[a] ?? 0}`;
    else if (r && view.style === 'pvp') status = `Final score ${r.scores?.[a] ?? 0} to ${r.scores?.[b] ?? 0}`;
  } else if (view.status === 'open') {
    status = mine ? 'Waiting for them to sit down' : 'A seat is saved for you';
    action = amPlayer ? 'Open' : 'Join';
  } else {
    if (duel) {
      const log = duel.asker ? (view.qa?.[duel.asker] ?? []) : [];
      status = duel.phase === 'decide' ? 'Tossing for who asks' : duel.phase === 'pick' ? `${nameOf(duel.chooser ?? '')} ${duel.chooser === userId ? 'are' : 'is'} hiding a secret` : `Question ${log.length} of ${ASK_BUDGET}`;
    } else status = inGame.length ? `${inGame.map(nameOf).join(' and ')} playing now` : 'In progress';
    action = amPlayer ? (userId && view.finishedAt?.[userId] ? 'Open' : 'Play') : 'Watch';
  }
  const hot = action === 'Join' || action === 'Play';
  const used = duel?.asker ? (view.qa?.[duel.asker] ?? []).length : 0;

  return (
    <div className="w-64 max-w-full overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print-sm">
      {/* Band: the game's colour and a sliver of its board */}
      <div className={cn('relative flex min-h-[3.4rem] items-center gap-2 overflow-hidden border-b-2 border-ink px-3 py-2', meta.band)}>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 font-display text-base font-black leading-tight">
            <meta.Icon className="h-4 w-4 shrink-0" />
            <span>{meta.name}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[0.7rem] font-bold opacity-90">
            {view.style === 'coop' ? <Handshake className="h-3 w-3" /> : null}
            {duel ? ((view.round ?? 1) > 1 ? `Round ${view.round}` : 'Versus') : STYLE_LABEL[view.style]}
            {live && (
              <span className="inline-flex items-center gap-1 rounded-full bg-paper/90 px-1.5 text-[0.6rem] font-black uppercase tracking-wide text-ink">
                <span className={cn('h-1.5 w-1.5 rounded-full', inGame.length ? 'animate-pulse bg-kelly' : 'bg-ink/40')} /> Live
              </span>
            )}
          </span>
        </span>
        <ModeArt mode={mode} className="shrink-0 origin-right -rotate-3 scale-[0.7]" />
      </div>

      {/* Who won, said plainly */}
      {done && view.style !== 'coop' && r?.winner && (
        <div
          className={cn(
            'flex items-center justify-center gap-1.5 border-b-2 border-ink px-3 py-1.5 font-display text-base font-black',
            r.winner === 'draw' ? 'bg-paper-sunk' : r.winner === userId ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato'
          )}
        >
          {r.winner === 'draw' ? 'A draw' : (
            <>
              <Crown className="h-4 w-4 fill-sun text-ink" /> {r.winner === userId ? 'You won' : `${nameOf(r.winner)} won`}
            </>
          )}
        </div>
      )}

      <div className="p-3">
        {/* Who's in, with scores once it's over */}
        {b ? (
          <div className="flex items-center gap-2">
            <Side uid={a} name={nameOf(a)} score={done && !duel && view.style !== 'coop' ? r?.scores?.[a] : undefined} crown={done && r?.winner === a} lost={done && Boolean(r?.winner) && r?.winner !== 'draw' && r?.winner !== a && view.style !== 'coop'} online={Boolean(here[a])} />
            <span className="shrink-0 font-display text-sm font-black italic text-ink-soft">{view.style === 'coop' ? '&' : 'vs'}</span>
            <Side uid={b} name={nameOf(b)} score={done && !duel && view.style !== 'coop' ? r?.scores?.[b] : undefined} crown={done && r?.winner === b} lost={done && Boolean(r?.winner) && r?.winner !== 'draw' && r?.winner !== b && view.style !== 'coop'} online={Boolean(here[b])} right />
          </div>
        ) : null}

        {duel?.phase === 'play' && live && (
          <span className="mt-2 flex gap-[2px]" aria-hidden>
            {Array.from({ length: ASK_BUDGET }, (_, i) => (
              <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < used ? 'bg-ink' : 'bg-ink/15')} />
            ))}
          </span>
        )}
        {done && duel?.asker && view.theirSecret?.[duel.asker] && (
          <p className="mt-2 flex items-center gap-1.5 text-xs">
            <Lock className="h-3 w-3 shrink-0" /> It was <span className="truncate font-display text-sm font-black">{view.theirSecret[duel.asker]}</span>
          </p>
        )}
        <p className="mt-1.5 text-[0.82rem] font-semibold leading-snug text-ink-soft" aria-live="polite">
          {status}
        </p>

        {action && (
          <button type="button" onClick={() => onOpen(`/play/${id}`)} className={cn('btn-press mt-2 h-8 w-full text-sm [--press:3px]', hot ? meta.band : 'bg-paper')}>
            {action}
          </button>
        )}
      </div>

      {record && <RecordFoot record={record} />}
    </div>
  );
}

function Side({ uid, name, score, crown, lost, online, right }: { uid: string; name: string; score?: number; crown: boolean; lost?: boolean; online: boolean; right?: boolean }) {
  return (
    <span className={cn('flex min-w-0 flex-1 items-center gap-1.5 rounded-lg p-1', right && 'flex-row-reverse text-right', crown && 'bg-sun/30', lost && 'opacity-55')} data-uid={uid}>
      <span className="relative shrink-0">
        <ProfileFrame uid={uid} name={name} size={24} online={online} />
        {crown && <Crown className="absolute -top-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 fill-sun text-ink" aria-label="Winner" />}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-bold leading-tight">{name}</span>
        {score !== undefined && <span className={cn('numeral block font-black leading-none', crown ? 'text-xl' : 'text-base')}>{score}</span>}
      </span>
    </span>
  );
}

/** How you two stand in this game: this sitting if you're mid-session, today, and all time. */
function RecordFoot({ record }: { record: { session: Line | null; day: Line | null; all: Line | null } }) {
  const fmt = (l: Line | null) => (!l ? null : l.kind === 'pvp' ? `${l.me}–${l.them}` : `${l.games} played`);
  const cells = [
    ['Sitting', fmt(record.session)],
    ['Today', fmt(record.day)],
    ['All time', fmt(record.all)],
  ].filter(([, v]) => v) as [string, string][];
  if (!cells.length) return null;
  return (
    <dl className="grid border-t-2 border-dashed border-ink/25 bg-paper-sunk/60" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
      {cells.map(([k, v]) => (
        <div key={k} className="px-2 py-1 text-center">
          <dd className="numeral text-sm font-black leading-none">{v}</dd>
          <dt className="mt-0.5 text-[0.6rem] font-bold text-ink-soft">{k}</dt>
        </div>
      ))}
    </dl>
  );
}
