'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onValue, ref, set } from 'firebase/database';
import { Bot, Crown, Globe2, Info, LogOut, Star, Swords, User } from 'lucide-react';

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
  botAtlasRun,
  buildAtlasDeck,
  capitalChoicesFor,
  countryFocusView,
  type AtlasRoundLog,
  type AtlasSetup,
} from '@/lib/play/atlas';
import { COUNTRY_BY_CODE } from '@/lib/play/geo';
import { cn } from '@/lib/utils';

import { AtlasArena } from './atlas-arena';
import { CartoonyGlobe, type GlobePin } from './cartoony-globe';
import { CountdownOverlay } from './countdown-overlay';
import { howToSteps } from './how-to';
import { LiveSpectateCard, LiveSpectateLockedNote } from './live-spectate-card';
import { LobbyInviteBar } from './lobby-invite-bar';
import { LobbyBotSwitch } from './lobby-bot-switch';
import { ModeInfoPanel } from './mode-kit';
import { PairRecord } from './pair-record';
import { ResultActions } from '@/components/play/result-actions';
import { ResultStamp } from './result-stamp';
import type { PlayView } from './use-play';

export type AtlasPlayView = PlayView & {
  atlas: AtlasSetup & {
    rounds: Record<string, AtlasRoundLog[]>;
    completedCounts?: Record<string, number>;
  };
};

type LiveAtlasState = { doneCount: number; score: number; marks?: ('hit' | 'miss')[]; finished: boolean };

function useAtlasLive(playId: string, other: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<LiveAtlasState | null>(null);
  useEffect(() => {
    if (!rtdb || !other) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${other}/atlas`),
      (snap) => setLive((snap.val() as LiveAtlasState | null) ?? null),
      () => {}
    );
  }, [rtdb, playId, other]);
  return live;
}

function useAtlasPublish(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (payload: LiveAtlasState) => {
      if (!rtdb || !userId) return;
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/atlas`), payload).catch(() => {});
    },
    [rtdb, userId, playId]
  );
}

export function AtlasPlayRoom({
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
  view: AtlasPlayView;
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
  const live = useAtlasLive(view.id, social && isPlayer ? other : null);
  const started = Boolean(view.startedAt[me]) || view.style !== 'pvp';
  const running = isPlayer && view.status !== 'done' && started && !view.finishedAt[me];
  useScrollLock(running);
  const detail = `${view.atlas.mode === 'spot' ? 'Spot' : 'Capitals'} · ${view.atlas.region} · ${view.atlas.count}`;

  let body: React.ReactNode = null;
  if (!isPlayer) {
    if (view.status === 'open') body = <JoinAtlasCard view={view} act={act} />;
    else if (view.status === 'done') body = <AtlasResults view={view} me={me} spectator />;
    else body = <div className="mt-16 text-center font-display text-2xl font-bold">Both seats are taken.</div>;
  } else if (view.status === 'done') {
    body = <AtlasResults view={view} me={me} />;
  } else if (view.finishedAt[me]) {
    body = <AtlasWaiting view={view} me={me} other={other} live={live} act={act} onLeave={onLeave} />;
  } else if (!started) {
    body = <AtlasReady view={view} me={me} other={other} act={act} onLeave={onLeave} />;
  } else if (running) {
    body = <AtlasRunning view={view} me={me} other={other} live={live} setView={setView} refresh={refresh} bump={bump} />;
  }

  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-2xl flex-col px-4',
        running
          ? 'h-[var(--app-h,100dvh)] overflow-hidden overscroll-none pb-[max(env(safe-area-inset-bottom),0.5rem)]'
          : 'min-h-[100dvh] pb-safe'
      )}
    >
      <GameBanner
        className="shrink-0 px-0"
        title="Atlas Spin"
        onBack={onLeave}
        mode={{ icon: view.style === 'pvp' ? Swords : view.style === 'bot' ? Bot : User, label: view.style === 'pvp' ? '1v1 Duel' : view.style === 'bot' ? 'Vs bot' : 'Expedition', detail }}
        players={players}
      >
        {view.status !== 'done' && social && <MatchStatusBar
          connected={connected}
          peerName={other ? (view.names[other] ?? 'Opponent') : null}
          peerHere={other ? Boolean(here[other]) : undefined}
          peerFocused={other ? Boolean(focused[other]) : undefined}
          className="mb-1"
        />}
      </GameBanner>
      {running ? <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{body}</div> : body}
    </div>
  );
}

function JoinAtlasCard({ view, act }: { view: AtlasPlayView; act: (a: string, e?: Record<string, unknown>) => Promise<PlayView> }) {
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
          <Globe2 className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Atlas Spin Duel</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> challenged you
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {view.atlas.mode === 'spot' ? 'Spot the Country (★ +150 capital)' : 'Capitals'} · {view.atlas.region} · {view.atlas.count} stops
        </p>
        {err && <p className="mt-3 text-sm font-bold text-tomato">{err}</p>}
        <button type="button" disabled={busy} onClick={() => void join()} className="btn-press mt-5 h-12 w-full bg-cobalt text-on-cobalt [--press:4px]">
          {busy ? 'Joining…' : 'Accept challenge'}
        </button>
      </div>
    </section>
  );
}

function AtlasReady({
  view,
  me,
  other,
  act,
  onLeave,
}: {
  view: AtlasPlayView;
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
  const rivalStarted = Boolean(other && view.startedAt[other]);
  const isOpenSoloHost = view.status === 'open' && view.createdBy === me && view.style === 'pvp' && view.players.length === 1;

  return (
    <section className="mx-auto mt-2.5 w-full max-w-md space-y-2.5 pb-6">
      <div className="sheet overflow-hidden rounded-2xl border-2 border-ink bg-card shadow-print">
        <div className="bg-cobalt px-4 py-2.5 text-on-cobalt">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[0.68rem] font-extrabold opacity-85">{view.atlas.region}</p>
              <h2 className="font-display text-xl font-black leading-none">
                {view.atlas.count} {view.atlas.mode === 'spot' ? 'countries' : 'capitals'}
              </h2>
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
          {view.atlas.mode === 'spot'
            ? 'Plain 2-color blank globe. Drop a pin inside the country for 1,000 pts — hit the capital for ★ +150 extra!'
            : 'Same highlighted country sequence for both players. Speed and streaks stack points.'}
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
          inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Atlas Spin', url }}
        />
      )}
      {other && <PairRecord other={other} otherName={view.names[other]} mode="atlas" kind="pvp" />}
      {rivalStarted && other && <LiveSpectateLockedNote rivalName={view.names[other] ?? 'Your rival'} />}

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
          <ModeInfoPanel open onClose={() => setInfo(false)} accent="cobalt" title="Atlas Spin" steps={howToSteps('atlas')} />
        </div>
      )}
      <CountdownOverlay count={count} accent="cobalt" />
    </section>
  );
}

function AtlasRunning({
  view,
  me,
  other,
  live,
  setView,
  refresh,
  bump,
}: {
  view: AtlasPlayView;
  me: string;
  other: string | null;
  live: LiveAtlasState | null;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const publish = useAtlasPublish(view.id);
  const deck = useMemo(() => buildAtlasDeck(view.seed, view.atlas.region, view.atlas.count), [view.seed, view.atlas.region, view.atlas.count]);

  const myRounds = useMemo(() => view.atlas.rounds[me] ?? [], [view.atlas.rounds, me]);
  const [index, setIndex] = useState(() => Math.min(deck.length - 1, myRounds.length));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [roundOverride, setRoundOverride] = useState<AtlasRoundLog | null>(null);
  const pendingFinalViewRef = useRef<AtlasPlayView | null>(null);

  const myScore = useMemo(() => myRounds.reduce((s, r) => s + r.points, 0), [myRounds]);
  const doneCount = myRounds.length;

  useEffect(() => {
    if (view.style !== 'pvp') return;
    const marks: ('hit' | 'miss')[] = myRounds.map((r) =>
      r.spot ? (r.spot.inside ? 'hit' : 'miss') : r.capital?.correct ? 'hit' : 'miss'
    );
    publish({ doneCount, score: myScore, marks, finished: doneCount >= deck.length });
  }, [view.style, publish, myRounds, doneCount, myScore, deck.length]);

  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    if (view.style !== 'bot') return;
    const t0 = view.startedAt[me] ?? Date.now();
    const t = window.setInterval(() => setElapsedMs(Date.now() - t0), 1000);
    return () => window.clearInterval(t);
  }, [view.style, view.startedAt, me]);

  const botRun = useMemo(
    () => (view.style === 'bot' ? botAtlasRun(view.seed, view.atlas, view.bot ?? 'steady') : null),
    [view.style, view.seed, view.atlas, view.bot]
  );
  const botSoFar = botRun ? botRun.steps.filter((s) => s.at <= elapsedMs) : [];
  const rivalDone = view.style === 'bot' ? botSoFar.length : (live?.doneCount ?? (other ? view.atlas.completedCounts?.[other] ?? 0 : 0));
  const rivalScore = view.style === 'bot' ? botSoFar.reduce((s, x) => s + x.points, 0) : (live?.score ?? null);
  const rivalName = view.style === 'bot' ? 'Bot' : other ? (view.names[other] ?? 'Rival') : null;

  const country = deck[Math.min(index, deck.length - 1)];
  const curLog = roundOverride ?? myRounds[index] ?? null;
  const choices = useMemo(
    () => (country && view.atlas.mode === 'capitals' ? capitalChoicesFor(country, view.seed, index) : []),
    [country, view.atlas.mode, view.seed, index]
  );

  const handleSpot = async (lat: number, lon: number) => {
    if (busy || curLog) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await socialPost<{ round: AtlasRoundLog; view: AtlasPlayView }>(`/api/play/${view.id}`, {
        action: 'atlas_spot',
        index,
        lat,
        lon,
      });
      bump();
      setRoundOverride(res.round);
      if (res.view.finishedAt[me] || res.view.status === 'done') {
        pendingFinalViewRef.current = res.view;
      } else {
        setView(res.view);
      }
      playSound(res.round.spot?.capitalHit ? 'ready' : res.round.spot?.inside ? 'success_green' : 'cancel');
      triggerHaptic(res.round.spot?.inside ? 'success' : 'light');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t score pin');
    } finally {
      setBusy(false);
    }
  };

  const handleCapital = async (guess: string, elapsed: number) => {
    if (busy || curLog) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await socialPost<{ round: AtlasRoundLog; view: AtlasPlayView }>(`/api/play/${view.id}`, {
        action: 'atlas_capital',
        index,
        guess,
        elapsedMs: elapsed,
      });
      bump();
      setRoundOverride(res.round);
      if (res.view.finishedAt[me] || res.view.status === 'done') {
        pendingFinalViewRef.current = res.view;
      } else {
        setView(res.view);
      }
      playSound(res.round.capital?.correct ? 'success_green' : 'cancel');
      triggerHaptic(res.round.capital?.correct ? 'success' : 'warning');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t check capital');
    } finally {
      setBusy(false);
    }
  };

  const handleNext = () => {
    if (index + 1 >= deck.length) {
      if (pendingFinalViewRef.current) {
        const finalV = pendingFinalViewRef.current;
        pendingFinalViewRef.current = null;
        setRoundOverride(null);
        setView(finalV);
      } else {
        void refresh();
      }
    } else {
      setRoundOverride(null);
      setIndex((i) => i + 1);
    }
  };

  if (!country) return null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-1.5 overflow-hidden pt-1">
      {err && (
        <p className="mx-auto max-w-lg shrink-0 rounded-lg border-2 border-tomato bg-tomato/15 px-3 py-1 text-center text-xs font-bold text-tomato">
          {err}
        </p>
      )}
      <AtlasArena
        mode={view.atlas.mode}
        inputMode={view.atlas.inputMode}
        region={view.atlas.region}
        country={country}
        choices={choices}
        roundIndex={index}
        totalRounds={deck.length}
        score={myScore}
        busy={busy}
        spotResult={curLog?.spot ?? null}
        capitalResult={curLog?.capital ?? null}
        onLockSpot={(lat, lon) => void handleSpot(lat, lon)}
        onAnswerCapital={(g, ms) => void handleCapital(g, ms)}
        onNext={handleNext}
        nextLabel={index + 1 >= deck.length ? 'Finish' : 'Next'}
        topSlot={
          rivalName && (view.style === 'pvp' || view.style === 'bot') ? (
            <div className="flex items-center justify-between rounded-xl border-[1.5px] border-ink/25 bg-card/90 px-3 py-1 text-xs font-extrabold">
              <span className="truncate text-cobalt">{rivalName}</span>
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

function AtlasWaiting({
  view,
  me,
  other,
  live,
  act,
  onLeave,
}: {
  view: AtlasPlayView;
  me: string;
  other: string | null;
  live: LiveAtlasState | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const myRounds = useMemo(() => view.atlas.rounds[me] ?? [], [view.atlas.rounds, me]);
  const score = myRounds.reduce((s, r) => s + r.points, 0);
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-4 text-center">
      <p className="font-display text-3xl font-extrabold">Globe run complete!</p>
      <p className="numeral text-5xl font-black">{score.toLocaleString()}</p>
      <p className="text-sm font-bold text-ink-soft">{myRounds.length}/{view.atlas.count} stops logged</p>
      {other && view.startedAt[other] && !view.finishedAt[other] && (
        <LiveSpectateCard
          playId={view.id}
          otherUid={other}
          otherName={view.names[other] ?? 'Rival'}
          mode="atlas"
          total={view.atlas.count}
          myScore={score}
        />
      )}
      <p className="text-sm font-semibold text-ink-soft">
        {other
          ? `Waiting for ${view.names[other] ?? 'your rival'} (${live?.doneCount ?? view.atlas.completedCounts?.[other] ?? 0}/${view.atlas.count} done).`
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

function AtlasResults({ view, me, spectator }: { view: AtlasPlayView; me: string; spectator?: boolean }) {
  const fx = useFx();
  const { claim } = useRewards();
  const r = view.result;
  const other = view.players.find((p) => p !== me) ?? null;
  const left = spectator ? view.players[0] : me;
  const right = view.style === 'bot' ? 'bot' : spectator ? (view.players[1] ?? null) : other;
  const nameOf = (p: string | null) => (p === 'bot' ? 'Bot' : p ? (view.names[p] ?? 'Player') : '');
  const scoreOf = (p: string | null) => (p === 'bot' ? (r?.bot?.score ?? 0) : p ? (r?.scores[p] ?? 0) : 0);
  const outcome = spectator || view.style === 'solo' ? null : r?.winner === 'draw' ? 'draw' : r?.winner === me ? 'win' : 'loss';
  const [inspectIdx, setInspectIdx] = useState(0);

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


  const leftRounds = view.atlas.rounds[left] ?? [];
  const rightRounds = right && right !== 'bot' ? (view.atlas.rounds[right] ?? []) : [];
  const inspectLeft = leftRounds[inspectIdx] ?? null;
  const inspectRight = rightRounds[inspectIdx] ?? null;
  const inspectCountry = inspectLeft ? COUNTRY_BY_CODE.get(inspectLeft.code) : null;

  const recapPins: GlobePin[] = [];
  if (view.atlas.mode === 'spot') {
    if (inspectLeft?.spot) {
      recapPins.push({
        lat: inspectLeft.spot.pinLat,
        lon: inspectLeft.spot.pinLon,
        color: 'kelly',
        label: nameOf(left),
        isMe: true,
      });
    }
    if (inspectRight?.spot && right && right !== 'bot') {
      recapPins.push({
        lat: inspectRight.spot.pinLat,
        lon: inspectRight.spot.pinLon,
        color: 'pink',
        label: nameOf(right),
        isMe: false,
      });
    }
  }

  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-4 pt-2 pb-10">
      <div className="pt-2 text-center">
        {outcome && <ResultStamp outcome={outcome} />}
        {view.style === 'solo' && <p className="kicker">Atlas run finished</p>}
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

      {/* Shared globe round recap (tap any round below!) */}
      {inspectCountry && (
        <div className="sheet-flat rounded-2xl border-2 border-ink bg-card p-3 shadow-print-sm">
          <p className="mb-2 text-center font-display text-base font-black">
            Round {inspectIdx + 1}: {inspectCountry.name}
          </p>
          <div className="h-56 w-full">
            <CartoonyGlobe
              highlight={{ code: inspectCountry.code, fill: 'sun' }}
              pins={recapPins}
              capitalStar={{
                lat: inspectCountry.capitalLat ?? inspectCountry.lat,
                lon: inspectCountry.capitalLon ?? inspectCountry.lon,
                name: inspectCountry.commonCapital ?? inspectCountry.capital,
              }}
              focus={countryFocusView(inspectCountry.code)}
              interactive
            />
          </div>
        </div>
      )}

      <div className="sheet-flat rounded-xl border-2 border-ink bg-card p-3 shadow-print-sm">
        <p className="kicker mb-2 text-xs">Tap a stop to compare on the globe</p>
        <ul className="space-y-1.5">
          {leftRounds.map((rd, i) => {
            const c = COUNTRY_BY_CODE.get(rd.code);
            const rr = rightRounds[i];
            const active = i === inspectIdx;
            return (
              <li key={`${rd.code}-${i}`}>
                <button
                  type="button"
                  onClick={() => setInspectIdx(i)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg border-[1.5px] px-3 py-2 text-left text-xs font-extrabold transition-colors',
                    active ? 'border-ink bg-sun/25' : 'border-ink/20 bg-paper hover:bg-ink/[0.04]'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate">{i + 1}. {c?.name ?? rd.code}</span>
                    {rd.spot?.capitalHit && <Star className="h-3.5 w-3.5 shrink-0 fill-sun text-ink" />}
                  </span>
                  <span className="numeral shrink-0 text-[0.72rem]">
                    <span className="text-kelly">{rd.points}</span>
                    {rr ? <span className="text-ink-soft"> vs </span> : null}
                    {rr ? <span className="text-pink">{rr.points}</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>


    </section>
  );
}
