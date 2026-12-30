'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onValue, ref, set } from 'firebase/database';
import { BookOpen, Bot, Crown, Info, LayoutGrid, LogOut, Swords, User } from 'lucide-react';

import { GameBanner, type BannerPlayer } from '@/components/game/game-banner';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { PlayerName } from '@/components/profile/player-name';
import { ProfileFrame } from '@/components/profile-frame';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { socialPost } from '@/lib/social-client';
import {
  botConnectionsRun,
  CONNECTIONS_MAX_MISTAKES,
  connectionsPuzzleById,
  type ConnectionsClientState,
  type ConnectionsGroup,
} from '@/lib/play/connections';
import { cn } from '@/lib/utils';

import { ConnectionsBoard } from './connections-board';
import { GamePanel } from './game-surface';
import { howToSteps } from './how-to';
import { CountdownOverlay } from './countdown-overlay';
import { LobbyInviteBar } from './lobby-invite-bar';
import { LobbyBotSwitch } from './lobby-bot-switch';
import { RivalStartedBanner } from './invite-friend-button';
import { LiveSpectateCard, LiveSpectateLockedNote } from './live-spectate-card';
import { ResultActions } from '@/components/play/result-actions';
import { ResultStamp } from './result-stamp';
import { WordInspectorModal } from './word-inspector-modal';
import { ModeInfoPanel } from './mode-kit';
import { PairRecord } from './pair-record';
import type { PlayView } from './use-play';

type ConnectionsView = PlayView & { connections: ConnectionsClientState };
type LiveConnectionsState = { solved: number; mistakes: number; score: number; solvedTiers?: number[]; done: boolean };

function useConnectionsLive(playId: string, other: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<LiveConnectionsState | null>(null);
  useEffect(() => {
    if (!rtdb || !other) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${other}/connections`),
      (snap) => setLive((snap.val() as LiveConnectionsState | null) ?? null),
      () => {},
    );
  }, [rtdb, playId, other]);
  return live;
}

function useConnectionsPublish(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (payload: LiveConnectionsState) => {
      if (!rtdb || !userId) return;
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/connections`), payload).catch(() => {});
    },
    [rtdb, userId, playId],
  );
}

export function ConnectionsPlayRoom({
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
  view: ConnectionsView;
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
  const live = useConnectionsLive(view.id, social && isPlayer ? other : null);
  const started = Boolean(view.connections.myStartedAt) || view.style !== 'pvp';
  const running = isPlayer && view.status !== 'done' && started && !view.finishedAt[me];

  let body: React.ReactNode = null;
  if (!isPlayer) {
    if (view.status === 'open') body = <JoinConnectionsCard view={view} act={act} />;
    else if (view.status === 'done') body = <ConnectionsResults view={view} me={me} spectator />;
    else body = <div className="mt-16 text-center font-display text-2xl font-bold">Both seats are taken.</div>;
  } else if (view.status === 'done') {
    body = <ConnectionsResults view={view} me={me} />;
  } else if (view.finishedAt[me]) {
    body = <ConnectionsWaiting view={view} me={me} other={other} live={live} act={act} onLeave={onLeave} />;
  } else if (!started) {
    body = <ConnectionsReady view={view} me={me} other={other} act={act} onLeave={onLeave} />;
  } else if (running) {
    body = (
      <ConnectionsRunning
        view={view}
        me={me}
        other={other}
        live={live}
        act={act}
        setView={setView}
        refresh={refresh}
        bump={bump}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Headlines"
        onBack={onLeave}
        mode={{
          icon: view.style === 'pvp' ? Swords : view.style === 'bot' ? Bot : User,
          label: view.style === 'pvp' ? '1v1 Duel' : view.style === 'bot' ? 'Vs bot' : 'Solo',
          detail: view.connections.puzzleTitle,
        }}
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

function JoinConnectionsCard({
  view,
  act,
}: {
  view: ConnectionsView;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
}) {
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
      <div className="sheet board-paper p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-cobalt text-on-cobalt shadow-print-sm">
          <LayoutGrid className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Headlines 1v1 Duel</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> challenged you
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          Same 16 tiles, 4 hidden groups, 4 mistakes max.
        </p>
        {err && <p className="mt-3 text-sm font-bold text-tomato">{err}</p>}
        <button type="button" disabled={busy} onClick={() => void join()} className="btn-press mt-5 h-12 w-full bg-cobalt text-on-cobalt [--press:4px]">
          {busy ? 'Joining…' : 'Accept challenge'}
        </button>
      </div>
    </section>
  );
}

function ConnectionsReady({
  view,
  me,
  other,
  act,
  onLeave,
}: {
  view: ConnectionsView;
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
      <div className="sheet board-paper overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
        <div className="bg-cobalt px-4 py-2.5 text-on-cobalt">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[0.68rem] font-extrabold opacity-85">Edition ready</p>
              <h2 className="font-display text-xl font-black leading-none">{view.connections.puzzleTitle}</h2>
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
          Identical 4×4 board for both players. Higher score wins; fewer mistakes and faster time break ties.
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
          inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Headlines', url }}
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
      {other && <PairRecord other={other} otherName={view.names[other]} mode="connections" kind="pvp" />}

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
          className="btn-press h-12 w-full bg-cobalt text-base text-on-cobalt [--press:4px]"
        >
          Start Headlines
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
          <ModeInfoPanel open onClose={() => setInfo(false)} accent="cobalt" title="Headlines" steps={howToSteps('connections')} />
        </div>
      )}
      <CountdownOverlay count={count} accent="cobalt" />
    </section>
  );
}

function ConnectionsRunning({
  view,
  me,
  other,
  live,
  act,
  setView,
  refresh,
  bump,
}: {
  view: ConnectionsView;
  me: string;
  other: string | null;
  live: LiveConnectionsState | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const publish = useConnectionsPublish(view.id);

  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'warn' | 'bad' } | null>(null);
  const [finalOverlay, setFinalOverlay] = useState<{
    solvedGroups: ConnectionsGroup[];
    mistakes: number;
    score: number;
    won: boolean;
  } | null>(null);
  const pendingFinalViewRef = useRef<ConnectionsView | null>(null);

  const myRun = view.connections.myRun;
  const activeSolved = finalOverlay ? finalOverlay.solvedGroups : view.connections.solvedGroups;
  const activeMistakes = finalOverlay ? finalOverlay.mistakes : (myRun?.mistakes ?? 0);
  const activeScore = finalOverlay ? finalOverlay.score : (myRun?.score ?? 0);

  // Publish live progress only when guesses/mistakes/score change.
  useEffect(() => {
    if (view.style !== 'pvp') return;
    publish({
      solved: myRun?.solvedTiers.length ?? 0,
      mistakes: myRun?.mistakes ?? 0,
      score: myRun?.score ?? 0,
      solvedTiers: myRun?.solvedTiers ?? [],
      done: Boolean(myRun?.finishedAt || finalOverlay),
    });
  }, [view.style, publish, myRun?.solvedTiers, myRun?.mistakes, myRun?.score, myRun?.finishedAt, finalOverlay]);

  // Bot live ticker.
  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    if (view.style !== 'bot') return;
    const t0 = view.connections.myStartedAt ?? Date.now();
    const t = window.setInterval(() => setElapsedMs(Date.now() - t0), 1000);
    return () => window.clearInterval(t);
  }, [view.style, view.connections.myStartedAt]);

  const botRun = useMemo(() => {
    if (view.style !== 'bot') return null;
    const puzzle = connectionsPuzzleById(view.connections.puzzleId);
    if (!puzzle) return null;
    return botConnectionsRun(puzzle, view.seed, view.bot ?? 'steady');
  }, [view.style, view.connections.puzzleId, view.seed, view.bot]);

  const botSteps = botRun ? botRun.steps.filter((s) => s.at <= elapsedMs) : [];
  const botSolved = botSteps.filter((s) => s.solvedTier !== null).length;
  const botScore = botSteps.length > 0 ? botSteps[botSteps.length - 1].scoreAfter : 0;

  const rivalName = view.style === 'bot' ? 'Bot' : other ? (view.names[other] ?? 'Rival') : null;
  const rivalSolved = view.style === 'bot' ? botSolved : (live?.solved ?? view.connections.rivalProgress?.solved ?? 0);
  const rivalScore = view.style === 'bot' ? botScore : (live?.score ?? view.connections.rivalProgress?.score ?? null);

  const handleSubmit = async (words: string[]) => {
    if (busy || finalOverlay) return;
    setBusy(true);
    try {
      const res = await socialPost<{
        ok: boolean;
        oneAway?: boolean;
        message?: string;
        view: ConnectionsView;
      }>(`/api/play/${view.id}`, { action: 'connections_guess', words });
      bump();
      const finishedNow = Boolean(res.view.finishedAt[me] || res.view.status === 'done');
      if (finishedNow) {
        pendingFinalViewRef.current = res.view;
        setFinalOverlay({
          solvedGroups: res.view.connections.solvedGroups,
          mistakes: res.view.connections.myRun?.mistakes ?? activeMistakes,
          score: res.view.connections.myRun?.score ?? activeScore,
          won: Boolean(res.view.connections.myRun?.won),
        });
      } else {
        setView(res.view);
      }

      if (res.ok) {
        playSound('success_green');
        triggerHaptic('success');
        setFeedback({ text: finishedNow ? 'Edition complete!' : 'Headline locked!', tone: 'good' });
      } else {
        playSound('cancel');
        triggerHaptic('warning');
        setFeedback({ text: res.message ?? 'Not quite.', tone: res.oneAway ? 'warn' : 'bad' });
        setShake(true);
        window.setTimeout(() => setShake(false), 380);
      }
    } catch {
      void refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleHint = async () => {
    if (busy || finalOverlay || myRun?.hintWords) return;
    setBusy(true);
    try {
      await act('connections_hint');
      setFeedback({ text: 'Two tiles highlighted (−150 pts).', tone: 'warn' });
    } catch {
      void refresh();
    } finally {
      setBusy(false);
    }
  };

  const finishScreen = () => {
    if (pendingFinalViewRef.current) {
      const finalView = pendingFinalViewRef.current;
      pendingFinalViewRef.current = null;
      setView(finalView);
    } else {
      void refresh();
    }
  };

  return (
    <div className="mt-3">
      <ConnectionsBoard
        title={view.connections.puzzleTitle}
        tiles={view.connections.tiles}
        solvedGroups={activeSolved}
        mistakes={activeMistakes}
        score={activeScore}
        hintWords={myRun?.hintWords ?? null}
        hintUsed={Boolean(myRun?.hintWords)}
        done={Boolean(finalOverlay)}
        won={Boolean(finalOverlay?.won)}
        busy={busy}
        feedback={feedback}
        shake={shake}
        onSubmit={(w) => void handleSubmit(w)}
        onHint={() => void handleHint()}
        onNext={finishScreen}
        nextLabel="See results"
        topSlot={
          rivalName && (view.style === 'pvp' || view.style === 'bot') ? (
            <div className="game-panel flex items-center justify-between px-3 py-1.5 text-xs font-extrabold">
              <span className="truncate text-cobalt">{rivalName}</span>
              <span className="numeral text-ink-soft">
                {rivalSolved}/4 groups
                {rivalScore !== null ? ` · ${rivalScore.toLocaleString()} pts` : ''}
              </span>
            </div>
          ) : null
        }
      />
    </div>
  );
}

function ConnectionsWaiting({
  view,
  me,
  other,
  live,
  act,
  onLeave,
}: {
  view: ConnectionsView;
  me: string;
  other: string | null;
  live: LiveConnectionsState | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const myRun = view.connections.myRun;
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-4 text-center">
      <p className="font-display text-3xl font-extrabold">
        {myRun?.won ? 'Front page cleared!' : 'Edition closed!'}
      </p>
      <p className="numeral text-5xl font-black">{(myRun?.score ?? 0).toLocaleString()}</p>
      <p className="text-sm font-bold text-ink-soft">
        {myRun?.solvedTiers.length ?? 0}/4 groups · {myRun?.mistakes ?? 0}/{CONNECTIONS_MAX_MISTAKES} mistakes
      </p>
      {other && view.startedAt[other] && !view.finishedAt[other] && (
        <LiveSpectateCard
          playId={view.id}
          otherUid={other}
          otherName={view.names[other] ?? 'Rival'}
          mode="connections"
          myScore={myRun?.score ?? 0}
        />
      )}
      <p className="text-sm font-semibold text-ink-soft">
        {other
          ? `Waiting for ${view.names[other] ?? 'your rival'} (${live?.solved ?? view.connections.rivalProgress?.solved ?? 0}/4 groups). Safe to leave — we’ll notify you!`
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

function ConnectionsResults({
  view,
  me,
  spectator,
}: {
  view: ConnectionsView;
  me: string;
  spectator?: boolean;
}) {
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

  const [inspectWord, setInspectWord] = useState<string | null>(null);
  const allWords = useMemo(
    () =>
      Array.from(
        new Set(
          [...view.connections.solvedGroups]
            .sort((a, b) => a.tier - b.tier)
            .flatMap((g) => g.words.filter((w) => /^[a-z-]{2,}$/i.test(w)))
        )
      ),
    [view.connections.solvedGroups]
  );


  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-5 pt-5 pb-10">
      <div className="text-center">
        {outcome && <ResultStamp outcome={outcome} />}
        {view.style === 'solo' && <p className="kicker">{view.connections.puzzleTitle}</p>}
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
            label={view.style === 'pvp' ? 'Rematch' : 'New edition'}
            tone="bg-cobalt text-on-cobalt"
          />
        </div>
      )}

      <GamePanel className="space-y-2 p-4">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="kicker text-xs">Full solution · {view.connections.puzzleTitle}</p>
          <span className="inline-flex items-center gap-1 text-[0.65rem] font-bold text-ink-soft">
            <BookOpen className="h-3 w-3" /> Tap word to inspect
          </span>
        </div>
        {[...view.connections.solvedGroups]
          .sort((a, b) => a.tier - b.tier)
          .map((g) => (
            <div key={g.tier} className={cn(`game-band-${g.tier}`, 'rounded-xl border-2 px-3 py-2 text-center')}>
              <p className="font-display text-sm font-black uppercase">{g.title}</p>
              <div className="mt-1 flex flex-wrap justify-center gap-1">
                {g.words.map((w) =>
                  /^[a-z-]{2,}$/i.test(w) ? (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setInspectWord(w)}
                      className="rounded-md bg-black/15 px-1.5 py-0.5 text-[0.68rem] font-extrabold uppercase underline decoration-current/40 underline-offset-2 transition-colors hover:bg-black/25"
                    >
                      {w}
                    </button>
                  ) : (
                    <span key={w} className="rounded-md bg-black/10 px-1.5 py-0.5 text-[0.68rem] font-extrabold uppercase">
                      {w}
                    </span>
                  )
                )}
              </div>
            </div>
          ))}
      </GamePanel>

      <WordInspectorModal
        word={inspectWord}
        words={allWords}
        onSelectWord={setInspectWord}
        onClose={() => setInspectWord(null)}
      />


    </section>
  );
}
