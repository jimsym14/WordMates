'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onValue, ref, set } from 'firebase/database';
import { Bot, Check, Crown, Headphones, Info, Languages, LogOut, Swords, User, X } from 'lucide-react';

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
  botLanguageRun,
  buildLanguageDeck,
  LANGUAGE_BY_CODE,
  LANGUAGE_TIERS,
  languageChoicesFor,
  type LanguageAnswerLog,
  type LanguageSetup,
} from '@/lib/play/language';
import { cn } from '@/lib/utils';

import { CountdownOverlay } from './countdown-overlay';
import { howToSteps } from './how-to';
import { LanguageArena } from './language-arena';
import { LiveSpectateCard, LiveSpectateLockedNote } from './live-spectate-card';
import { LobbyInviteBar } from './lobby-invite-bar';
import { LobbyBotSwitch } from './lobby-bot-switch';
import { ModeInfoPanel } from './mode-kit';
import { PairRecord } from './pair-record';
import { ResultActions } from '@/components/play/result-actions';
import { ResultStamp } from './result-stamp';
import type { PlayView } from './use-play';

export type LanguagePlayView = PlayView & {
  language: LanguageSetup & {
    answers: Record<string, LanguageAnswerLog[]>;
    hints?: Record<string, Record<string, number>>;
    answerCounts?: Record<string, number>;
  };
};

type LiveLangState = { doneCount: number; score: number; marks?: ('hit' | 'miss')[]; finished: boolean };

function useLangLive(playId: string, other: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<LiveLangState | null>(null);
  useEffect(() => {
    if (!rtdb || !other) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${other}/language`),
      (snap) => setLive((snap.val() as LiveLangState | null) ?? null),
      () => {}
    );
  }, [rtdb, playId, other]);
  return live;
}

function useLangPublish(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (payload: LiveLangState) => {
      if (!rtdb || !userId) return;
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/language`), payload).catch(() => {});
    },
    [rtdb, userId, playId]
  );
}

export function LanguagePlayRoom({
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
  view: LanguagePlayView;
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
  const live = useLangLive(view.id, social && isPlayer ? other : null);
  const started = Boolean(view.startedAt[me]) || view.style !== 'pvp';
  const running = isPlayer && view.status !== 'done' && started && !view.finishedAt[me];
  const presentation = view.language.presentation === 'print' ? 'print' : 'radio';
  const tierLabel = LANGUAGE_TIERS.find((t) => t.id === view.language.tier)?.label ?? view.language.tier;
  const detail = `${presentation === 'radio' ? 'Radio' : 'Print'} · ${tierLabel} · ${view.language.count} cards`;

  let body: React.ReactNode = null;
  if (!isPlayer) {
    if (view.status === 'open') body = <JoinLangCard view={view} act={act} />;
    else if (view.status === 'done') body = <LangResults view={view} me={me} spectator />;
    else body = <div className="mt-16 text-center font-display text-2xl font-bold">Both seats are taken.</div>;
  } else if (view.status === 'done') {
    body = <LangResults view={view} me={me} />;
  } else if (view.finishedAt[me]) {
    body = <LangWaiting view={view} me={me} other={other} live={live} act={act} onLeave={onLeave} />;
  } else if (!started) {
    body = <LangReady view={view} me={me} other={other} act={act} onLeave={onLeave} />;
  } else if (running) {
    body = <LangRunning view={view} me={me} other={other} live={live} setView={setView} refresh={refresh} bump={bump} />;
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Foreign Press"
        onBack={onLeave}
        mode={{ icon: view.style === 'pvp' ? Swords : view.style === 'bot' ? Bot : User, label: view.style === 'pvp' ? '1v1 Duel' : view.style === 'bot' ? 'Vs bot' : 'Sprint', detail }}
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
      {body}
    </div>
  );
}

function JoinLangCard({ view, act }: { view: LanguagePlayView; act: (a: string, e?: Record<string, unknown>) => Promise<PlayView> }) {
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
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-pink text-on-pink shadow-print-sm">
          <Languages className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Foreign Press Duel</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> challenged you
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {view.language.presentation === 'print' ? 'Print' : 'Radio'} · {LANGUAGE_TIERS.find((t) => t.id === view.language.tier)?.label ?? view.language.tier} · {view.language.format} · {view.language.count} dispatches
        </p>
        {err && <p className="mt-3 text-sm font-bold text-tomato">{err}</p>}
        <button type="button" disabled={busy} onClick={() => void join()} className="btn-press mt-5 h-12 w-full bg-pink text-on-pink [--press:4px]">
          {busy ? 'Joining…' : 'Accept challenge'}
        </button>
      </div>
    </section>
  );
}

function LangReady({
  view,
  me,
  other,
  act,
  onLeave,
}: {
  view: LanguagePlayView;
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
        <div className="bg-pink px-4 py-2.5 text-on-pink">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[0.68rem] font-extrabold opacity-85">
                {view.language.presentation === 'print' ? 'Print' : 'Radio'} · {LANGUAGE_TIERS.find((t) => t.id === view.language.tier)?.label ?? view.language.tier} · {view.language.format}
              </p>
              <h2 className="font-display text-xl font-black leading-none">{view.language.count} dispatches</h2>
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
          {view.language.presentation === 'print'
            ? 'Exact same printed clippings for both players. Type fast and save hints to outscore your rival.'
            : 'Exact same native radio broadcasts for both players. Guess by ear for +100 Pure Ear bonuses!'}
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
          inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Foreign Press', url }}
        />
      )}
      {other && <PairRecord other={other} otherName={view.names[other]} mode="language" kind="pvp" />}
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
          className="btn-press h-12 w-full bg-pink text-base text-on-pink [--press:4px]"
        >
          Start Foreign Press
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
          <ModeInfoPanel open onClose={() => setInfo(false)} accent="pink" title="Foreign Press" steps={howToSteps('language')} />
        </div>
      )}
      <CountdownOverlay count={count} accent="pink" />
    </section>
  );
}

function LangRunning({
  view,
  me,
  other,
  live,
  setView,
  refresh,
  bump,
}: {
  view: LanguagePlayView;
  me: string;
  other: string | null;
  live: LiveLangState | null;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const publish = useLangPublish(view.id);
  const deck = useMemo(
    () => buildLanguageDeck(view.seed, view.language.tier, view.language.format, view.language.count),
    [view.seed, view.language.tier, view.language.format, view.language.count]
  );

  const myAnswers = useMemo(() => view.language.answers[me] ?? [], [view.language.answers, me]);
  const [index, setIndex] = useState(() => Math.min(deck.length - 1, myAnswers.length));
  const [localHints, setLocalHints] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [override, setOverride] = useState<LanguageAnswerLog | null>(null);
  const pendingFinalRef = useRef<LanguagePlayView | null>(null);

  const myScore = useMemo(() => myAnswers.reduce((s, a) => s + a.points, 0), [myAnswers]);
  const myStreak = useMemo(() => {
    let st = 0;
    for (let i = myAnswers.length - 1; i >= 0; i--) {
      if (myAnswers[i].correct) st++;
      else break;
    }
    return st;
  }, [myAnswers]);

  useEffect(() => {
    if (view.style !== 'pvp') return;
    const marks: ('hit' | 'miss')[] = myAnswers.map((a) => (a.correct ? 'hit' : 'miss'));
    publish({ doneCount: myAnswers.length, score: myScore, marks, finished: myAnswers.length >= deck.length });
  }, [view.style, publish, myAnswers, myScore, deck.length]);

  const [elapsedMs, setElapsedMs] = useState(0);
  useEffect(() => {
    if (view.style !== 'bot') return;
    const t0 = view.startedAt[me] ?? Date.now();
    const t = window.setInterval(() => setElapsedMs(Date.now() - t0), 1000);
    return () => window.clearInterval(t);
  }, [view.style, view.startedAt, me]);

  const botRun = useMemo(
    () => (view.style === 'bot' ? botLanguageRun(view.seed, view.language, view.bot ?? 'steady') : null),
    [view.style, view.seed, view.language, view.bot]
  );
  const botSoFar = botRun ? botRun.steps.filter((s) => s.at <= elapsedMs) : [];
  const rivalDone = view.style === 'bot' ? botSoFar.length : (live?.doneCount ?? (other ? view.language.answerCounts?.[other] ?? 0 : 0));
  const rivalScore = view.style === 'bot' ? botSoFar.reduce((s, x) => s + x.points, 0) : (live?.score ?? null);
  const rivalName = view.style === 'bot' ? 'Bot' : other ? (view.names[other] ?? 'Rival') : null;

  const presentation = view.language.presentation === 'print' ? 'print' : 'radio';
  const card = deck[Math.min(index, deck.length - 1)];
  const nextAudioUrl = deck[index + 1]?.audioUrl ?? null;
  const choices = useMemo(
    () => (card ? languageChoicesFor(card.code, view.language.tier, view.seed, index, presentation) : []),
    [card, view.language.tier, view.seed, index, presentation]
  );
  const curLog = override ?? myAnswers[index] ?? null;
  const serverHints = view.language.hints?.[me]?.[String(index)] ?? 0;
  const hintsUsed = Math.max(localHints, serverHints);

  const handleHint = async () => {
    if (hintsUsed >= 2 || curLog || busy) return;
    setLocalHints(hintsUsed + 1);
    try {
      await socialPost(`/api/play/${view.id}`, { action: 'language_hint', index });
    } catch {
      /* keep local */
    }
  };

  const handleAnswer = async (guess: string, elapsed: number) => {
    if (busy || curLog) return;
    setBusy(true);
    setErr(null);
    try {
      const res = await socialPost<{ answer: LanguageAnswerLog; view: LanguagePlayView }>(`/api/play/${view.id}`, {
        action: 'language_answer',
        index,
        guess,
        elapsedMs: elapsed,
        hintsUsed,
      });
      bump();
      setOverride(res.answer);
      if (res.view.finishedAt[me] || res.view.status === 'done') {
        pendingFinalRef.current = res.view;
      } else {
        setView(res.view);
      }
      playSound(res.answer.correct ? 'success_green' : 'cancel');
      triggerHaptic(res.answer.correct ? 'success' : 'warning');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t check language');
    } finally {
      setBusy(false);
    }
  };

  const handleNext = () => {
    if (index + 1 >= deck.length) {
      if (pendingFinalRef.current) {
        const finalV = pendingFinalRef.current;
        pendingFinalRef.current = null;
        setOverride(null);
        setView(finalV);
      } else {
        void refresh();
      }
    } else {
      setOverride(null);
      setLocalHints(0);
      setIndex((i) => i + 1);
    }
  };

  if (!card) return null;

  return (
    <div className="mt-2 space-y-2">
      {err && (
        <p className="mx-auto max-w-md rounded-lg border-2 border-tomato bg-tomato/15 px-3 py-1 text-center text-xs font-bold text-tomato">
          {err}
        </p>
      )}
      <LanguageArena
        card={card}
        nextAudioUrl={nextAudioUrl}
        choices={choices}
        presentation={presentation}
        inputMode="type"
        roundIndex={index}
        totalRounds={deck.length}
        score={myScore}
        streak={myStreak}
        hintsUsed={hintsUsed}
        busy={busy}
        result={curLog}
        onUnlockHint={() => void handleHint()}
        onAnswer={(g, ms) => void handleAnswer(g, ms)}
        onNext={handleNext}
        nextLabel={index + 1 >= deck.length ? 'Finish' : 'Next'}
        topSlot={
          rivalName && (view.style === 'pvp' || view.style === 'bot') ? (
            <div className="flex items-center justify-between rounded-xl border-[1.5px] border-ink/25 bg-card/90 px-3 py-1 text-xs font-extrabold">
              <span className="truncate text-pink">{rivalName}</span>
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

function LangWaiting({
  view,
  me,
  other,
  live,
  act,
  onLeave,
}: {
  view: LanguagePlayView;
  me: string;
  other: string | null;
  live: LiveLangState | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const myAnswers = useMemo(() => view.language.answers[me] ?? [], [view.language.answers, me]);
  const score = myAnswers.reduce((s, a) => s + a.points, 0);
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-4 text-center">
      <p className="font-display text-3xl font-extrabold">Dispatches complete!</p>
      <p className="numeral text-5xl font-black">{score.toLocaleString()}</p>
      <p className="text-sm font-bold text-ink-soft">
        {myAnswers.filter((a) => a.correct).length}/{view.language.count} languages spotted
      </p>
      {other && view.startedAt[other] && !view.finishedAt[other] && (
        <LiveSpectateCard
          playId={view.id}
          otherUid={other}
          otherName={view.names[other] ?? 'Rival'}
          mode="language"
          total={view.language.count}
          myScore={score}
        />
      )}
      <p className="text-sm font-semibold text-ink-soft">
        {other
          ? `Waiting for ${view.names[other] ?? 'your rival'} (${live?.doneCount ?? view.language.answerCounts?.[other] ?? 0}/${view.language.count} done).`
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

function LangResults({ view, me, spectator }: { view: LanguagePlayView; me: string; spectator?: boolean }) {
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


  const leftLogs = view.language.answers[left] ?? [];
  const rightLogs = right && right !== 'bot' ? (view.language.answers[right] ?? []) : [];

  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-5 pt-2 pb-10">
      <div className="pt-2 text-center">
        {outcome && <ResultStamp outcome={outcome} />}
        {view.style === 'solo' && <p className="kicker">Foreign Press complete</p>}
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
            tone="bg-pink text-on-pink"
          />
        </div>
      )}

      <div className="sheet-flat rounded-xl border-2 border-ink bg-card p-3.5 shadow-print-sm">
        <p className="kicker mb-2.5 text-xs">Dispatch recap</p>
        <ul className="space-y-2">
          {leftLogs.map((rd, i) => {
            const lang = LANGUAGE_BY_CODE.get(rd.code);
            const rr = rightLogs[i];
            return (
              <li
                key={`${rd.code}-${i}`}
                className="flex items-start justify-between gap-2 rounded-lg border-[1.5px] border-ink/20 bg-paper p-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1.5 font-display font-black text-ink">
                    <span>{lang?.name ?? rd.code}</span>
                    {rd.pureEar && (
                      <span className="inline-flex items-center gap-0.5 rounded-full border border-ink bg-sun px-1.5 py-0.5 text-[0.6rem] font-black text-on-sun">
                        <Headphones className="h-2.5 w-2.5" /> Pure Ear
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-ink-soft">
                    {view.language.presentation === 'print' ? lang?.visualTell : lang?.audioTell}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {rd.correct ? <Check className="h-4 w-4 text-kelly" strokeWidth={3} /> : <X className="h-4 w-4 text-tomato" strokeWidth={3} />}
                  {rr && (rr.correct ? <Check className="h-4 w-4 text-kelly opacity-75" strokeWidth={2.5} /> : <X className="h-4 w-4 text-tomato opacity-75" strokeWidth={2.5} />)}
                </div>
              </li>
            );
          })}
        </ul>
      </div>


    </section>
  );
}
