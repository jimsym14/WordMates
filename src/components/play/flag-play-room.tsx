'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onValue, ref, set } from 'firebase/database';
import { Bot, Check, Crown, Flag, Info, LogOut, Swords, User, X } from 'lucide-react';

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
  botFlagRun,
  buildFlagDeck,
  COUNTRY_BY_CODE,
  FLAG_RULES,
  flagChoicesFor,
  type FlagAnswerLog,
  type FlagSetup,
} from '@/lib/play/geo';
import { cn } from '@/lib/utils';

import { FlagArena, type FlagFeedback } from './flag-arena';
import { howToSteps } from './how-to';
import { CountdownOverlay } from './countdown-overlay';
import { LobbyInviteBar } from './lobby-invite-bar';
import { LobbyBotSwitch } from './lobby-bot-switch';
import { RivalStartedBanner } from './invite-friend-button';
import { LiveSpectateCard, LiveSpectateLockedNote } from './live-spectate-card';
import { ResultActions } from '@/components/play/result-actions';
import { ResultStamp } from './result-stamp';
import { ModeInfoPanel } from './mode-kit';
import { PairRecord } from './pair-record';
import type { PlayView } from './use-play';

type FlagView = PlayView & {
  flags: FlagSetup & {
    answers: Record<string, FlagAnswerLog[]>;
    answerCounts?: Record<string, number>;
  };
};

type LiveFlagState = { doneCount: number; score: number; marks?: ('hit' | 'miss')[]; finished: boolean };

function useFlagLive(playId: string, other: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<LiveFlagState | null>(null);
  useEffect(() => {
    if (!rtdb || !other) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${other}/flags`),
      (snap) => setLive((snap.val() as LiveFlagState | null) ?? null),
      () => {}
    );
  }, [rtdb, playId, other]);
  return live;
}

function useFlagPublish(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (payload: LiveFlagState) => {
      if (!rtdb || !userId) return;
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/flags`), payload).catch(() => {});
    },
    [rtdb, userId, playId]
  );
}

export function FlagPlayRoom({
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
  view: FlagView;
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
  const live = useFlagLive(view.id, social && isPlayer ? other : null);
  const myAnswers = view.flags.answers[me] ?? [];
  const started = Boolean(view.startedAt[me]) || view.style !== 'pvp';
  const running = isPlayer && view.status !== 'done' && started && !view.finishedAt[me];
  const detail = `${view.flags.region} · ${view.flags.count} flags`;

  let body: React.ReactNode;
  if (!isPlayer) {
    if (view.status === 'open') body = <JoinFlagCard view={view} act={act} />;
    else if (view.status === 'done') body = <FlagResults view={view} me={me} spectator />;
    else body = <div className="mt-16 text-center font-display text-2xl font-bold">Both seats are taken.</div>;
  } else if (view.status === 'done') {
    body = <FlagResults view={view} me={me} />;
  } else if (view.finishedAt[me]) {
    body = <FlagWaiting view={view} me={me} other={other} live={live} act={act} onLeave={onLeave} />;
  } else if (!started) {
    body = <FlagReady view={view} me={me} other={other} act={act} onLeave={onLeave} />;
  } else if (running) {
    body = <FlagRunning view={view} me={me} other={other} live={live} myAnswers={myAnswers} setView={setView} refresh={refresh} bump={bump} />;
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Flag Dash"
        onBack={onLeave}
        mode={{ icon: view.style === 'pvp' ? Swords : view.style === 'bot' ? Bot : User, label: view.style === 'pvp' ? '1v1 Duel' : view.style === 'bot' ? 'Vs bot' : 'Sprint', detail }}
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

function JoinFlagCard({ view, act }: { view: FlagView; act: (a: string, e?: Record<string, unknown>) => Promise<PlayView> }) {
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
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-cobalt text-on-cobalt shadow-print-sm">
          <Flag className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Flag Dash Duel</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> challenged you
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {view.flags.region} · {view.flags.count} flags · {view.flags.inputMode === 'type' ? 'Type It' : '4 Choices'}
        </p>
        {err && <p className="mt-3 text-sm font-bold text-tomato">{err}</p>}
        <button type="button" disabled={busy} onClick={() => void join()} className="btn-press mt-5 h-12 w-full bg-cobalt text-on-cobalt [--press:4px]">
          {busy ? 'Joining…' : 'Accept challenge'}
        </button>
      </div>
    </section>
  );
}

function FlagReady({
  view,
  me,
  other,
  act,
  onLeave,
}: {
  view: FlagView;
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
        <div className="bg-cobalt px-4 py-2.5 text-on-cobalt">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[0.68rem] font-extrabold opacity-85">{view.flags.region}</p>
              <h2 className="font-display text-xl font-black leading-none">{view.flags.count} flags · {view.flags.inputMode === 'type' ? 'Type It' : '4 Choices'}</h2>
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
          Same exact flags in the same order for both players. Speed and streaks stack points.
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
          inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Flag Dash', url }}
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
      {other && <PairRecord other={other} otherName={view.names[other]} mode="flags" kind="pvp" />}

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
          Start sprint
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
          <ModeInfoPanel open onClose={() => setInfo(false)} accent="cobalt" title="Flag Dash" steps={howToSteps('flags')} />
        </div>
      )}
      <CountdownOverlay count={count} accent="cobalt" />
    </section>
  );
}

function FlagRunning({
  view,
  me,
  other,
  live,
  myAnswers,
  setView,
  refresh,
  bump,
}: {
  view: FlagView;
  me: string;
  other: string | null;
  live: LiveFlagState | null;
  myAnswers: FlagAnswerLog[];
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const publish = useFlagPublish(view.id);
  const deck = useMemo(() => buildFlagDeck(view.seed, view.flags.region, view.flags.count), [view.seed, view.flags.region, view.flags.count]);

  const [index, setIndex] = useState(myAnswers.length);
  const [feedback, setFeedback] = useState<FlagFeedback | null>(null);
  const [busy, setBusy] = useState(false);
  const pendingFinalViewRef = useRef<FlagView | null>(null);

  const myScore = useMemo(() => myAnswers.reduce((s, a) => s + a.points, 0), [myAnswers]);
  const myStreak = useMemo(() => {
    let s = 0;
    for (let i = myAnswers.length - 1; i >= 0; i--) {
      if (myAnswers[i].correct) s++;
      else break;
    }
    return s;
  }, [myAnswers]);

  // Publish progress ONLY when my answer count or score changes (zero 1Hz write storm!).
  useEffect(() => {
    if (view.style !== 'pvp') return;
    publish({
      doneCount: myAnswers.length,
      score: myScore,
      marks: myAnswers.map((a) => (a.correct ? 'hit' : 'miss')),
      finished: myAnswers.length >= deck.length,
    });
  }, [view.style, publish, myAnswers, myScore, deck.length]);

  // Bot live pace.
  const [elapsedSinceStart, setElapsedSinceStart] = useState(0);
  useEffect(() => {
    if (view.style !== 'bot') return;
    const t0 = view.startedAt[me] ?? Date.now();
    const t = window.setInterval(() => setElapsedSinceStart(Date.now() - t0), 1000);
    return () => window.clearInterval(t);
  }, [view.style, view.startedAt, me]);

  const botRun = useMemo(
    () => (view.style === 'bot' ? botFlagRun(view.seed, view.flags, view.bot ?? 'steady') : null),
    [view.style, view.seed, view.flags, view.bot]
  );
  const botSoFar = botRun ? botRun.steps.filter((s) => s.at <= elapsedSinceStart) : [];
  const rivalCount = view.style === 'bot' ? botSoFar.length : (live?.doneCount ?? (other ? view.flags.answerCounts?.[other] ?? 0 : 0));
  const rivalScore = view.style === 'bot' ? botSoFar.reduce((s, x) => s + x.points, 0) : (live?.score ?? null);
  const rivalName = view.style === 'bot' ? 'Bot' : other ? (view.names[other] ?? 'Rival') : null;

  const country = deck[Math.min(index, deck.length - 1)];
  const choices = useMemo(
    () => (country && view.flags.inputMode === 'choices' ? flagChoicesFor(country, view.seed, index) : []),
    [country, view.flags.inputMode, view.seed, index]
  );

  const handleGuess = async (guess: string, elapsedMs: number, hintUsed: boolean) => {
    if (busy || feedback || !country) return;
    setBusy(true);
    try {
      const res = (await socialPost<{
        entry: FlagAnswerLog;
        correctCode: string;
        correctName: string;
        fact: string;
        view: FlagView;
      }>(`/api/play/${view.id}`, {
        action: 'flag_answer',
        index,
        guess,
        elapsedMs,
        hintUsed,
      }));
      bump();
      if (res.view.finishedAt[me] || res.view.status === 'done') {
        pendingFinalViewRef.current = res.view;
      } else {
        setView(res.view);
      }
      if (res.entry.correct) {
        playSound('success_green');
        triggerHaptic('success');
      } else {
        playSound('cancel');
        triggerHaptic('warning');
      }
      setFeedback({
        correct: res.entry.correct,
        correctCode: res.correctCode,
        correctName: res.correctName,
        fact: res.fact,
        points: res.entry.points,
        pickedCode: view.flags.inputMode === 'choices' ? guess : null,
      });
    } catch {
      void refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleNext = useCallback(() => {
    setFeedback(null);
    if (index + 1 >= deck.length) {
      if (pendingFinalViewRef.current) {
        const finalView = pendingFinalViewRef.current;
        pendingFinalViewRef.current = null;
        setView(finalView);
      } else {
        void refresh();
      }
    } else {
      setIndex((i) => i + 1);
    }
  }, [index, deck.length, setView, refresh]);

  if (!country) return null;

  return (
    <div className="mt-3">
      <FlagArena
        country={country}
        choices={choices}
        inputMode={view.flags.inputMode}
        index={index}
        total={deck.length}
        streak={myStreak}
        score={myScore}
        disabled={busy}
        feedback={feedback}
        onGuess={(g, ms, h) => void handleGuess(g, ms, h)}
        onNext={handleNext}
        topSlot={
          rivalName && (view.style === 'pvp' || view.style === 'bot') ? (
            <div className="flex items-center justify-between rounded-xl border-[1.5px] border-ink/25 bg-card/90 px-3 py-1.5 text-xs font-extrabold">
              <span className="truncate text-cobalt">{rivalName}</span>
              <span className="numeral text-ink-soft">
                {rivalCount}/{deck.length}
                {rivalScore !== null ? ` · ${rivalScore.toLocaleString()} pts` : ''}
              </span>
            </div>
          ) : null
        }
      />
    </div>
  );
}

function FlagWaiting({
  view,
  me,
  other,
  live,
  act,
  onLeave,
}: {
  view: FlagView;
  me: string;
  other: string | null;
  live: LiveFlagState | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const myAnswers = view.flags.answers[me] ?? [];
  const score = myAnswers.reduce((s, a) => s + a.points, 0);
  const hits = myAnswers.filter((a) => a.correct).length;
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-4 text-center">
      <p className="font-display text-3xl font-extrabold">Sprint complete!</p>
      <p className="numeral text-5xl font-black">{score.toLocaleString()}</p>
      <p className="text-sm font-bold text-ink-soft">
        {hits}/{view.flags.count} correct
      </p>
      {other && view.startedAt[other] && !view.finishedAt[other] && (
        <LiveSpectateCard
          playId={view.id}
          otherUid={other}
          otherName={view.names[other] ?? 'Rival'}
          mode="flags"
          total={view.flags.count}
          myScore={score}
        />
      )}
      <p className="text-sm font-semibold text-ink-soft">
        {other
          ? `Waiting for ${view.names[other] ?? 'your rival'} (${live?.doneCount ?? view.flags.answerCounts?.[other] ?? 0}/${view.flags.count} done). You can head back — we’ll ping you!`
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

function FlagResults({ view, me, spectator }: { view: FlagView; me: string; spectator?: boolean }) {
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


  const myAnswers = view.flags.answers[left] ?? [];

  return (
    <section className="mx-auto mt-5 w-full max-w-lg space-y-5 pb-10">
      <div className="pt-2 text-center">
        {outcome && <ResultStamp outcome={outcome} />}
        {view.style === 'solo' && <p className="kicker">Sprint finished</p>}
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
            tone="bg-cobalt text-on-cobalt"
          />
        </div>
      )}

      {/* Flag-by-flag recap grid */}
      <div className="sheet-flat rounded-xl border-2 border-ink bg-card p-3.5 shadow-print-sm">
        <p className="kicker mb-2.5 text-xs">Flag recap</p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {myAnswers.map((a, i) => {
            const c = COUNTRY_BY_CODE.get(a.code);
            return (
              <li
                key={`${a.code}-${i}`}
                className={cn(
                  'rounded-lg border-[1.5px] p-1.5 text-center',
                  a.correct ? 'border-kelly bg-kelly/10' : 'border-tomato bg-tomato/10'
                )}
              >
                <div className="aspect-[3/2] overflow-hidden rounded border border-ink/25 bg-paper-sunk">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/flags/${a.code.toLowerCase()}.svg`} alt={c?.name ?? a.code} className="h-full w-full object-cover" draggable={false} />
                </div>
                <p className="mt-1 truncate text-[0.65rem] font-extrabold">{c?.name ?? a.code}</p>
                <p className={cn('numeral text-[0.62rem] font-black', a.correct ? 'text-kelly' : 'text-tomato')}>
                  {a.correct ? `+${a.points}` : 'Miss'}
                </p>
              </li>
            );
          })}
        </ul>
      </div>


    </section>
  );
}
