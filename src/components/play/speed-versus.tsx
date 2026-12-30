'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { onValue, ref, set } from 'firebase/database';
import { BookOpen, Crown, Info, LogOut, Swords, X, Zap } from 'lucide-react';
import { DictionaryDefinition } from '@/components/daily/dictionary-definition';

import { PlayArea, type SubmitResult } from '@/components/game/play-area';
import { GameBanner, type BannerPlayer } from '@/components/game/game-banner';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { revealDuration } from '@/components/game/game-grid';
import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { PlayerName } from '@/components/profile/player-name';
import { useToast } from '@/hooks/use-toast';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { socialPost } from '@/lib/social-client';
import { isValidGuess } from '@/lib/words/lexicon';
import { scoreGuess, type GuessResult } from '@/lib/wordle';
import { SPEED_SKIP_PENALTY_MS, SPEED_TRIES, formatSpeedClock, speedBonusMs, speedDeadline, speedSolved, speedTries, speedWords } from '@/lib/play/speed';
import { ProfileFrame } from '@/components/profile-frame';
import { cn } from '@/lib/utils';

import { howToSteps } from './how-to';
import { CountdownOverlay } from './countdown-overlay';
import { DemoGuess, ModeInfoPanel } from './mode-kit';
import { LobbyInviteBar } from './lobby-invite-bar';
import { LobbyBotSwitch } from './lobby-bot-switch';
import { RivalStartedBanner } from './invite-friend-button';
import { LiveSpectateCard, LiveSpectateLockedNote } from './live-spectate-card';
import { ResultActions } from '@/components/play/result-actions';
import { ResultStamp } from './result-stamp';
import { PairRecord } from './pair-record';
import { speedClockLabel, speedLettersLabel } from './speed-kit';
import type { usePlay, PlayView } from './use-play';

/**
 * Speed against a friend. Same words for both, in the same order, one clock each.
 * Each solve adds time; most solved wins, and a tie goes to fewer guesses.
 * While you race, each side's progress rides on the play's live channel
 * (games/play_<id>/typing/<uid>/speed), so you see the other one's count and clock.
 */

type Play = ReturnType<typeof usePlay>;
type SpeedView = PlayView & { speed: NonNullable<PlayView['speed']> };
type Live = { solved: number; streak: number; tries?: number; lastRows?: string[]; end: number; done?: boolean };

/** How far this device's clock is from the server's, measured when the race starts. */
const skewKey = (id: string) => `wm:speed-skew:${id}`;
const wordDraftKey = (id: string, idx: number) => `wm:speed-word:${id}:${idx}`;
const readWordDraft = (id: string, idx: number): GuessResult[] => {
  try {
    const raw = window.sessionStorage.getItem(wordDraftKey(id, idx));
    return raw ? (JSON.parse(raw) as GuessResult[]) : [];
  } catch {
    return [];
  }
};
const readSkew = (id: string) => {
  try {
    return Number(window.sessionStorage.getItem(skewKey(id))) || 0;
  } catch {
    return 0;
  }
};

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function SpeedVersus({
  view,
  me,
  act,
  setView,
  bump,
  here,
  focused = {},
  connected = true,
  players,
  onLeave,
}: {
  view: SpeedView;
  me: string;
  act: Play['act'];
  setView: Play['setView'];
  bump: Play['bump'];
  here: Record<string, boolean>;
  focused?: Record<string, boolean>;
  connected?: boolean;
  players?: BannerPlayer[];
  onLeave: () => void;
}) {
  const isPlayer = view.players.includes(me);
  const other = view.players.find((p) => p !== me) ?? null;
  const live = useLiveProgress(view.id, isPlayer ? other : null);
  const running = isPlayer && view.status !== 'done' && Boolean(view.startedAt[me]) && !view.finishedAt[me];
  const detail = [
    formatSpeedClock(view.speed.min),
    view.speed.letters === 'mix' ? 'Mixed 3–6' : null,
    view.speed.noBonus ? 'Strict clock' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  if (running)
    return (
      <Running
        view={view}
        me={me}
        other={other}
        live={live}
        otherHere={other ? Boolean(here[other]) : false}
        otherFocused={other ? Boolean(focused[other]) : false}
        connected={connected}
        act={act}
        setView={setView}
        bump={bump}
        onLeave={onLeave}
      />
    );

  let body;
  if (!isPlayer) {
    if (view.status === 'open') body = <JoinCard view={view} act={act} />;
    else if (view.status === 'done') body = <Results view={view} me={me} spectator />;
    else body = <Notice title="This race is full" body="Both seats are taken." />;
  } else if (view.status === 'done') body = <Results view={view} me={me} />;
  else if (view.finishedAt[me]) body = <Waiting view={view} me={me} other={other} live={live} here={other ? Boolean(here[other]) : false} onLeave={onLeave} />;
  else body = <Ready view={view} me={me} other={other} live={live} act={act} onLeave={onLeave} />;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner className="px-0" title="Speed" onBack={onLeave} mode={{ icon: Swords, label: 'Vs friend', detail }} players={players}>
        {view.status !== 'done' && (
          <MatchStatusBar
            connected={connected}
            peerName={other ? (view.names[other] ?? 'Opponent') : null}
            peerHere={other ? Boolean(here[other]) : undefined}
            peerFocused={other ? Boolean(focused[other]) : undefined}
          />
        )}
      </GameBanner>
      {body}
    </div>
  );
}

/* ── live channel: each side's count and clock ────────────────────────── */

function useLiveProgress(playId: string, other: string | null) {
  const { rtdb } = useFirebase();
  const [live, setLive] = useState<Live | null>(null);
  useEffect(() => {
    if (!rtdb || !other) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${other}/speed`),
      (snap) => setLive((snap.val() as Live | null) ?? null),
      () => {}
    );
  }, [rtdb, playId, other]);
  return live;
}

function usePublishProgress(playId: string) {
  const { rtdb, userId } = useFirebase();
  return useCallback(
    (p: Live) => {
      if (!rtdb || !userId) return;
      // A child of my typing node: allowed by the existing rules, and not a bump.
      void set(ref(rtdb, `games/play_${playId}/typing/${userId}/speed`), p).catch(() => {});
    },
    [rtdb, userId, playId]
  );
}

/** Ticks while mounted; for clocks. */
function useNow(ms = 250, on = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms, on]);
  return now;
}

/** One line on how the other one is doing: racing (count and clock), done, or not started. */
function rivalLine(view: SpeedView, other: string | null, live: Live | null, now: number) {
  if (!other) return 'Waiting for your friend to join';
  const name = view.names[other] ?? 'They';
  const solved = live?.solved ?? view.counts[other] ?? 0;
  if (view.finishedAt[other] || live?.done) return `${name} got ${solved}. Beat it.`;
  if (view.startedAt[other]) {
    const left = live?.end ? live.end - now : null;
    return `${name} is racing: ${solved} solved${left !== null && left > 0 ? `, ${fmt(left)} left` : ''}`;
  }
  return `${name} hasn’t started yet`;
}

/* ── before the race ──────────────────────────────────────────────────── */

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-16 text-center">
      <p className="font-display text-3xl font-extrabold">{title}</p>
      <p className="mt-2 text-ink-soft">{body}</p>
    </div>
  );
}

function InvitePanel({ view, me, act }: { view: SpeedView; me?: string; act?: Play['act'] }) {
  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const canToggle = Boolean(me && act && view.createdBy === me && view.status === 'open');
  return (
    <LobbyInviteBar
      code={view.id}
      url={url}
      isPrivate={!view.isPublic}
      canToggleVisibility={canToggle}
      onToggleVisibility={canToggle ? (nextPublic) => act!('visibility', { isPublic: nextPublic }) : undefined}
      initialInvitedUids={view.invitedUids ?? []}
      inviteTarget={{ kind: 'play', playId: view.id, gameTitle: 'Speed', url }}
    />
  );
}

/** The race card: clock, letters, and the rules in one line each. */
function RaceCard({ view, onInfo }: { view: SpeedView; onInfo: () => void }) {
  return (
    <div className="overflow-hidden rounded-xl border-2 border-ink bg-card shadow-print">
      <div className="relative overflow-hidden border-b-2 border-ink bg-tomato px-5 py-4 text-on-tomato">
        <span className="halftone pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30" aria-hidden />
        <div className="relative flex items-center gap-3">
          <span className="grid h-12 w-12 shrink-0 -rotate-6 place-items-center rounded-lg border-2 border-ink bg-sun text-on-sun shadow-print-sm">
            <Zap className="h-6 w-6 fill-current" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl font-extrabold leading-none">Same words, two clocks</p>
            <p className="mt-1 text-sm font-semibold opacity-90">Fastest brain wins.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onInfo}
          className="relative mt-3 inline-flex h-8 items-center gap-1 rounded-full border-2 border-ink bg-paper px-2.5 text-xs font-bold text-ink shadow-print-sm"
        >
          <Info className="h-3.5 w-3.5" strokeWidth={2.75} /> How to play
        </button>
      </div>
      <div className="px-4 py-4">
        <div className="flex justify-center">
          <DemoGuess size={34} />
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ['Clock', formatSpeedClock(view.speed.min), 'bg-sun text-on-sun -rotate-1'],
            ['Letters', view.speed.letters === 'mix' ? '3–6' : String(view.speed.letters), 'bg-card rotate-1'],
            ['Per solve', view.speed.noBonus ? '+0s' : '+5–16s', view.speed.noBonus ? 'bg-card -rotate-1' : 'bg-kelly text-on-kelly -rotate-1'],
          ].map(([k, v, tone]) => (
            <div key={k} className={cn('rounded-lg border-2 border-ink px-1 py-2.5 shadow-print-sm', tone)}>
              <dd className="numeral text-xl font-black leading-none">{v}</dd>
              <dt className="mt-1 text-[0.7rem] font-bold opacity-90">{k}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-center text-xs font-semibold text-ink-soft">{speedClockLabel(view.speed)}. Tie goes to fewer guesses.</p>
      </div>
    </div>
  );
}

function JoinCard({ view, act }: { view: SpeedView; act: Play['act'] }) {
  const { playSound } = useSound();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState(false);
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
    <section className="mx-auto mt-6 w-full max-w-md space-y-5">
      <p className="text-center font-display text-3xl font-extrabold leading-tight">
        <PlayerName uid={view.createdBy} name={host} /> wants a race
      </p>
      <RaceCard
        view={view}
        onInfo={() => {
          playSound('pop_tap');
          setInfo(true);
        }}
      />
      {err && <p className="text-center text-sm text-tomato">{err}</p>}
      <button type="button" disabled={busy} onClick={() => void join()} className="btn-press h-14 w-full bg-tomato text-lg text-on-tomato [--press:4px]">
        {busy ? 'Joining…' : 'Join the race'}
      </button>
      <InfoOverlay open={info} onClose={() => setInfo(false)} />
    </section>
  );
}

function InfoOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  useScrollLock(open);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <ModeInfoPanel open onClose={onClose} accent="tomato" title="Speed" steps={howToSteps('speed')} />
    </div>
  );
}

function Ready({ view, me, other, live, act, onLeave }: { view: SpeedView; me: string; other: string | null; live: Live | null; act: Play['act']; onLeave: () => void }) {
  const { playSound, playCue } = useSound();
  const [count, setCount] = useState<number | null>(null);
  const [info, setInfo] = useState(false);
  const now = useNow(1000);
  useScrollLock(count !== null);
  const begin = () => {
    playSound('ready');
    setCount(3);
  };
  useEffect(() => {
    if (count === null) return;
    playCue({ kind: 'countdown', step: count });
    if (count === 0) {
      const t0 = Date.now();
      void act('start')
        .then((v) => {
          const s = v.startedAt[me];
          try {
            if (s) window.sessionStorage.setItem(skewKey(view.id), String(Math.round(s - (t0 + Date.now()) / 2)));
          } catch {
            /* storage blocked */
          }
        })
        .catch(() => setCount(null));
      return;
    }
    const t = window.setTimeout(() => setCount((c) => (c === null ? null : c - 1)), 700);
    return () => window.clearTimeout(t);
  }, [count, act, playCue, me, view.id]);

  const canSoloSpeed = view.status === 'open' && view.createdBy === me && view.players.length === 1;

  return (
    <section className="mx-auto mt-2.5 w-full max-w-md space-y-2.5 pb-6">
      <RaceCard
        view={view}
        onInfo={() => {
          playSound('pop_tap');
          setInfo(true);
        }}
      />
      {view.status === 'open' && <InvitePanel view={view} me={me} act={act} />}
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
      {other && <PairRecord other={other} otherName={view.names[other]} mode="speed" kind="pvp" />}
      <p className="text-center text-sm font-semibold text-ink-soft" aria-live="polite">
        {rivalLine(view, other, live, now)}
      </p>
      {canSoloSpeed && (
        <LobbyBotSwitch
          variant="card"
          onSolo={() => {
            try {
              if (view.speed) {
                window.localStorage.setItem(
                  'wm-speed-settings',
                  JSON.stringify({
                    difficulty: view.speed.difficulty ?? 'normal',
                    letters: view.speed.letters ?? 5,
                    noBonus: Boolean(view.speed.noBonus),
                  })
                );
              }
            } catch {
              /* ignore storage errors */
            }
            window.location.assign('/speed?go=1');
          }}
        />
      )}
      <div className="space-y-1.5">
        <button type="button" onClick={begin} disabled={count !== null} className="btn-press h-12 w-full bg-tomato text-base text-on-tomato [--press:4px]">
          Start the clock
        </button>
        <button
          type="button"
          onClick={onLeave}
          disabled={count !== null}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-xs font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
        >
          <LogOut className="h-3.5 w-3.5" />
          Leave lobby
        </button>
      </div>
      <InfoOverlay open={info} onClose={() => setInfo(false)} />
      <CountdownOverlay count={count} accent="tomato" />
    </section>
  );
}

/* ── the race ─────────────────────────────────────────────────────────── */

function Running({
  view,
  me,
  other,
  live,
  otherHere,
  otherFocused,
  connected,
  act,
  setView,
  bump,
  onLeave,
}: {
  view: SpeedView;
  me: string;
  other: string | null;
  live: Live | null;
  otherHere: boolean;
  otherFocused: boolean;
  connected: boolean;
  act: Play['act'];
  setView: Play['setView'];
  bump: Play['bump'];
  onLeave: () => void;
}) {
  useScrollLock();
  const fx = useFx();
  const { toast } = useToast();
  const { playCue } = useSound();
  const publish = usePublishProgress(view.id);
  const { seed } = view;
  const { min, letters } = view.speed;
  const started = view.startedAt[me] ?? 0;

  // My log is mine to keep while racing: the server copy only ever catches up to it.
  const [log, setLog] = useState<number[]>(() => view.speed.log[me] ?? []);
  const [cur, setCur] = useState(() => (view.speed.log[me] ?? []).length);
  const [guesses, setGuesses] = useState<GuessResult[]>(() => readWordDraft(view.id, (view.speed.log[me] ?? []).length));

  // Persist in-progress guesses for the current word so a refresh keeps your row history.
  useEffect(() => {
    try {
      if (guesses.length > 0 && view.status !== 'done') {
        window.sessionStorage.setItem(wordDraftKey(view.id, cur), JSON.stringify(guesses));
      } else {
        window.sessionStorage.removeItem(wordDraftKey(view.id, cur));
      }
    } catch {
      /* storage blocked */
    }
  }, [view.id, view.status, cur, guesses]);
  const [locked, setLocked] = useState(false);
  const [streak, setStreak] = useState(0);
  const [bonus, setBonus] = useState<{ id: number; s: number; neg?: boolean } | null>(null);
  const [missed, setMissed] = useState<{ id: number; word: string; skipped?: boolean; penalized?: boolean } | null>(null);
  const [skew] = useState(() => readSkew(view.id));
  const now = useNow(100) + skew;

  const word = useMemo(() => speedWords(seed, letters, cur + 1)[cur], [seed, letters, cur]);
  const deadline = speedDeadline(started, min, log, { noBonus: view.speed.noBonus, letters });
  const left = Math.max(0, deadline - now);
  const solved = speedSolved(log);
  const urgent = left <= 10_000;

  // Moves go to the server one at a time, in order.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const send = useCallback(
    (index: number, tries: number, guess?: string) => {
      queue.current = queue.current
        .then(() => socialPost<{ ok: boolean; reason?: string; view: PlayView }>(`/api/play/${view.id}`, { action: 'speed', index, tries, guess }))
        .then((r) => {
          setView(r.view);
          bump();
          if (!r.ok && r.reason === 'time') toast({ title: 'That one landed after the clock' });
        })
        .catch((e: unknown) => toast({ title: 'A word didn’t count', description: e instanceof Error ? e.message : undefined }));
    },
    [view.id, setView, bump, toast]
  );

  // Clock: warn in the last ten seconds, then hand in the run.
  const ended = useRef(false);
  const lastWarn = useRef(0);
  useEffect(() => {
    const s = Math.ceil(left / 1000);
    if (s <= 10 && s > 0 && s !== lastWarn.current) {
      lastWarn.current = s;
      playCue({ kind: 'clockWarn' });
    }
    if (left > 0 || ended.current) return;
    ended.current = true;
    void queue.current.then(() => act('finish')).catch(() => undefined);
  }, [left, act, playCue]);

  // Tell the other side how it's going (including compact color grid marks for live spectating).
  const out = left <= 0;
  const lastRows = useMemo(
    () =>
      guesses.slice(-6).map((g) =>
        g.evaluations.map((ev) => (ev === 'correct' ? 'c' : ev === 'present' ? 'p' : 'a')).join('')
      ),
    [guesses]
  );
  useEffect(() => {
    publish({
      solved,
      streak,
      tries: speedTries(log) + guesses.length,
      lastRows,
      end: deadline,
      done: out,
    });
  }, [publish, solved, streak, log, guesses.length, lastRows, deadline, out]);

  const onSubmit = useCallback(
    async (guess: string): Promise<SubmitResult> => {
      if (locked || left <= 0) return { ok: false, message: 'Hold on' };
      if (!(await isValidGuess(guess, word.length))) return { ok: false, message: 'Not in our dictionary' };
      const entry: GuessResult = { word: guess, evaluations: scoreGuess(guess, word), playerId: me, submittedAt: new Date().toISOString() };
      const next = [...guesses, entry];
      setGuesses(next);
      const won = guess === word;
      if (!won && next.length < SPEED_TRIES) return { ok: true };
      setLocked(true);
      const index = cur;
      const tries = won ? next.length : 0;
      // The time bonus counts the moment you solve it; the next word waits for the reveal.
      setLog((l) => [...l, tries]);
      send(index, tries, won ? guess : undefined);
      const wait = revealDuration(word.length) + (won ? 420 : 300);
      window.setTimeout(() => {
        if (won) {
          const s = streak + 1;
          setStreak(s);
          if (!view.speed.noBonus) setBonus({ id: Date.now(), s: speedBonusMs(tries) / 1000 });
          if (s >= 2) void fx.fire({ kind: 'combo', level: s - 1, label: `${s} in a row` });
          else playCue({ kind: 'roundWin', mode: 'speed', intensity: 0 });
        } else {
          // No pause in a race: show the word and move on.
          setStreak(0);
          setMissed({ id: Date.now(), word });
          playCue({ kind: 'roundLoss', mode: 'speed' });
        }
        try {
          window.sessionStorage.removeItem(wordDraftKey(view.id, index));
        } catch {
          /* storage blocked */
        }
        setGuesses([]);
        setCur(index + 1);
        setLocked(false);
      }, wait);
      return { ok: true };
    },
    [locked, left, word, guesses, me, cur, view.id, send, streak, fx, playCue]
  );

  const skipWord = useCallback(() => {
    if (locked || left <= 0 || !word) return;
    const index = cur;
    const penalized = letters === 'mix';
    playCue({ kind: 'roundLoss', mode: 'speed' });
    setStreak(0);
    setLog((l) => [...l, -1]);
    setMissed({ id: Date.now(), word, skipped: true, penalized });
    if (penalized) setBonus({ id: Date.now(), s: SPEED_SKIP_PENALTY_MS / 1000, neg: true });
    send(index, -1);
    try {
      window.sessionStorage.removeItem(wordDraftKey(view.id, index));
    } catch {
      /* storage blocked */
    }
    setGuesses([]);
    setCur(index + 1);
  }, [locked, left, word, cur, letters, playCue, send, view.id]);

  useEffect(() => {
    if (!bonus) return;
    const t = window.setTimeout(() => setBonus(null), 1200);
    return () => window.clearTimeout(t);
  }, [bonus]);
  useEffect(() => {
    if (!missed) return;
    const t = window.setTimeout(() => setMissed(null), 1800);
    return () => window.clearTimeout(t);
  }, [missed]);

  const heat = Math.min(10, streak);
  const winRow = useMemo(() => {
    const i = guesses.findIndex((g) => g.word === word);
    return i >= 0 ? i : null;
  }, [guesses, word]);

  const theirSolved = other ? (live?.solved ?? view.counts[other] ?? 0) : null;
  const theirLeft = other && live?.end && !live.done && !view.finishedAt[other] ? Math.max(0, live.end - now) : null;
  const lead = theirSolved === null ? 0 : solved - theirSolved;

  return (
    <div className="relative mx-auto flex w-full max-w-[34rem] flex-col" style={{ height: 'var(--app-h, 100dvh)', '--heat': heat / 10 } as CSSProperties}>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 transition-opacity duration-700"
        style={{
          opacity: 0.15 + heat * 0.07,
          background: `radial-gradient(120% 70% at 50% 0%, hsl(var(--sun) / ${0.35 + heat * 0.05}), hsl(var(--tomato) / ${0.15 + heat * 0.04}) 45%, transparent 75%)`,
        }}
      />
      <GameBanner
        title="Speed"
        onBack={onLeave}
        mode={{
          icon: Swords,
          label: 'Vs friend',
          detail: [letters === 'mix' ? 'Mixed 3–6' : null, view.speed.noBonus ? 'Strict clock' : null]
            .filter(Boolean)
            .join(' · ') || null,
        }}
      >
        <MatchStatusBar connected={connected} className="mb-1" />
        {/* My clock and count */}
        <div className="flex items-center gap-3 py-2">
          <span className={cn('numeral w-16 text-2xl font-extrabold tabular-nums', urgent && 'animate-bump text-tomato')} key={urgent ? Math.ceil(left / 1000) : 'calm'}>
            {fmt(left)}
          </span>
          <div className="relative h-3 min-w-0 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
            <div
              className={cn('absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear', urgent ? 'bg-tomato' : 'bg-sun')}
              style={{ width: `${Math.min(100, (left / (min * 60_000)) * 100)}%` }}
            />
          </div>
          <span className="flex items-baseline gap-1">
            <span className="numeral text-2xl font-extrabold">{solved}</span>
            <span className="text-sm text-ink-soft">solved</span>
          </span>
        </div>
        {/* The race: them, live */}
        <div className="flex h-7 items-center gap-2 text-sm" aria-live="polite">
          {other ? (
            <>
              <span
                className={cn(
                  'h-2 w-2 shrink-0 rounded-full',
                  otherHere ? (otherFocused ? 'bg-kelly' : 'bg-sun') : 'bg-ink/30'
                )}
                title={otherHere ? (otherFocused ? 'Online' : 'Tabbed out') : 'Offline'}
                aria-hidden
              />
              <span className="min-w-0 truncate font-semibold">{view.names[other] ?? 'Them'}</span>
              <span className="numeral shrink-0 font-black">{theirSolved}</span>
              <span className="shrink-0 text-ink-soft">
                {theirLeft !== null ? fmt(theirLeft) : view.finishedAt[other] || live?.done ? 'done' : view.startedAt[other] ? '' : 'not started'}
              </span>
              <span
                className={cn(
                  'ml-auto shrink-0 rounded-full border-2 border-ink px-2 text-xs font-black leading-5',
                  lead > 0 ? 'bg-kelly text-on-kelly' : lead < 0 ? 'bg-tomato text-on-tomato' : 'bg-card'
                )}
              >
                {lead > 0 ? `Up ${lead}` : lead < 0 ? `Down ${-lead}` : 'Level'}
              </span>
            </>
          ) : (
            <span className="text-ink-soft">No rival yet. Your score waits for them.</span>
          )}
          {bonus && (
            <span key={bonus.id} className={cn('shrink-0 animate-stamp-in font-display text-sm font-black', bonus.neg ? 'text-tomato' : 'text-kelly')}>
              {bonus.neg ? `−${bonus.s}s` : `+${bonus.s}s`}
            </span>
          )}
        </div>
      </GameBanner>

      {missed && (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] z-20 flex justify-center px-4" aria-live="polite">
          <p
            key={missed.id}
            className={cn(
              'animate-stamp-in rounded-md border-2 border-ink px-4 py-1.5 font-display text-lg font-black shadow-print',
              missed.skipped ? 'bg-sun text-on-sun' : 'bg-tomato text-on-tomato'
            )}
          >
            {missed.skipped ? `Skipped · ${missed.word.toUpperCase()}${missed.penalized ? ' (−10s)' : ''}` : `It was ${missed.word.toUpperCase()}`}
          </p>
        </div>
      )}

      {word && (
        <PlayArea
          wordLength={word.length}
          maxAttempts={SPEED_TRIES}
          guesses={guesses}
          canType={!locked && left > 0}
          roundKey={cur}
          winRow={winRow}
          onSubmit={onSubmit}
          fxMode="speed"
          intensity={heat * 2}
          status={
            <div className="flex items-center gap-2">
              <span className="numeral text-base">{SPEED_TRIES - guesses.length} left</span>
              <button
                type="button"
                disabled={locked || left <= 0}
                onClick={skipWord}
                className={cn(
                  'inline-flex h-7 items-center rounded-full border-[1.5px] px-2.5 text-[0.7rem] font-black transition-colors disabled:opacity-40',
                  letters === 'mix'
                    ? 'border-tomato/70 bg-tomato/15 text-tomato hover:bg-tomato hover:text-on-tomato'
                    : 'border-ink/40 bg-card text-ink hover:border-ink hover:bg-ink/[0.06]'
                )}
              >
                {letters === 'mix' ? 'Skip −10s' : 'Skip'}
              </button>
            </div>
          }
        />
      )}
    </div>
  );
}

/* ── after ────────────────────────────────────────────────────────────── */

function Waiting({ view, me, other, live, here, onLeave }: { view: SpeedView; me: string; other: string | null; live: Live | null; here: boolean; onLeave: () => void }) {
  const now = useNow(1000);
  const n = speedSolved(view.speed.log[me] ?? []);
  return (
    <section className="mx-auto mt-8 w-full max-w-md space-y-5 text-center">
      <p className="font-display text-3xl font-extrabold">Your run is in</p>
      <p>
        <span className="numeral text-6xl font-black">{n}</span>
        <span className="ml-2 text-ink-soft">{n === 1 ? 'word' : 'words'} solved</span>
      </p>
      {other && view.startedAt[other] && !view.finishedAt[other] && (
        <LiveSpectateCard
          playId={view.id}
          otherUid={other}
          otherName={view.names[other] ?? 'Rival'}
          mode="speed"
          myScore={n}
        />
      )}
      <p className="font-semibold text-ink-soft" aria-live="polite">
        {other && !view.startedAt[other] ? `${view.names[other]} hasn’t started. ${here ? 'They’re on the page.' : 'You’ll see both scores here.'}` : rivalLine(view, other, live, now)}
      </p>
      <p className="text-xs font-medium text-ink-soft">
        You can safely head to the Front Page — we’ll ping you when results arrive.
      </p>
      {!other && <InvitePanel view={view} />}
      <button
        type="button"
        onClick={onLeave}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
      >
        <LogOut className="h-4 w-4" />
        Leave lobby
      </button>
    </section>
  );
}

function Results({ view, me, spectator }: { view: SpeedView; me: string; spectator?: boolean }) {
  const fx = useFx();
  const { claim } = useRewards();
  const r = view.result;
  const other = view.players.find((p) => p !== me) ?? null;
  const left = spectator ? view.players[0] : me;
  const right = spectator ? (view.players[1] ?? null) : other;
  const name = (p: string | null) => (p ? (view.names[p] ?? 'Player') : '');
  const logOf = (p: string | null) => (p ? (view.speed.log[p] ?? []) : []);
  const score = (p: string | null) => (p ? (r?.scores[p] ?? speedSolved(logOf(p))) : 0);
  const outcome = spectator ? null : r?.winner === 'draw' ? 'draw' : r?.winner === me ? 'win' : 'loss';
  const tieBreak = Boolean(right) && score(left) === score(right) && r?.winner !== 'draw';

  const fired = useRef(false);
  useEffect(() => {
    if (fired.current || !r || spectator) return;
    fired.current = true;
    const pay = () => void claim({ source: 'play', id: view.id });
    if (!outcome) {
      pay();
      return;
    }
    void fx
      .fire({
        kind: 'game', recapKey: JSON.stringify([me, view.id]),
        outcome,
        mode: 'speed',
        title: outcome === 'win' ? 'You win' : outcome === 'loss' ? `${name(right)} wins` : 'Dead heat',
        detail: `${score(left)} to ${score(right)}${tieBreak ? ', on guesses' : ''}`,
      })
      .then(pay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r]);


  const side = (p: string | null, d: number) => {
    const label = p ? name(p) : '';
    return (
      <div className="min-w-0 animate-press-in" style={{ '--d': `${d}ms` } as CSSProperties}>
        {p && <ProfileFrame uid={p} name={label} size={64} tone={d ? 'cobalt' : 'pink'} className="mb-1.5" />}
        <p className={cn('truncate font-display font-bold', label.length > 13 ? 'text-sm sm:text-base' : 'text-base sm:text-lg')}>
          {p ? <PlayerName uid={p} name={label} /> : ''}
        </p>
        <p className="numeral flex items-center justify-center gap-1 text-[clamp(2.25rem,10vw,3rem)] font-black leading-tight">
          {r?.winner === p && <Crown className="h-6 w-6 fill-sun text-ink" aria-label="Winner" />}
          {score(p)}
        </p>
        <p className="text-sm text-ink-soft">{speedTries(logOf(p))} guesses</p>
      </div>
    );
  };

  return (
    <section className="mx-auto mt-5 w-full max-w-lg space-y-5 pb-10">
      <div className="pt-2 text-center">
        {outcome && <ResultStamp outcome={outcome} />}
        {tieBreak && <p className="mt-2 text-sm font-semibold text-ink-soft">Same count. Fewer guesses took it.</p>}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-3 text-center">
        {side(left, 0)}
        <span className="pb-6 font-display text-xl font-black text-ink-soft">vs</span>
        {side(right, 120)}
      </div>

      {!spectator && (
        <div className="space-y-2">
          <ResultActions
            id={view.id}
            rematchId={view.rematchId}
            label={'Rematch'}
            tone="bg-tomato text-on-tomato"
          />
        </div>
      )}

      {other && !spectator && <PairRecord other={other} otherName={view.names[other]} mode="speed" kind="pvp" />}

      <RunColumns view={view} left={left} right={right} />


    </section>
  );
}

/** Word by word, side by side: who solved what, in how many, what got away, and tap-to-open definitions. */
function RunColumns({ view, left, right }: { view: SpeedView; left: string; right: string | null }) {
  const [openDef, setOpenDef] = useState<{ word: string; won: boolean } | null>(null);
  const logs = [left, right].map((p) => (p ? (view.speed.log[p] ?? []) : []));
  const n = Math.max(...logs.map((l) => l.length));
  const leftUnfinishedIdx = logs[0].length;
  const totalWords = Math.max(n, leftUnfinishedIdx + 1);
  const allWords = speedWords(view.seed, view.speed.letters, totalWords);
  const words = allWords.slice(0, n);
  const leftUnfinishedWord = allWords[leftUnfinishedIdx] ?? null;

  const toggleDef = (w: string, won: boolean) => {
    setOpenDef((cur) => (cur?.word === w ? null : { word: w, won }));
  };

  const cell = (t: number | undefined) =>
    t === undefined ? (
      <span className="text-ink-soft">·</span>
    ) : t > 0 ? (
      <span className="numeral rounded border-2 border-ink bg-kelly px-1.5 text-xs font-black text-on-kelly">{t}/{SPEED_TRIES}</span>
    ) : t === -1 ? (
      <span className="rounded border-2 border-ink/40 bg-sun/30 px-1.5 text-xs font-bold text-ink">skipped</span>
    ) : (
      <span className="rounded border-2 border-dashed border-ink/40 px-1.5 text-xs font-bold text-ink-soft">missed</span>
    );

  return (
    <div className="space-y-3 rounded-xl border-2 border-ink bg-card p-4 shadow-print">
      <div className="flex items-center justify-between gap-2 text-xs text-ink-soft">
        <span className="kicker text-xs">Words from this run</span>
        <span className="inline-flex items-center gap-1 font-semibold">
          <BookOpen className="h-3 w-3" /> Tap any word to define
        </span>
      </div>

      {n > 0 && (
        <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-x-2 gap-y-1.5 text-sm">
          <span className="kicker text-xs">Word</span>
          <span className="truncate text-center text-xs font-bold">{view.names[left] ?? 'You'}</span>
          <span className="truncate text-center text-xs font-bold">{right ? (view.names[right] ?? 'Them') : ''}</span>
          {words.map((w, i) => {
            const won = (logs[0][i] ?? 0) > 0;
            const selected = openDef?.word === w;
            return (
              <div key={`${w}-${i}`} className="contents">
                <button
                  type="button"
                  onClick={() => toggleDef(w, won)}
                  aria-expanded={selected}
                  className={cn(
                    'inline-flex min-w-0 items-center gap-1 truncate rounded px-1 py-0.5 text-left font-display font-bold uppercase transition-colors hover:bg-paper-sunk',
                    selected && 'bg-paper-sunk underline decoration-cobalt decoration-2 underline-offset-4'
                  )}
                >
                  <span className="truncate">{w}</span>
                  <BookOpen className="h-3 w-3 shrink-0 text-ink-soft" />
                </button>
                <span className="text-center">{cell(logs[0][i])}</span>
                <span className="text-center">{right ? cell(logs[1][i]) : null}</span>
              </div>
            );
          })}
        </div>
      )}

      {leftUnfinishedWord && (
        <div className="flex items-center justify-between gap-2 border-t border-ink/15 pt-2.5 text-xs">
          <span className="font-semibold text-ink-soft">
            Word you didn’t find in time:{' '}
            <strong className="font-display text-sm font-black uppercase text-tomato">{leftUnfinishedWord}</strong>
          </span>
          <button
            type="button"
            onClick={() => toggleDef(leftUnfinishedWord, false)}
            aria-expanded={openDef?.word === leftUnfinishedWord}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border-[1.5px] border-ink bg-paper px-2.5 font-bold text-ink hover:bg-paper-sunk"
          >
            <BookOpen className="h-3 w-3" />
            <span>{openDef?.word === leftUnfinishedWord ? 'Hide' : 'Define'}</span>
          </button>
        </div>
      )}

      {openDef && (
        <div className="relative rounded-lg border-2 border-ink bg-paper p-3 shadow-print-sm animate-press-in">
          <button
            type="button"
            onClick={() => setOpenDef(null)}
            aria-label="Close definition"
            className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md border border-ink/25 bg-card text-ink-soft hover:border-ink hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="pr-7">
            <DictionaryDefinition word={openDef.word} isWinState={openDef.won} />
          </div>
        </div>
      )}
    </div>
  );
}

