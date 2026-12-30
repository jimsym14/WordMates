'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onValue, ref, set } from 'firebase/database';
import { Bot, Crown, Globe2, Info, LogOut, Swords, User } from 'lucide-react';

import { GameBanner, type BannerPlayer } from '@/components/game/game-banner';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { PlayerName } from '@/components/profile/player-name';
import { ProfileFrame } from '@/components/profile-frame';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { useVisualViewport } from '@/hooks/use-visual-viewport';
import { socialPost } from '@/lib/social-client';
import { COUNTRY_BY_CODE } from '@/lib/play/geo';
import {
  botOutlineRun,
  buildOutlineDeck,
  COUNTRY_OUTLINES,
  OUTLINE_MAX_TRIES,
  type OutlineRoundLog,
  type OutlineSetup,
} from '@/lib/play/outline';
import { cn } from '@/lib/utils';

import { howToSteps } from './how-to';
import { CountdownOverlay } from './countdown-overlay';
import { LobbyInviteBar } from './lobby-invite-bar';
import { LobbyBotSwitch } from './lobby-bot-switch';
import { RivalStartedBanner } from './invite-friend-button';
import { LiveSpectateCard, LiveSpectateLockedNote } from './live-spectate-card';
import { ResultActions } from '@/components/play/result-actions';
import { ResultStamp } from './result-stamp';
import { ModeInfoPanel } from './mode-kit';
import { OutlineArena } from './outline-arena';
import { PairRecord } from './pair-record';
import type { PlayView } from './use-play';

type OutlineView = PlayView & {
  outline: OutlineSetup & {
    rounds: Record<string, OutlineRoundLog[]>;
    completedCounts?: Record<string, number>;
  };
};

type LiveOutlineState = { doneCount: number; score: number; marks?: ('hit' | 'miss')[]; finished: boolean };

function useOutlineLive(playId: string, other: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<LiveOutlineState | null>(null);
  useEffect(() => {
    if (!rtdb || !other) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${other}/outline`),
      (snap) => setLive((snap.val() as LiveOutlineState | null) ?? null),
      () => {}
    );
  }, [rtdb, playId, other]);
  return live;
}

function useOutlinePublish(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (payload: LiveOutlineState) => {
      if (!rtdb || !userId) return;
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/outline`), payload).catch(() => {});
    },
    [rtdb, userId, playId]
  );
}

export function OutlinePlayRoom({
  view,
  me,
  act,
  setView,
  refresh,
  bump,
  here,
  focused = {},
  connected = true,
  players,
  onLeave,
}: {
  view: OutlineView;
  me: string;
  act: (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
  here: Record<string, boolean>;
  focused?: Record<string, boolean>;
  connected?: boolean;
  players?: BannerPlayer[];
  onLeave: () => void;
}) {
  const isPlayer = view.players.includes(me);
  const other = view.players.find((p) => p !== me) ?? null;
  const social = view.style === 'pvp';
  const live = useOutlineLive(view.id, social && isPlayer ? other : null);
  const { keyboardOpen } = useVisualViewport();
  const started = Boolean(view.startedAt[me]) || view.style !== 'pvp';
  const running = isPlayer && view.status !== 'done' && started && !view.finishedAt[me];
  const detail = `${view.outline.region} · ${view.outline.count} outlines`;

  let body: React.ReactNode;
  if (!isPlayer) {
    if (view.status === 'open') body = <JoinOutlineCard view={view} act={act} />;
    else if (view.status === 'done') body = <OutlineResults view={view} me={me} spectator />;
    else body = <div className="mt-16 text-center font-display text-2xl font-bold">Both seats are taken.</div>;
  } else if (view.status === 'done') {
    body = <OutlineResults view={view} me={me} />;
  } else if (view.finishedAt[me]) {
    body = <OutlineWaiting view={view} me={me} other={other} live={live} act={act} onLeave={onLeave} />;
  } else if (!started) {
    body = <OutlineReady view={view} me={me} other={other} act={act} onLeave={onLeave} />;
  } else if (running) {
    body = <OutlineRunning view={view} me={me} other={other} live={live} act={act} setView={setView} refresh={refresh} bump={bump} />;
  }

  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-2xl flex-col px-4 pb-safe',
        running ? 'h-[var(--app-h,100dvh)] overflow-hidden' : 'min-h-[100dvh]'
      )}
    >
      <GameBanner
        className="px-0"
        title="Borderline"
        onBack={onLeave}
        compact={running && keyboardOpen}
        mode={{ icon: view.style === 'pvp' ? Swords : view.style === 'bot' ? Bot : User, label: view.style === 'pvp' ? '1v1 Duel' : view.style === 'bot' ? 'Vs bot' : 'Expedition', detail }}
        players={players}
      >
        {view.status !== 'done' && (
          <MatchStatusBar
            connected={connected}
            peerName={other && social ? (view.names[other] ?? 'Opponent') : null}
            peerHere={other ? Boolean(here[other]) : undefined}
            peerFocused={other ? Boolean(focused[other]) : undefined}
            className="mb-1"
          />
        )}
      </GameBanner>
      {body}
    </div>
  );
}

function JoinOutlineCard({ view, act }: { view: OutlineView; act: (a: string, e?: Record<string, unknown>) => Promise<PlayView> }) {
  const { playSound } = useSound();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const host = view.names[view.createdBy] ?? 'A friend';
  const join = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t join');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="mx-auto mt-8 w-full max-w-md">
      <div className="sheet p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-kelly text-on-kelly shadow-print-sm">
          <Globe2 className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Borderline Duel</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> challenged you
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {view.outline.region} · {view.outline.count} country outlines
        </p>
        {err && <p className="mt-3 text-sm font-bold text-tomato">{err}</p>}
        <button type="button" disabled={busy} onClick={() => void join()} className="btn-press mt-5 h-12 w-full bg-kelly text-on-kelly [--press:4px]">
          {busy ? 'Joining…' : 'Accept challenge'}
        </button>
      </div>
    </section>
  );
}

function OutlineReady({
  view,
  me,
  other,
  act,
  onLeave,
}: {
  view: OutlineView;
  me: string;
  other: string | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const { playSound, playCue } = useSound();
  const [count, setCount] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  useScrollLock(count !== null || info);

  useEffect(() => {
    if (count === null) return;
    playCue({ kind: 'countdown', step: count });
    if (count === 0) {
      void act('start').catch(() => setCount(null));
      return;
    }
    const t = window.setTimeout(() => setCount((c) => (c === null ? null : c - 1)), 700);
    return () => window.clearTimeout(t);
  }, [count, act, playCue]);

  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const isOpenSoloHost = view.status === 'open' && view.createdBy === me && view.style === 'pvp' && view.players.length === 1;
  return (
    <section className="mx-auto mt-2.5 w-full max-w-md space-y-2.5 pb-6">
      <div className="sheet overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
        <div className="bg-kelly px-4 py-2.5 text-on-kelly">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[0.68rem] font-extrabold opacity-85">{view.outline.region}</p>
              <h2 className="font-display text-xl font-black leading-none">{view.outline.count} outlines</h2>
            </div>
            <button
              type="button"
              onClick={() => setInfo(true)}
              className="inline-flex h-7 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-xs font-bold text-ink"
            >
              <Info className="h-3 w-3" /> Rules
            </button>
          </div>
        </div>
        <div className="px-3.5 py-2 text-center text-xs font-semibold text-ink-soft">
          Same exact country outlines for both players. Fewest guesses wins ties.
        </div>
      </div>

      {view.status === 'open' && (
        <LobbyInviteBar
          code={view.id}
          url={url}
          isPrivate={!view.isPublic}
          canToggleVisibility={view.createdBy === me}
          onToggleVisibility={(nextPublic) => act('visibility', { isPublic: nextPublic })}
          initialInvitedUids={view.invitedUids ?? []}
          inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Borderline', url }}
        />
      )}
      {other && (
        <RivalStartedBanner
          rivalName={view.names[other] ?? 'Your rival'}
          rivalStarted={Boolean(view.startedAt[other])}
          rivalFinished={Boolean(view.finishedAt[other])}
        />
      )}
      {other && view.startedAt[other] && !view.finishedAt[other] && (
        <LiveSpectateLockedNote rivalName={view.names[other] ?? 'Your rival'} />
      )}
      {other && <PairRecord other={other} otherName={view.names[other]} mode="outline" kind="pvp" />}

      {isOpenSoloHost && (
        <LobbyBotSwitch
          variant="card"
          onConfirm={(bot) => act('switch_to_bot', { bot })}
          onSolo={() => act('switch_to_solo')}
        />
      )}

      <div className="space-y-1.5">
        <button
          type="button"
          disabled={count !== null}
          onClick={() => {
            playSound('ready');
            setCount(3);
          }}
          className="btn-press h-12 w-full bg-kelly text-base text-on-kelly [--press:4px]"
        >
          Start expedition
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-xs font-bold text-ink-soft hover:border-tomato hover:text-tomato"
        >
          <LogOut className="h-3.5 w-3.5" /> Leave lobby
        </button>
      </div>

      {info && (
        <div className="fixed inset-0 z-50">
          <ModeInfoPanel open onClose={() => setInfo(false)} accent="kelly" title="Borderline" steps={howToSteps('outline')} />
        </div>
      )}
      <CountdownOverlay count={count} accent="kelly" />
    </section>
  );
}

function OutlineRunning({
  view,
  me,
  other,
  live,
  act,
  setView,
  refresh,
  bump,
}: {
  view: OutlineView;
  me: string;
  other: string | null;
  live: LiveOutlineState | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const publish = useOutlinePublish(view.id);
  const deck = useMemo(
    () => buildOutlineDeck(view.seed, view.outline.region, view.outline.count, view.outline.difficulty ?? 'standard'),
    [view.seed, view.outline.region, view.outline.count, view.outline.difficulty]
  );

  const myRounds = useMemo(() => view.outline.rounds[me] ?? [], [view.outline.rounds, me]);
  const isRoundDone = (rd?: OutlineRoundLog | null) =>
    Boolean(rd && (rd.solved || rd.skipped || rd.guesses.length >= OUTLINE_MAX_TRIES));

  const initialIndex = useMemo(() => {
    const len = myRounds.length;
    if (len === 0) return 0;
    const last = myRounds[len - 1];
    return isRoundDone(last) ? Math.min(deck.length - 1, len) : len - 1;
  }, [myRounds, deck.length]);

  const [index, setIndex] = useState(initialIndex);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [finalRoundOverride, setFinalRoundOverride] = useState<OutlineRoundLog | null>(null);
  const pendingFinalViewRef = useRef<OutlineView | null>(null);

  const myScore = useMemo(() => myRounds.reduce((s, r) => s + r.points, 0), [myRounds]);
  const doneCount = useMemo(() => myRounds.filter((r) => isRoundDone(r)).length, [myRounds]);

  useEffect(() => {
    if (view.style !== 'pvp') return;
    const marks: ('hit' | 'miss')[] = myRounds
      .filter((r) => isRoundDone(r))
      .map((r) => (r.solved ? 'hit' : 'miss'));
    publish({ doneCount, score: myScore, marks, finished: doneCount >= deck.length });
  }, [view.style, publish, myRounds, doneCount, myScore, deck.length]);

  // Bot live pace.
  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    if (view.style !== 'bot') return;
    const t0 = view.startedAt[me] ?? Date.now();
    const t = window.setInterval(() => setElapsedMs(Date.now() - t0), 1000);
    return () => window.clearInterval(t);
  }, [view.style, view.startedAt, me]);

  const botRun = useMemo(
    () => (view.style === 'bot' ? botOutlineRun(view.seed, view.outline, view.bot ?? 'steady') : null),
    [view.style, view.seed, view.outline, view.bot]
  );
  const botSoFar = botRun ? botRun.steps.filter((s) => s.at <= elapsedMs) : [];
  const rivalDone = view.style === 'bot' ? botSoFar.length : (live?.doneCount ?? (other ? view.outline.completedCounts?.[other] ?? 0 : 0));
  const rivalScore = view.style === 'bot' ? botSoFar.reduce((s, x) => s + x.points, 0) : (live?.score ?? null);
  const rivalName = view.style === 'bot' ? 'Bot' : other ? (view.names[other] ?? 'Rival') : null;

  const country = deck[Math.min(index, deck.length - 1)];
  const curLog = finalRoundOverride ?? myRounds[index];
  const roundDone = isRoundDone(curLog);

  const handleGuess = async (guess: string) => {
    if (busy || roundDone) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await socialPost<{ round: OutlineRoundLog; view: OutlineView }>(`/api/play/${view.id}`, {
        action: 'outline_guess',
        index,
        guess,
      });
      bump();
      if (res.view.finishedAt[me] || res.view.status === 'done') {
        pendingFinalViewRef.current = res.view;
        setFinalRoundOverride(res.round);
      } else {
        setView(res.view);
      }
      if (res.round.solved) {
        playSound('success_green');
        triggerHaptic('success');
      } else if (res.round.guesses.length >= OUTLINE_MAX_TRIES) {
        playSound('cancel');
        triggerHaptic('warning');
      }
    } catch (e) {
      playSound('cancel');
      setErr(e instanceof Error ? e.message : 'Pick a country from the list');
    } finally {
      setBusy(false);
    }
  };

  const handleSkip = async () => {
    if (busy || roundDone) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await socialPost<{ round: OutlineRoundLog; view: OutlineView }>(`/api/play/${view.id}`, {
        action: 'outline_skip',
        index,
      });
      bump();
      if (res.view.finishedAt[me] || res.view.status === 'done') {
        pendingFinalViewRef.current = res.view;
        setFinalRoundOverride(res.round);
      } else {
        setView(res.view);
      }
      playSound('cancel');
      triggerHaptic('light');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t skip outline');
    } finally {
      setBusy(false);
    }
  };

  const handleHint = async () => {
    if (busy || roundDone) return;
    setBusy(true);
    setErr(null);
    try {
      await act('outline_hint', { index });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t unlock hint');
    } finally {
      setBusy(false);
    }
  };

  const handleNext = () => {
    if (index + 1 >= deck.length) {
      if (pendingFinalViewRef.current) {
        const finalView = pendingFinalViewRef.current;
        pendingFinalViewRef.current = null;
        setFinalRoundOverride(null);
        setView(finalView);
      } else {
        void refresh();
      }
    } else {
      setFinalRoundOverride(null);
      setIndex((i) => i + 1);
    }
  };

  if (!country) return null;

  return (
    <div className="mt-1 flex min-h-0 flex-1 flex-col gap-1.5 pb-1">
      {err && (
        <p className="mx-auto w-full max-w-md shrink-0 rounded-lg border-2 border-tomato bg-tomato/15 px-3 py-1 text-center text-xs font-bold text-tomato">
          {err}
        </p>
      )}
      <OutlineArena
        country={country}
        guesses={curLog?.guesses ?? []}
        hintsUsed={curLog?.hintsUsed ?? 0}
        roundIndex={index}
        totalRounds={deck.length}
        score={myScore}
        done={roundDone}
        solved={Boolean(curLog?.solved)}
        skipped={Boolean(curLog?.skipped)}
        pointsEarned={curLog?.points ?? 0}
        busy={busy}
        fit
        onGuess={(g) => void handleGuess(g)}
        onUnlockHint={() => void handleHint()}
        onSkip={() => void handleSkip()}
        onNext={handleNext}
        nextLabel={index + 1 >= deck.length ? 'Finish' : 'Next'}
        topSlot={
          rivalName && (view.style === 'pvp' || view.style === 'bot') ? (
            <div className="flex items-center justify-between rounded-xl border-[1.5px] border-ink/25 bg-card/90 px-3 py-1 text-xs font-extrabold">
              <span className="truncate text-kelly">{rivalName}</span>
              <span className="numeral text-ink-soft">
                {rivalDone}/{deck.length}
                {rivalScore !== null ? ` · ${rivalScore.toLocaleString()} pts` : ''}
              </span>
            </div>
          ) : null
        }
      />
    </div>
  );
}

function OutlineWaiting({
  view,
  me,
  other,
  live,
  act,
  onLeave,
}: {
  view: OutlineView;
  me: string;
  other: string | null;
  live: LiveOutlineState | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const myRounds = useMemo(() => view.outline.rounds[me] ?? [], [view.outline.rounds, me]);
  const score = myRounds.reduce((s, r) => s + r.points, 0);
  const hits = myRounds.filter((r) => r.solved).length;
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-4 text-center">
      <p className="font-display text-3xl font-extrabold">Expedition complete!</p>
      <p className="numeral text-5xl font-black">{score.toLocaleString()}</p>
      <p className="text-sm font-bold text-ink-soft">
        {hits}/{view.outline.count} outlines solved
      </p>
      {other && view.startedAt[other] && !view.finishedAt[other] && (
        <LiveSpectateCard
          playId={view.id}
          otherUid={other}
          otherName={view.names[other] ?? 'Rival'}
          mode="outline"
          total={view.outline.count}
          myScore={score}
        />
      )}
      <p className="text-sm font-semibold text-ink-soft">
        {other
          ? `Waiting for ${view.names[other] ?? 'your rival'} (${live?.doneCount ?? view.outline.completedCounts?.[other] ?? 0}/${view.outline.count} done). You can head back — we’ll ping you!`
          : 'Waiting for an opponent to join.'}
      </p>
      {!other && view.status === 'open' && view.style === 'pvp' && view.createdBy === me && (
        <LobbyBotSwitch variant="card" settled onConfirm={(bot) => act('switch_to_bot', { bot })} onSolo={() => act('switch_to_solo')} />
      )}
      <button
        type="button"
        onClick={onLeave}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft hover:border-tomato hover:text-tomato"
      >
        <LogOut className="h-4 w-4" /> Leave to front page
      </button>
    </section>
  );
}

function OutlineResults({ view, me, spectator }: { view: OutlineView; me: string; spectator?: boolean }) {
  const fx = useFx();
  const { claim } = useRewards();
  const r = view.result;
  const other = view.players.find((p) => p !== me) ?? null;
  const left = spectator ? view.players[0] : me;
  const right = view.style === 'bot' ? 'bot' : spectator ? (view.players[1] ?? null) : other;
  const nameOf = (p: string | null) => (p === 'bot' ? 'Bot' : p ? (view.names[p] ?? 'Player') : '');
  const scoreOf = (p: string | null) => (p === 'bot' ? (r?.bot?.score ?? 0) : p ? (r?.scores[p] ?? 0) : 0);
  const outcome = spectator || view.style === 'solo' ? null : r?.winner === 'draw' ? 'draw' : r?.winner === me ? 'win' : 'loss';

  const fired = useRef(false);
  useEffect(() => {
    if (fired.current || !r || spectator) return;
    fired.current = true;
    const pay = () => void claim({ source: 'play', id: view.id });
    if (outcome) {
      void fx
        .fire({
          kind: 'game', recapKey: JSON.stringify([me, view.id]),
          outcome,
          mode: view.style === 'bot' ? 'solo' : 'pvp',
          title: outcome === 'win' ? 'You win!' : outcome === 'loss' ? `${nameOf(right)} wins` : 'Dead heat',
          detail: `${scoreOf(left).toLocaleString()} to ${scoreOf(right).toLocaleString()}`,
        })
        .then(pay);
    } else {
      pay();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);


  const myRounds = view.outline.rounds[left] ?? [];

  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-5 pt-2 pb-10">
      <div className="pt-2 text-center">
        {outcome && <ResultStamp outcome={outcome} />}
        {view.style === 'solo' && <p className="kicker">Expedition finished</p>}
      </div>

      <div className={cn('grid items-end gap-3 text-center', right ? 'grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]' : 'grid-cols-1')}>
        {[left, ...(right ? [right] : [])].map((p, idx) => (
          <div key={p} className="contents">
            {idx === 1 && <span className="pb-6 font-display text-xl font-black text-ink-soft">vs</span>}
            <div className="min-w-0 animate-press-in" style={{ '--d': `${idx * 100}ms` } as CSSProperties}>
              {p !== 'bot' && <ProfileFrame uid={p} name={nameOf(p)} size={56} tone={idx ? 'cobalt' : 'pink'} className="mb-1.5" />}
              <p className="truncate font-display text-base font-bold">{p === 'bot' ? 'Bot' : <PlayerName uid={p} name={nameOf(p)} />}</p>
              <p className="numeral flex items-center justify-center gap-1 text-[clamp(1.6rem,8vw,2.25rem)] font-black">
                {r?.winner === p && <Crown className="h-5 w-5 fill-sun text-ink" />}
                {scoreOf(p).toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </div>

      {!spectator && (
        <div className="space-y-2">
          <ResultActions
            id={view.id}
            rematchId={view.rematchId}
            label={view.style === 'pvp' ? 'Rematch' : 'Play again'}
            tone="bg-kelly text-on-kelly"
          />
        </div>
      )}

      <div className="sheet-flat rounded-xl border-2 border-ink bg-card p-3.5 shadow-print-sm">
        <p className="kicker mb-2.5 text-xs">Outline recap</p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {myRounds.map((rd, i) => {
            const c = COUNTRY_BY_CODE.get(rd.code);
            return (
              <li
                key={`${rd.code}-${i}`}
                className={cn(
                  'rounded-lg border-[1.5px] p-2 text-center',
                  rd.solved ? 'border-kelly bg-kelly/10' : rd.skipped ? 'border-ink/30 bg-paper-sunk/60' : 'border-tomato bg-tomato/10'
                )}
              >
                <svg viewBox="0 0 240 200" className="mx-auto h-12 w-full">
                  <path d={COUNTRY_OUTLINES[rd.code] ?? ''} className={cn('stroke-ink', rd.solved ? 'fill-kelly' : rd.skipped ? 'fill-ink-soft' : 'fill-tomato')} strokeWidth="2.5" />
                </svg>
                <p className="mt-1 truncate text-xs font-extrabold">{c?.name ?? rd.code}</p>
                <p className="numeral text-[0.65rem] font-bold text-ink-soft">
                  {rd.solved ? `${rd.guesses.length}/6 · +${rd.points}` : rd.skipped ? 'Skipped' : 'Missed'}
                </p>
              </li>
            );
          })}
        </ul>
      </div>


    </section>
  );
}
