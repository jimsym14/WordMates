'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onValue, ref, set } from 'firebase/database';
import {
  Bot,
  Check,
  Crown,
  Flame,
  Home,
  Info,
  Lock,
  LogOut,
  RotateCcw,
  Sparkles,
  Swords,
  User,
  UserX,
  Users,
  X,
} from 'lucide-react';

import { GameBanner, type BannerPlayer } from '@/components/game/game-banner';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { PlayerName } from '@/components/profile/player-name';
import { ProfileFrame } from '@/components/profile-frame';
import { Input } from '@/components/ui/input';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { socialPost } from '@/lib/social-client';
import {
  botQuizRun,
  fiftyFiftyEliminations,
  QUIZ_CATEGORIES,
  QUIZ_COUNTS,
  QUIZ_MIN_PARTY,
  QUIZ_TIMERS,
  quizQuestionById,
  quizSeedHash,
  type QuizAnswerLog,
  type QuizClientState,
  type QuizPartyClientState,
  type QuizRunRecord,
} from '@/lib/play/quiz';
import { cn, NO_AUTOFILL } from '@/lib/utils';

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
import { QuizArena, type QuizRevealInfo } from './quiz-arena';
import type { PlayView } from './use-play';

type QuizSoloView = PlayView & { quiz: QuizClientState };
type QuizPartyView = PlayView & { quizParty: QuizPartyClientState };

type LiveQuizState = { answered: number; score: number; marks?: ('hit' | 'miss')[]; done: boolean };

function useQuizLive(playId: string, other: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<LiveQuizState | null>(null);
  useEffect(() => {
    if (!rtdb || !other) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${other}/quiz`),
      (snap) => setLive((snap.val() as LiveQuizState | null) ?? null),
      () => {},
    );
  }, [rtdb, playId, other]);
  return live;
}

function useQuizPublish(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (payload: LiveQuizState) => {
      if (!rtdb || !userId) return;
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/quiz`), payload).catch(() => {});
    },
    [rtdb, userId, playId],
  );
}

export function QuizPlayRoom({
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
  view: PlayView;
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
  if (view.quizParty) {
    return (
      <QuizPartyRoom
        view={view as QuizPartyView}
        me={me}
        act={act}
        here={here}
        focused={focused}
        connected={connected}
        onLeave={onLeave}
      />
    );
  }
  if (view.quiz) {
    return (
      <QuizSoloRoom
        view={view as QuizSoloView}
        me={me}
        act={act}
        setView={setView}
        refresh={refresh}
        bump={bump}
        here={here}
        focused={focused}
        connected={connected}
        players={players}
        onLeave={onLeave}
      />
    );
  }
  return null;
}

/* ══════════════════════════════════════════════════════════════════════════
 * SOLO / VS BOT / 1V1 DUEL
 * ════════════════════════════════════════════════════════════════════════ */

function QuizSoloRoom({
  view,
  me,
  act,
  setView,
  refresh,
  bump,
  here,
  focused,
  connected,
  players,
  onLeave,
}: {
  view: QuizSoloView;
  me: string;
  act: (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  connected: boolean;
  players?: BannerPlayer[];
  onLeave: () => void;
}) {
  const isPlayer = view.players.includes(me);
  const other = view.players.find((p) => p !== me) ?? null;
  const social = view.style === 'pvp';
  const live = useQuizLive(view.id, social && isPlayer ? other : null);
  const started = Boolean(view.quiz.myStartedAt) || view.style !== 'pvp';
  const running = isPlayer && view.status !== 'done' && started && !view.finishedAt[me];
  const detail = `${view.quiz.setup.category} · ${view.quiz.setup.count} Qs`;

  let body: React.ReactNode = null;
  if (!isPlayer) {
    if (view.status === 'open') body = <JoinQuizCard view={view} act={act} />;
    else if (view.status === 'done') body = <QuizResults view={view} me={me} spectator />;
    else body = <div className="mt-16 text-center font-display text-2xl font-bold">Both seats are taken.</div>;
  } else if (view.status === 'done') {
    body = <QuizResults view={view} me={me} />;
  } else if (view.finishedAt[me]) {
    body = <QuizWaiting view={view} me={me} other={other} live={live} act={act} onLeave={onLeave} />;
  } else if (!started) {
    body = <QuizReady view={view} me={me} other={other} act={act} onLeave={onLeave} />;
  } else if (running) {
    body = <QuizRunning view={view} me={me} other={other} live={live} setView={setView} refresh={refresh} bump={bump} />;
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
        title="Pop Press"
        onBack={onLeave}
        mode={{
          icon: view.style === 'pvp' ? Swords : view.style === 'bot' ? Bot : User,
          label: view.style === 'pvp' ? '1v1 Duel' : view.style === 'bot' ? 'Vs bot' : 'Solo',
          detail,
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

function JoinQuizCard({
  view,
  act,
}: {
  view: QuizSoloView;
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
      <div className="sheet p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-pink text-on-pink shadow-print-sm">
          <Sparkles className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Pop Press 1v1 Duel</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> challenged you
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {view.quiz.setup.category} · {view.quiz.setup.count} questions · {view.quiz.setup.secondsPerQ}s each
        </p>
        {err && <p className="mt-3 text-sm font-bold text-tomato">{err}</p>}
        <button
          type="button"
          disabled={busy}
          onClick={() => void join()}
          className="btn-press mt-5 h-12 w-full bg-pink text-on-pink [--press:4px]"
        >
          {busy ? 'Joining…' : 'Accept challenge'}
        </button>
      </div>
    </section>
  );
}

function QuizReady({
  view,
  me,
  other,
  act,
  onLeave,
}: {
  view: QuizSoloView;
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
        <div className="bg-pink px-4 py-2.5 text-on-pink">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[0.68rem] font-extrabold opacity-85">{view.quiz.setup.category}</p>
              <h2 className="font-display text-xl font-black leading-none">
                {view.quiz.setup.count} Qs · {view.quiz.setup.secondsPerQ}s clock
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
          Identical questions for both players. One 50/50 Ink Blot, plus 2× Double Down on the Final Edition.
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
          inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Pop Press', url }}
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
      {other && <PairRecord other={other} otherName={view.names[other]} mode="quiz" kind="pvp" />}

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
          Start showdown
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
          <ModeInfoPanel open onClose={() => setInfo(false)} accent="pink" title="Pop Press" steps={howToSteps('quiz')} />
        </div>
      )}
      <CountdownOverlay count={count} accent="pink" />
    </section>
  );
}

function QuizRunning({
  view,
  me,
  other,
  live,
  setView,
  refresh,
  bump,
}: {
  view: QuizSoloView;
  me: string;
  other: string | null;
  live: LiveQuizState | null;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const publish = useQuizPublish(view.id);
  const deck = view.quiz.deck;
  const myRun = view.quiz.myRun;
  const myAnswers = myRun?.answers ?? [];

  const [index, setIndex] = useState(myAnswers.length);
  const [picked, setPicked] = useState<number | null>(null);
  const [reveal, setReveal] = useState<QuizRevealInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [doubled, setDoubled] = useState(false);
  const [fiftyUsedThisQ, setFiftyUsedThisQ] = useState(false);
  const [redacted, setRedacted] = useState<number[]>([]);
  const [localScore, setLocalScore] = useState(myRun?.score ?? 0);
  const [localStreak, setLocalStreak] = useState(myAnswers[myAnswers.length - 1]?.streakAfter ?? 0);
  const [fiftySpent, setFiftySpent] = useState(Boolean(myRun?.fiftyFiftyUsed));

  const autoNextRef = useRef<number | null>(null);
  const pendingFinalViewRef = useRef<QuizSoloView | null>(null);

  useEffect(() => {
    setPicked(null);
    setReveal(null);
    setDoubled(false);
    setFiftyUsedThisQ(false);
    setRedacted([]);
  }, [index]);

  useEffect(() => {
    if (view.style !== 'pvp') return;
    publish({
      answered: myAnswers.length,
      score: localScore,
      marks: myAnswers.map((a) => (a.correct ? 'hit' : 'miss')),
      done: myAnswers.length >= deck.length,
    });
  }, [view.style, publish, myAnswers, localScore, deck.length]);

  const botRun = useMemo(() => {
    if (view.style !== 'bot') return null;
    return botQuizRun(deck, quizSeedHash(view.seed), view.quiz.setup.secondsPerQ, view.bot ?? 'steady');
  }, [view.style, deck, view.seed, view.quiz.setup.secondsPerQ, view.bot]);

  const botCumMs = useMemo(() => {
    if (!botRun) return [];
    let acc = 0;
    return botRun.answers.map((a) => {
      acc += a.elapsedMs;
      return acc;
    });
  }, [botRun]);

  const [elapsedSinceStart, setElapsedSinceStart] = useState(0);
  useEffect(() => {
    if (view.style !== 'bot') return;
    const t0 = view.quiz.myStartedAt ?? Date.now();
    const t = window.setInterval(() => setElapsedSinceStart(Date.now() - t0), 1000);
    return () => window.clearInterval(t);
  }, [view.style, view.quiz.myStartedAt]);

  const botCount = botCumMs.filter((ms) => ms <= elapsedSinceStart).length;
  const botScore = botRun ? botRun.answers.slice(0, botCount).reduce((s, a) => s + a.points, 0) : 0;

  const qId = deck[Math.min(index, deck.length - 1)];
  const question = quizQuestionById(qId);
  const isFinal = index === deck.length - 1;

  const handleNext = useCallback(() => {
    if (autoNextRef.current) {
      window.clearTimeout(autoNextRef.current);
      autoNextRef.current = null;
    }
    setReveal(null);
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

  const submitAnswer = useCallback(
    async (choiceIndex: number, elapsedMs: number) => {
      if (busy || reveal || !question) return;
      setBusy(true);
      setPicked(choiceIndex);
      try {
        const res = await socialPost<{
          entry: QuizAnswerLog;
          correctIndex: 0 | 1 | 2 | 3;
          quip: string;
          view: QuizSoloView;
        }>(`/api/play/${view.id}`, {
          action: 'quiz_answer',
          index,
          choiceIndex,
          elapsedMs,
          doubled: isFinal && doubled,
          usedFiftyFifty: fiftyUsedThisQ,
        });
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
        setLocalScore(res.view.quiz.myRun?.score ?? localScore + res.entry.points);
        setLocalStreak(res.entry.streakAfter);
        if (res.entry.usedFiftyFifty) setFiftySpent(true);
        setReveal({
          correctIndex: res.correctIndex,
          quip: res.quip,
          points: res.entry.points,
          correct: res.entry.correct,
        });
        autoNextRef.current = window.setTimeout(handleNext, res.entry.correct ? 1500 : 2300);
      } catch {
        setPicked(null);
        void refresh();
      } finally {
        setBusy(false);
      }
    },
    [busy, reveal, question, view.id, me, index, isFinal, doubled, fiftyUsedThisQ, localScore, bump, setView, refresh, playSound, triggerHaptic, handleNext],
  );

  const handleUseFifty = useCallback(() => {
    if (!question || fiftySpent || fiftyUsedThisQ) return;
    const elim = fiftyFiftyEliminations(question, quizSeedHash(`${view.seed}:${me}:${index}`));
    setRedacted(elim);
    setFiftyUsedThisQ(true);
  }, [question, fiftySpent, fiftyUsedThisQ, view.seed, me, index]);

  useEffect(
    () => () => {
      if (autoNextRef.current) window.clearTimeout(autoNextRef.current);
    },
    [],
  );

  if (!question) return null;

  const rivalName = view.style === 'bot' ? 'Bot' : other ? (view.names[other] ?? 'Rival') : null;
  const rivalCount = view.style === 'bot' ? botCount : (live?.answered ?? view.quiz.rivalProgress?.answered ?? 0);
  const rivalScore = view.style === 'bot' ? botScore : (live?.score ?? view.quiz.rivalProgress?.score ?? null);

  return (
    <div className="mt-1 flex min-h-0 flex-1 flex-col overflow-y-auto">
      <QuizArena
        question={question}
        index={index}
        total={deck.length}
        secondsPerQ={view.quiz.setup.secondsPerQ}
        streak={localStreak}
        score={localScore}
        isFinal={isFinal}
        doubled={doubled}
        onToggleDouble={() => setDoubled((d) => !d)}
        fiftyAvailable={!fiftySpent && !fiftyUsedThisQ}
        redactedIndices={redacted}
        onUseFifty={handleUseFifty}
        pickedIndex={picked}
        locked={busy}
        reveal={reveal}
        fit
        onPick={(choice, ms) => void submitAnswer(choice, ms)}
        onTimeout={() => void submitAnswer(-1, view.quiz.setup.secondsPerQ * 1000)}
        onNext={handleNext}
        nextLabel={isFinal ? 'See results' : 'Next'}
        topSlot={
          rivalName && (view.style === 'pvp' || view.style === 'bot') ? (
            <div className="flex items-center justify-between rounded-xl border-[1.5px] border-ink/25 bg-card/90 px-3 py-1 text-xs font-extrabold">
              <span className="truncate text-pink">{rivalName}</span>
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

function QuizWaiting({
  view,
  me,
  other,
  live,
  act,
  onLeave,
}: {
  view: QuizSoloView;
  me: string;
  other: string | null;
  live: LiveQuizState | null;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const myRun = view.quiz.myRun;
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-4 text-center">
      <p className="font-display text-3xl font-extrabold">Edition locked in!</p>
      <p className="numeral text-5xl font-black">{(myRun?.score ?? 0).toLocaleString()}</p>
      <p className="text-sm font-bold text-ink-soft">
        {myRun?.correctCount ?? 0}/{view.quiz.deck.length} correct
      </p>
      {other && view.startedAt[other] && !view.finishedAt[other] && (
        <LiveSpectateCard
          playId={view.id}
          otherUid={other}
          otherName={view.names[other] ?? 'Rival'}
          mode="quiz"
          total={view.quiz.deck.length}
          myScore={myRun?.score ?? 0}
        />
      )}
      <p className="text-sm font-semibold text-ink-soft">
        {other
          ? `Waiting for ${view.names[other] ?? 'your rival'} (${live?.answered ?? view.quiz.rivalProgress?.answered ?? 0}/${view.quiz.deck.length} done). Safe to leave — we’ll notify you!`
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

function QuizResults({ view, me, spectator }: { view: QuizSoloView; me: string; spectator?: boolean }) {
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


  const myRun: QuizRunRecord | null = spectator ? null : view.quiz.myRun;
  const rivalRun: QuizRunRecord | null = view.style === 'bot' ? view.quiz.botRun : view.quiz.rivalRun;
  const rightAnswerByQ = useMemo(() => {
    const map = new Map<string, QuizAnswerLog>();
    for (const a of rivalRun?.answers ?? []) map.set(a.questionId, a);
    return map;
  }, [rivalRun]);
  const mineByQ = new Map((myRun?.answers ?? []).map((a) => [a.questionId, a]));
  const recapAnswers = view.quiz.deck.flatMap((id) => mineByQ.get(id) ?? rightAnswerByQ.get(id) ?? []);

  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-5 pt-2 pb-10">
      <div className="pt-2 text-center">
        {outcome && <ResultStamp outcome={outcome} />}
        {view.style === 'solo' && <p className="kicker">Final edition</p>}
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

      {recapAnswers.length > 0 && (
        <div className="sheet-flat rounded-xl border-2 border-ink bg-card p-3.5 shadow-print-sm">
          <p className="kicker mb-2.5 text-xs">Edition recap</p>
          <ul className="space-y-2.5">
            {recapAnswers.map((a, i) => {
              const q = quizQuestionById(a.questionId);
              if (!q) return null;
              const mine = mineByQ.get(a.questionId) ?? null;
              const theirs = right ? (rightAnswerByQ.get(a.questionId) ?? null) : null;
              const renderPickPill = (label: string, log: QuizAnswerLog | null, tone: 'left' | 'right') => {
                if (!log) return (
                  <div className="min-w-0 rounded-lg border border-dashed border-ink/30 px-2 py-1.5 text-ink-soft">
                    <p className="truncate font-bold">{label}</p>No answer
                  </div>
                );
                const chosen = log.choiceIndex >= 0 && log.choiceIndex <= 3 ? q.options[log.choiceIndex] : 'Timed out';
                return (
                  <div
                    className={cn(
                      'flex min-w-0 items-start gap-1.5 rounded-lg border-[1.5px] px-2 py-1.5 text-[0.7rem]',
                      log.correct ? 'border-kelly/50 bg-kelly/10' : 'border-tomato/45 bg-tomato/10'
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border border-ink',
                        log.correct ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato'
                      )}
                    >
                      {log.correct ? <Check className="h-2.5 w-2.5" strokeWidth={3.5} /> : <X className="h-2.5 w-2.5" strokeWidth={3.5} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className={cn('truncate font-black', tone === 'left' ? 'text-pink-text' : 'text-cobalt-text')}>
                          {label}
                        </span>
                        <span className={cn('numeral shrink-0 font-black', log.points > 0 ? 'text-kelly-text' : log.points < 0 ? 'text-tomato-text' : 'text-ink-soft')}>
                          {log.points > 0 ? `+${log.points}` : log.points}
                        </span>
                      </div>
                      <p className="font-semibold text-ink [overflow-wrap:anywhere]">
                        {chosen}
                        {log.doubled && <span className="ml-1 rounded bg-sun px-1 py-0.5 text-[0.58rem] font-black text-on-sun">2×</span>}
                      </p>
                    </div>
                  </div>
                );
              };

              if (right && (mine || theirs)) {
                return (
                  <li key={`${a.questionId}-${i}`} className="space-y-2 rounded-xl border-2 border-ink/20 bg-paper p-2.5 text-xs">
                    <div>
                      <p className="font-bold leading-snug text-ink">{q.prompt}</p>
                      <p className="mt-0.5 text-[0.7rem] text-ink-soft">
                        Answer: <strong className="text-ink">{q.options[q.answerIndex]}</strong>
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {renderPickPill(spectator ? nameOf(left) : 'You', mine, 'left')}
                      {renderPickPill(nameOf(right), theirs, 'right')}
                    </div>
                  </li>
                );
              }

              return (
                <li
                  key={`${a.questionId}-${i}`}
                  className={cn(
                    'flex items-start gap-2.5 rounded-lg border-[1.5px] p-2.5 text-xs',
                    a.correct ? 'border-kelly/50 bg-kelly/10' : 'border-tomato/45 bg-tomato/10',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-ink',
                      a.correct ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato',
                    )}
                  >
                    {a.correct ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-snug text-ink">{q.prompt}</p>
                    <p className="mt-0.5 text-ink-soft">
                      Answer: <strong className="text-ink">{q.options[q.answerIndex]}</strong>
                      {a.doubled && <span className="ml-1.5 rounded bg-sun px-1 py-0.5 text-[0.6rem] font-black text-on-sun">2×</span>}
                    </p>
                  </div>
                  <span className={cn('numeral shrink-0 font-black', a.points > 0 ? 'text-kelly' : a.points < 0 ? 'text-tomato' : 'text-ink-soft')}>
                    {a.points > 0 ? `+${a.points}` : a.points}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}


    </section>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
 * SYNCHRONIZED PARTY ROOM (2–8 PLAYERS)
 * ════════════════════════════════════════════════════════════════════════ */

function QuizPartyRoom({
  view,
  me,
  act,
  here,
  focused,
  connected,
  onLeave,
}: {
  view: QuizPartyView;
  me: string;
  act: (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  connected: boolean;
  onLeave: () => void;
}) {
  const qp = view.quizParty;
  const isSeated = view.players.includes(me);
  const isHost = view.createdBy === me;
  const hostHere = Boolean(here[view.createdBy]);

  // Soft 15s offline host takeover prompt.
  const [hostOfflineSecs, setHostOfflineSecs] = useState(0);
  useEffect(() => {
    if (isHost || !isSeated || hostHere) {
      setHostOfflineSecs(0);
      return;
    }
    const t = window.setInterval(() => setHostOfflineSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isHost, isSeated, hostHere]);

  const sortedStandings = useMemo(() => {
    return [...view.players]
      .map((uid) => ({
        uid,
        name: view.names[uid] ?? 'Player',
        ...(qp.players[uid] ?? { score: 0, streak: 0, bestStreak: 0, correctCount: 0, fiftyFiftyUsed: false, totalElapsedMs: 0 }),
      }))
      .sort((a, b) => b.score - a.score || a.totalElapsedMs - b.totalElapsedMs);
  }, [view.players, view.names, qp.players]);

  const phaseLabel =
    qp.phase === 'lobby'
      ? 'Lobby'
      : qp.phase === 'question'
        ? `Q${qp.questionIndex + 1}/${qp.totalQuestions}`
        : qp.phase === 'reveal'
          ? 'Reveal'
          : 'Podium';

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Pop Press"
        onBack={onLeave}
        mode={{ icon: Users, label: `Party · ${view.players.length}/${qp.setup.maxPlayers}`, detail: phaseLabel }}
      >
        <MatchStatusBar connected={connected} className="mb-1" />
      </GameBanner>

      {!isHost && isSeated && hostOfflineSecs >= 15 && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border-2 border-ink bg-sun/35 px-3 py-2 text-xs font-bold">
          <span>Host {view.names[view.createdBy] ?? ''} went offline.</span>
          <button
            type="button"
            onClick={() => void act('quiz_party_claim_host').catch(() => undefined)}
            className="btn-press h-7 shrink-0 bg-ink px-2.5 text-[0.7rem] text-paper [--press:2px]"
          >
            Take over host
          </button>
        </div>
      )}

      {!isSeated ? (
        <JoinQuizPartyCard view={view} act={act} />
      ) : qp.phase === 'lobby' ? (
        <QuizPartyLobby view={view} me={me} isHost={isHost} here={here} focused={focused} act={act} onLeave={onLeave} />
      ) : qp.phase === 'question' || qp.phase === 'reveal' ? (
        <QuizPartyStage view={view} me={me} isHost={isHost} standings={sortedStandings} act={act} />
      ) : (
        <QuizPartyPodium view={view} me={me} isHost={isHost} standings={sortedStandings} act={act} onLeave={onLeave} />
      )}
    </div>
  );
}

function JoinQuizPartyCard({
  view,
  act,
}: {
  view: QuizPartyView;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
}) {
  const { playSound } = useSound();
  const qp = view.quizParty;
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const canJoin = qp.phase === 'lobby' || qp.phase === 'podium';

  const join = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join', qp.requiresPasscode ? { passcode } : {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t join room');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-8 w-full max-w-md">
      <div className="sheet p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-pink text-on-pink shadow-print-sm">
          <Sparkles className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Pop Press Party Room</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          {view.names[view.createdBy] ?? 'Host'}’s Quiz Room
        </h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          {qp.setup.category} · {qp.setup.count} Qs · {qp.setup.secondsPerQ}s · {view.players.length}/{qp.setup.maxPlayers} seated
        </p>

        {!canJoin ? (
          <p className="mt-4 rounded-lg border border-ink/25 bg-sun/20 p-3 text-sm font-bold">
            Round is live right now — check back once they finish!
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {qp.requiresPasscode && (
              <Input
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Room passcode"
                {...NO_AUTOFILL}
                className="h-11 bg-card text-center font-bold"
              />
            )}
            {err && <p className="text-sm font-bold text-tomato">{err}</p>}
            <button type="button" disabled={busy} onClick={() => void join()} className="btn-press h-12 w-full bg-pink text-on-pink [--press:4px]">
              {busy ? 'Joining…' : 'Join Party Room'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function QuizPartyLobby({
  view,
  me,
  isHost,
  here,
  focused,
  act,
  onLeave,
}: {
  view: QuizPartyView;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const { playSound } = useSound();
  const qp = view.quizParty;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const canStart = view.players.length >= QUIZ_MIN_PARTY;

  const updateCfg = (patch: Record<string, unknown>) => {
    playSound('click_pallo');
    void act('quiz_party_config', { config: patch }).catch(() => undefined);
  };

  const start = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('quiz_party_start');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-4 pb-8">
      <LobbyInviteBar code={view.id} url={url} isPrivate={qp.requiresPasscode} />

      {/* Roster */}
      <div className="sheet rounded-2xl border-2 border-ink bg-card p-4 shadow-print-sm">
        <div className="flex items-center justify-between">
          <p className="kicker text-xs">
            Seated ({view.players.length}/{qp.setup.maxPlayers})
          </p>
          {qp.requiresPasscode && (
            <span className="inline-flex items-center gap-1 rounded-full border border-ink/25 bg-paper px-2 py-0.5 text-[0.68rem] font-extrabold">
              <Lock className="h-3 w-3" /> Private
            </span>
          )}
        </div>
        <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {view.players.map((uid) => {
            const pHere = uid === me || Boolean(here[uid]);
            const pFocused = uid === me || Boolean(focused[uid]);
            return (
              <li
                key={uid}
                className="flex items-center gap-2.5 rounded-xl border-[1.5px] border-ink bg-paper p-2"
              >
                <ProfileFrame uid={uid} name={view.names[uid] ?? 'Player'} size={36} tone={uid === view.createdBy ? 'ink' : 'pink'} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate font-display text-sm font-bold">
                    <PlayerName uid={uid} name={view.names[uid] ?? 'Player'} />
                    {uid === view.createdBy && <Crown className="h-3.5 w-3.5 shrink-0 fill-sun text-ink" />}
                  </p>
                  <p className="text-[0.68rem] font-semibold text-ink-soft">
                    {!pHere ? 'Offline' : !pFocused ? 'Tabbed out' : 'Ready'}
                  </p>
                </div>
                {isHost && uid !== me && (
                  <button
                    type="button"
                    onClick={() => void act('quiz_party_kick', { target: uid }).catch(() => undefined)}
                    className="grid h-7 w-7 place-items-center rounded-md border border-ink/20 text-ink-soft hover:border-tomato hover:text-tomato"
                    aria-label="Remove player"
                  >
                    <UserX className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Host controls */}
      {isHost && (
        <div className="sheet-flat space-y-3 rounded-2xl border-2 border-ink bg-card p-4">
          <p className="kicker text-xs">Edition rules</p>
          <div className="flex flex-wrap gap-1.5">
            {QUIZ_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => updateCfg({ category: cat })}
                className={cn(
                  'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold',
                  qp.setup.category === cat ? 'bg-pink text-on-pink' : 'bg-paper',
                )}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[0.68rem] font-extrabold text-ink-soft">Questions</p>
              <div className="mt-1 flex gap-1">
                {QUIZ_COUNTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => updateCfg({ count: n })}
                    className={cn('h-8 flex-1 rounded-lg border-[1.5px] border-ink text-xs font-black', qp.setup.count === n ? 'bg-ink text-paper' : 'bg-paper')}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[0.68rem] font-extrabold text-ink-soft">Timer</p>
              <div className="mt-1 flex gap-1">
                {QUIZ_TIMERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => updateCfg({ secondsPerQ: s })}
                    className={cn('h-8 flex-1 rounded-lg border-[1.5px] border-ink text-xs font-black', qp.setup.secondsPerQ === s ? 'bg-ink text-paper' : 'bg-paper')}
                  >
                    {s}s
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

      {isHost ? (
        <button
          type="button"
          disabled={busy || !canStart}
          onClick={() => void start()}
          className="btn-press h-13 w-full bg-pink text-base text-on-pink [--press:4px] disabled:opacity-50"
        >
          {busy ? 'Starting…' : canStart ? 'Start Party Quiz' : `Need ${QUIZ_MIN_PARTY}+ players`}
        </button>
      ) : (
        <p className="rounded-xl border border-ink/25 bg-card p-3 text-center text-sm font-bold text-ink-soft">
          Waiting for {view.names[view.createdBy] ?? 'host'} to start the edition…
        </p>
      )}

      <button
        type="button"
        onClick={onLeave}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft hover:border-tomato hover:text-tomato"
      >
        <LogOut className="h-4 w-4" /> Leave room
      </button>
    </section>
  );
}

function QuizPartyStage({
  view,
  me,
  isHost,
  standings,
  act,
}: {
  view: QuizPartyView;
  me: string;
  isHost: boolean;
  standings: Array<{
    uid: string;
    name: string;
    score: number;
    streak: number;
    bestStreak: number;
    correctCount: number;
    fiftyFiftyUsed: boolean;
    totalElapsedMs: number;
  }>;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
}) {
  const { playSound, triggerHaptic } = useSound();
  const qp = view.quizParty;
  const q = qp.currentQuestion;
  const myState = qp.players[me] ?? { score: 0, streak: 0, bestStreak: 0, correctCount: 0, fiftyFiftyUsed: false, totalElapsedMs: 0 };
  const isFinal = qp.questionIndex >= qp.totalQuestions - 1;
  const [doubled, setDoubled] = useState(false);
  const [localPicked, setLocalPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const revealFiredRef = useRef<string | null>(null);
  const nextFiredRef = useRef<string | null>(null);
  const stageKey = `${qp.round}:${qp.questionIndex}`;

  useEffect(() => {
    setDoubled(false);
    setLocalPicked(null);
  }, [stageKey, qp.phase]);

  // Auto-trigger server reveal once timer ends.
  const triggerReveal = useCallback(() => {
    if (qp.phase !== 'question' || revealFiredRef.current === stageKey) return;
    revealFiredRef.current = stageKey;
    void act('quiz_party_reveal').catch(() => {
      revealFiredRef.current = null;
    });
  }, [qp.phase, stageKey, act]);

  // Auto-advance from reveal once revealEndsAt expires (any player can ping so rooms never stall!).
  const triggerNext = useCallback(() => {
    if (qp.phase !== 'reveal' || nextFiredRef.current === stageKey) return;
    nextFiredRef.current = stageKey;
    void act('quiz_party_next').catch(() => {
      nextFiredRef.current = null;
    });
  }, [qp.phase, stageKey, act]);

  useEffect(() => {
    if (qp.phase !== 'reveal' || !qp.revealEndsAt) return;
    const ms = Math.max(0, qp.revealEndsAt - Date.now());
    const t = window.setTimeout(triggerNext, ms + 250);
    return () => window.clearTimeout(t);
  }, [qp.phase, qp.revealEndsAt, triggerNext]);

  // Play reveal sound on entering reveal.
  const lastSoundIdx = useRef<string | null>(null);
  useEffect(() => {
    if (qp.phase !== 'reveal' || lastSoundIdx.current === stageKey) return;
    lastSoundIdx.current = stageKey;
    if (qp.myAnswer?.correct) {
      playSound('success_green');
      triggerHaptic('success');
    } else {
      playSound('cancel');
      triggerHaptic('warning');
    }
  }, [qp.phase, stageKey, qp.myAnswer, playSound, triggerHaptic]);

  const handlePick = async (choiceIndex: number, elapsedMs: number) => {
    if (busy || qp.myAnswer) return;
    setBusy(true);
    setLocalPicked(choiceIndex);
    try {
      await act('quiz_party_answer', {
        index: qp.questionIndex,
        choiceIndex,
        elapsedMs,
        doubled: isFinal && doubled,
        usedFiftyFifty: Boolean(qp.myRedacted?.length),
      });
    } catch {
      setLocalPicked(null);
    } finally {
      setBusy(false);
    }
  };

  const handleFifty = async () => {
    if (busy || myState.fiftyFiftyUsed || qp.myRedacted) return;
    setBusy(true);
    try {
      await act('quiz_party_fifty');
    } finally {
      setBusy(false);
    }
  };

  if (!q) return null;

  const revealInfo: QuizRevealInfo | null =
    qp.phase === 'reveal' && typeof q.answerIndex === 'number'
      ? {
          correctIndex: q.answerIndex,
          quip: q.quip ?? '',
          points: qp.myAnswer?.points,
          correct: qp.myAnswer?.correct,
          optionCounts: qp.optionCounts,
        }
      : null;

  const lockedCount = qp.answeredUids.length;

  return (
    <div className="mt-3 space-y-3">
      <QuizArena
        question={q}
        index={qp.questionIndex}
        total={qp.totalQuestions}
        secondsPerQ={qp.setup.secondsPerQ}
        endsAt={qp.phase === 'question' ? qp.questionEndsAt : null}
        streak={myState.streak}
        score={myState.score}
        isFinal={isFinal}
        doubled={doubled}
        onToggleDouble={() => setDoubled((d) => !d)}
        fiftyAvailable={!myState.fiftyFiftyUsed && !qp.myRedacted}
        redactedIndices={qp.myRedacted ?? []}
        onUseFifty={() => void handleFifty()}
        pickedIndex={qp.myAnswer ? qp.myAnswer.choiceIndex : localPicked}
        locked={Boolean(qp.myAnswer) || busy}
        reveal={revealInfo}
        onPick={(c, ms) => void handlePick(c, ms)}
        onTimeout={triggerReveal}
        onNext={isHost && qp.phase === 'reveal' ? triggerNext : undefined}
        nextLabel={isFinal ? 'Show podium' : 'Next Q'}
        topSlot={
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-[1.5px] border-ink/25 bg-card px-3 py-1.5 text-xs font-extrabold">
            <span>
              {qp.phase === 'reveal'
                ? 'Everyone revealed!'
                : `${lockedCount}/${view.players.length} locked in`}
            </span>
            <div className="flex items-center gap-1">
              {view.players.map((uid) => {
                const done = qp.answeredUids.includes(uid);
                return (
                  <span
                    key={uid}
                    title={view.names[uid] ?? 'Player'}
                    className={cn(
                      'grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-ink text-[0.58rem] font-black transition-colors',
                      done ? 'bg-kelly text-on-kelly' : 'bg-paper text-ink-soft',
                    )}
                  >
                    {done ? '✓' : (view.names[uid] ?? '?').slice(0, 1).toUpperCase()}
                  </span>
                );
              })}
            </div>
          </div>
        }
        bottomSlot={
          <div className="sheet-flat rounded-xl border-2 border-ink bg-card p-3">
            <p className="kicker mb-2 text-[0.65rem]">Live standings</p>
            <ul className="space-y-1.5">
              {standings.slice(0, 5).map((p, idx) => (
                <li key={p.uid} className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="numeral w-4 font-black text-ink-soft">#{idx + 1}</span>
                    <span className="truncate">{p.name}</span>
                    {p.streak >= 2 && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-sun px-1 text-[0.6rem] font-black text-on-sun">
                        <Flame className="h-2.5 w-2.5" /> {p.streak}
                      </span>
                    )}
                  </span>
                  <span className="numeral shrink-0 font-black">{p.score.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        }
      />
    </div>
  );
}

function QuizPartyPodium({
  view,
  me,
  isHost,
  standings,
  act,
  onLeave,
}: {
  view: QuizPartyView;
  me: string;
  isHost: boolean;
  standings: Array<{
    uid: string;
    name: string;
    score: number;
    streak: number;
    bestStreak: number;
    correctCount: number;
    fiftyFiftyUsed: boolean;
    totalElapsedMs: number;
  }>;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const fx = useFx();
  const { claim } = useRewards();
  const fired = useRef(false);
  const top = standings[0];
  const won = Boolean(top && top.uid === me && top.score > 0);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    const pay = () => void claim({ source: 'play', id: view.id });
    void fx
      .fire({
        kind: 'game',
        outcome: won ? 'win' : 'draw',
        mode: 'pvp',
        title: top ? `${top.name} wins Pop Press!` : 'Edition finished!',
        detail: `${top?.score.toLocaleString() ?? 0} pts`,
      })
      .then(pay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const podiumOrder = [standings[1], standings[0], standings[2]].filter(Boolean);

  return (
    <section className="mx-auto mt-5 w-full max-w-lg space-y-5 pb-10">
      <div className="text-center">
        <span className="stamp text-2xl text-pink">Final Podium</span>
      </div>

      {/* Top 3 podium bars */}
      <div className="flex items-end justify-center gap-3 pt-4">
        {podiumOrder.map((p) => {
          const rank = standings.findIndex((x) => x.uid === p.uid) + 1;
          const heightCls = rank === 1 ? 'h-28 bg-sun text-on-sun' : rank === 2 ? 'h-20 bg-cobalt text-on-cobalt' : 'h-16 bg-pink text-on-pink';
          return (
            <div key={p.uid} className="flex w-28 flex-col items-center gap-1.5 text-center">
              <div className="relative">
                {rank === 1 && <Crown className="mx-auto -mb-1 h-6 w-6 fill-sun text-ink" />}
                <ProfileFrame uid={p.uid} name={p.name} size={rank === 1 ? 56 : 46} tone={rank === 1 ? 'pink' : 'cobalt'} />
              </div>
              <p className="w-full truncate font-display text-xs font-extrabold">{p.name}</p>
              <div className={cn('flex w-full flex-col items-center justify-center rounded-t-xl border-2 border-ink shadow-print-sm', heightCls)}>
                <span className="numeral text-xl font-black">#{rank}</span>
                <span className="numeral text-xs font-black">{p.score.toLocaleString()}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full Leaderboard */}
      <div className="sheet-flat rounded-2xl border-2 border-ink bg-card p-4">
        <p className="kicker mb-2.5 text-xs">Final standings</p>
        <ul className="space-y-2">
          {standings.map((p, idx) => (
            <li key={p.uid} className="flex items-center justify-between gap-2 rounded-lg border border-ink/20 bg-paper px-3 py-2 text-sm font-bold">
              <span className="flex min-w-0 items-center gap-2">
                <span className="numeral w-5 font-black text-ink-soft">#{idx + 1}</span>
                <span className="truncate"><PlayerName uid={p.uid} name={p.name} /></span>
                <span className="text-[0.68rem] font-semibold text-ink-soft">
                  {p.correctCount}/{view.quizParty.totalQuestions}
                </span>
              </span>
              <span className="numeral font-black">{p.score.toLocaleString()} pts</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-2">
        {isHost ? (
          <button
            type="button"
            onClick={() => void act('quiz_party_start').catch(() => undefined)}
            className="btn-press h-12 w-full bg-pink text-on-pink [--press:4px]"
          >
            <RotateCcw className="h-4 w-4" /> Play another edition
          </button>
        ) : (
          <p className="text-center text-xs font-bold text-ink-soft">
            Waiting for host to launch another round…
          </p>
        )}
        <button
          type="button"
          onClick={onLeave}
          className="btn-press h-11 w-full bg-card [--press:3px]"
        >
          <Home className="h-4 w-4" /> Leave room
        </button>
      </div>
    </section>
  );
}
