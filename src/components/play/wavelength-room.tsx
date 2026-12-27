'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Crown,
  Home,
  Lock,
  LogOut,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  UserX,
  Users,
} from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { PlayerName } from '@/components/profile/player-name';
import { ProfileFrame } from '@/components/profile-frame';
import { Input } from '@/components/ui/input';
import {
  WAVELENGTH_CATEGORIES,
  WAVELENGTH_CLUE_MAX,
  WAVELENGTH_MIN_PLAYERS,
  WAVELENGTH_ROUNDS,
  type WavelengthClientState,
} from '@/lib/play/wavelength';
import { cn, NO_AUTOFILL } from '@/lib/utils';

import { GameOfflineHostBanner, GamePanel, GameStage } from './game-surface';
import { LobbyInviteBar } from './lobby-invite-bar';
import { WavelengthDial, type WavelengthPin } from './wavelength-dial';
import type { PlayView } from './use-play';

type WLView = PlayView & { wavelength: WavelengthClientState };

export function WavelengthRoom({
  view,
  me,
  act,
  here,
  focused = {},
  connected = true,
  onLeave,
}: {
  view: WLView;
  me: string;
  act: (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;
  here: Record<string, boolean>;
  focused?: Record<string, boolean>;
  connected?: boolean;
  onLeave: () => void;
}) {
  const wl = view.wavelength;
  const isSeated = view.players.includes(me);
  const isHost = view.createdBy === me;
  const hostHere = Boolean(here[view.createdBy]);

  const [hostOfflineSecs, setHostOfflineSecs] = useState(0);
  useEffect(() => {
    if (isHost || !isSeated || hostHere) {
      setHostOfflineSecs(0);
      return;
    }
    const t = window.setInterval(() => setHostOfflineSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isHost, isSeated, hostHere]);

  const phaseLabel =
    wl.phase === 'lobby'
      ? 'Lobby'
      : wl.phase === 'podium'
        ? 'Podium'
        : `Round ${wl.round}/${wl.config.totalRounds}`;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Dial In"
        onBack={onLeave}
        mode={{ icon: Users, label: `Party · ${view.players.length}/${wl.config.maxPlayers}`, detail: phaseLabel }}
      >
        <MatchStatusBar connected={connected} className="mb-1" />
      </GameBanner>

      {!isHost && isSeated && hostOfflineSecs >= 15 && (
        <GameOfflineHostBanner
          hostName={view.names[view.createdBy] ?? ''}
          onClaim={() => void act('wl_claim_host').catch(() => undefined)}
        />
      )}

      {!isSeated ? (
        <JoinWLCard view={view} act={act} />
      ) : wl.phase === 'lobby' ? (
        <WLLobby view={view} me={me} isHost={isHost} here={here} focused={focused} act={act} onLeave={onLeave} />
      ) : wl.phase === 'clue' ? (
        <WLClue view={view} me={me} isHost={isHost} here={here} act={act} />
      ) : wl.phase === 'dial' ? (
        <WLDial view={view} me={me} isHost={isHost} act={act} />
      ) : wl.phase === 'reveal' ? (
        <WLReveal view={view} me={me} isHost={isHost} act={act} />
      ) : (
        <WLPodium view={view} me={me} isHost={isHost} act={act} onLeave={onLeave} />
      )}
    </div>
  );
}

function JoinWLCard({ view, act }: { view: WLView; act: (a: string, e?: Record<string, unknown>) => Promise<PlayView> }) {
  const { playSound } = useSound();
  const wl = view.wavelength;
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const canJoin = wl.phase === 'lobby' || wl.phase === 'podium';

  const join = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join', wl.hasPasscode ? { passcode } : {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t join room');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-8 w-full max-w-md">
      <div className="sheet board-paper p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-sun text-on-sun shadow-print-sm">
          <Radio className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Dial In · Spectrum Party</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          {view.names[view.createdBy] ?? 'Host'}’s Frequency
        </h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          {wl.config.category} · {wl.config.totalRounds} rounds · {view.players.length}/{wl.config.maxPlayers} seated
        </p>

        {!canJoin ? (
          <p className="game-panel mt-4 bg-sun/20 p-3 text-sm font-bold">
            Game is live right now — check back once it wraps up!
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {wl.hasPasscode && (
              <Input
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Room passcode"
                {...NO_AUTOFILL}
                className="h-11 bg-card text-center font-bold"
              />
            )}
            {err && <p className="text-sm font-bold text-tomato">{err}</p>}
            <button type="button" disabled={busy} onClick={() => void join()} className="btn-press h-12 w-full bg-sun text-on-sun [--press:4px]">
              {busy ? 'Joining…' : 'Tune in'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function WLLobby({
  view,
  me,
  isHost,
  here,
  focused,
  act,
  onLeave,
}: {
  view: WLView;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const { playSound } = useSound();
  const wl = view.wavelength;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const canStart = view.players.length >= WAVELENGTH_MIN_PLAYERS;

  const updateCfg = (patch: Record<string, unknown>) => {
    playSound('click_pallo');
    void act('wl_config', { config: patch }).catch(() => undefined);
  };

  const start = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('wl_start');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-4 pb-8">
      <LobbyInviteBar code={view.id} url={url} isPrivate={wl.hasPasscode} />

      <GamePanel className="p-4">
        <div className="flex items-center justify-between">
          <p className="kicker text-xs">
            Seated ({view.players.length}/{wl.config.maxPlayers})
          </p>
          {wl.hasPasscode && (
            <span className="game-pill">
              <Lock className="h-3 w-3" /> Private
            </span>
          )}
        </div>
        <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {view.players.map((uid) => {
            const pHere = uid === me || Boolean(here[uid]);
            const pFocused = uid === me || Boolean(focused[uid]);
            return (
              <li key={uid} className="game-panel flex items-center gap-2.5 bg-paper p-2">
                <ProfileFrame uid={uid} name={view.names[uid] ?? 'Player'} size={36} tone={uid === view.createdBy ? 'ink' : 'cobalt'} />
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
                    onClick={() => void act('wl_kick', { target: uid }).catch(() => undefined)}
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
      </GamePanel>

      {isHost && (
        <GamePanel className="space-y-3 p-4">
          <p className="kicker text-xs">Spectrum deck &amp; length</p>
          <div className="flex flex-wrap gap-1.5">
            {WAVELENGTH_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => updateCfg({ category: cat })}
                className={cn(
                  'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold',
                  wl.config.category === cat ? 'bg-sun text-on-sun' : 'bg-paper',
                )}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {WAVELENGTH_ROUNDS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => updateCfg({ totalRounds: r })}
                className={cn(
                  'h-8 flex-1 rounded-lg border-[1.5px] border-ink text-xs font-black',
                  wl.config.totalRounds === r ? 'bg-ink text-on-ink' : 'bg-paper',
                )}
              >
                {r} rounds
              </button>
            ))}
          </div>
        </GamePanel>
      )}

      {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

      {isHost ? (
        <button
          type="button"
          disabled={busy || !canStart}
          onClick={() => void start()}
          className="btn-press h-13 w-full bg-sun text-base text-on-sun [--press:4px] disabled:opacity-50"
        >
          {busy ? 'Opening dial…' : canStart ? 'Start Dial In' : `Need ${WAVELENGTH_MIN_PLAYERS}+ players`}
        </button>
      ) : (
        <p className="game-panel p-3 text-center text-sm font-bold text-ink-soft">
          Waiting for {view.names[view.createdBy] ?? 'host'} to start the session…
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

function WLClue({
  view,
  me,
  isHost,
  here,
  act,
}: {
  view: WLView;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
}) {
  const { playSound } = useSound();
  const wl = view.wavelength;
  const isPsychic = wl.psychicUid === me;
  const psychicHere = Boolean(wl.psychicUid && here[wl.psychicUid]);
  const [clue, setClue] = useState('');
  const [busy, setBusy] = useState(false);
  const [waitSecs, setWaitSecs] = useState(0);

  useEffect(() => {
    setWaitSecs(0);
    if (isPsychic || !isHost) return;
    const t = window.setInterval(() => setWaitSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [wl.round, wl.psychicUid, isPsychic, isHost]);

  const showSkip = isHost && !isPsychic && (!psychicHere || waitSecs >= 15);

  const submitClue = async () => {
    if (!clue.trim() || busy) return;
    setBusy(true);
    playSound('ready');
    try {
      await act('wl_clue', { clue: clue.trim() });
      setClue('');
    } finally {
      setBusy(false);
    }
  };

  if (!wl.card) return null;

  return (
    <div className="mt-3 space-y-3">
      <GameStage accent="sun" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="game-pill bg-sun text-on-sun">
            {isPsychic ? 'You’re the Psychic!' : `${view.names[wl.psychicUid ?? ''] ?? 'Psychic'} is thinking…`}
          </span>
          <span className="game-pill">{wl.card.category}</span>
        </div>

        <WavelengthDial
          leftLabel={wl.card.left}
          rightLabel={wl.card.right}
          value={wl.target ?? 50}
          target={wl.target}
          showTarget={isPsychic}
        />

        {isPsychic ? (
          <form
            className="space-y-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              void submitClue();
            }}
          >
            <div className="flex gap-2">
              <Input
                value={clue}
                onChange={(e) => setClue(e.target.value.slice(0, WAVELENGTH_CLUE_MAX))}
                placeholder="Write one short clue for this exact spot…"
                {...NO_AUTOFILL}
                className="h-11 flex-1 bg-card font-bold"
              />
              <button
                type="submit"
                disabled={busy || !clue.trim()}
                className="btn-press h-11 shrink-0 bg-sun px-4 text-sm text-on-sun [--press:3px]"
              >
                <Send className="h-4 w-4" /> Send
              </button>
            </div>
            {!wl.redrewThisTurn && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void act('wl_redraw').catch(() => undefined)}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-soft hover:text-ink"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Redraw spectrum card (1× per turn)
              </button>
            )}
          </form>
        ) : (
          <div className="game-panel flex flex-col items-center gap-2 bg-paper p-3 text-center">
            <p className="text-sm font-bold text-ink-soft">
              Wait for {view.names[wl.psychicUid ?? ''] ?? 'the Psychic'} to drop a clue — then drag the dial!
            </p>
            {showSkip && (
              <button
                type="button"
                onClick={() => void act('wl_skip').catch(() => undefined)}
                className="btn-press h-8 bg-card px-3 text-xs [--press:2px]"
              >
                Skip Psychic
              </button>
            )}
          </div>
        )}
      </GameStage>
    </div>
  );
}

function WLDial({
  view,
  me,
  isHost,
  act,
}: {
  view: WLView;
  me: string;
  isHost: boolean;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
}) {
  const { playSound } = useSound();
  const wl = view.wavelength;
  const isPsychic = wl.psychicUid === me;
  const alreadyLocked = wl.myGuess !== null;
  const [dialVal, setDialVal] = useState(wl.myGuess ?? 50);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDialVal(wl.myGuess ?? 50);
  }, [wl.round, wl.gameNum, wl.myGuess]);

  const guessers = view.players.filter((u) => u !== wl.psychicUid);
  const lockedCount = wl.lockedUids.length;

  const lockIn = async () => {
    if (busy || alreadyLocked || isPsychic) return;
    setBusy(true);
    playSound('ready');
    try {
      await act('wl_guess', { value: dialVal });
    } finally {
      setBusy(false);
    }
  };

  if (!wl.card) return null;

  return (
    <div className="mt-3 space-y-3">
      <GameStage accent="sun" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="game-pill bg-ink text-on-ink">
            {lockedCount}/{guessers.length} tuned in
          </span>
          <div className="flex items-center gap-1">
            {guessers.map((uid) => {
              const done = wl.lockedUids.includes(uid);
              return (
                <span
                  key={uid}
                  className={cn(
                    'grid h-5 w-5 place-items-center rounded-full border-[1.5px] border-ink text-[0.58rem] font-black',
                    done ? 'bg-kelly text-on-kelly' : 'bg-paper text-ink-soft',
                  )}
                >
                  {done ? '✓' : (view.names[uid] ?? '?').slice(0, 1).toUpperCase()}
                </span>
              );
            })}
          </div>
        </div>

        {/* Stamped Psychic Clue */}
        <div className="game-panel bg-sun/25 px-4 py-3 text-center">
          <p className="text-[0.65rem] font-black uppercase text-ink-soft">
            {view.names[wl.psychicUid ?? ''] ?? 'Psychic'} says
          </p>
          <p className="mt-0.5 font-display text-2xl font-black leading-tight text-ink">
            “{wl.clue}”
          </p>
        </div>

        <WavelengthDial
          leftLabel={wl.card.left}
          rightLabel={wl.card.right}
          value={isPsychic ? (wl.target ?? 50) : alreadyLocked ? (wl.myGuess ?? dialVal) : dialVal}
          onChange={setDialVal}
          interactive={!isPsychic && !alreadyLocked}
          target={wl.target}
          showTarget={isPsychic}
        />

        {isPsychic ? (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-ink-soft">Watch the table tune in…</p>
            {isHost && lockedCount > 0 && (
              <button
                type="button"
                onClick={() => void act('wl_reveal').catch(() => undefined)}
                className="btn-press h-8 bg-ink px-3 text-xs text-on-ink [--press:2px]"
              >
                Reveal now
              </button>
            )}
          </div>
        ) : alreadyLocked ? (
          <div className="flex items-center justify-between gap-2">
            <p className="game-pill bg-kelly text-on-kelly">Locked at {wl.myGuess}</p>
            {isHost && (
              <button
                type="button"
                onClick={() => void act('wl_reveal').catch(() => undefined)}
                className="btn-press h-8 bg-ink px-3 text-xs text-on-ink [--press:2px]"
              >
                Reveal now
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void lockIn()}
            className="btn-press h-12 w-full bg-sun text-base text-on-sun [--press:4px]"
          >
            Lock in {dialVal}
          </button>
        )}
      </GameStage>
    </div>
  );
}

function WLReveal({
  view,
  me,
  isHost,
  act,
}: {
  view: WLView;
  me: string;
  isHost: boolean;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
}) {
  const { playSound } = useSound();
  const wl = view.wavelength;
  const last = wl.lastRound;
  const canAdvance = isHost || wl.psychicUid === me;

  const pins: WavelengthPin[] = useMemo(() => {
    if (!last) return [];
    return Object.entries(last.guesses).map(([uid, val]) => ({
      uid,
      label: view.names[uid] ?? 'Player',
      value: val,
      points: last.pointsAwarded[uid] ?? 0,
      isMe: uid === me,
    }));
  }, [last, view.names, me]);

  if (!last) return null;

  const standings = [...view.players]
    .map((uid) => ({
      uid,
      name: view.names[uid] ?? 'Player',
      score: wl.scores[uid] ?? 0,
      roundPts: last.pointsAwarded[uid] ?? 0,
      dialed: typeof last.guesses[uid] === 'number' ? last.guesses[uid] : null,
    }))
    .sort((a, b) => b.score - a.score);

  return (
    <div className="mt-3 space-y-3 pb-8">
      <GameStage accent="kelly" className="space-y-4">
        <div className="text-center">
          <span className="stamp bg-kelly px-3 py-0.5 text-sm text-on-kelly">Target: {last.target}</span>
          <p className="mt-1.5 font-display text-xl font-black">“{last.clue}”</p>
        </div>

        <WavelengthDial
          leftLabel={last.card.left}
          rightLabel={last.card.right}
          value={last.target}
          target={last.target}
          showTarget
          pins={pins}
        />

        <ul className="space-y-1.5">
          {standings.map((p, idx) => (
            <li key={p.uid} className="game-panel flex items-center justify-between gap-2 bg-paper px-3 py-2 text-xs font-bold">
              <span className="flex min-w-0 items-center gap-2">
                <span className="numeral w-4 font-black text-ink-soft">#{idx + 1}</span>
                <span className="truncate">
                  {p.name}
                  {p.uid === last.psychicUid ? (
                    <span className="ml-1.5 rounded bg-sun px-1 py-0.5 text-[0.58rem] font-black text-on-sun">Psychic</span>
                  ) : p.dialed !== null ? (
                    <span className="ml-1.5 text-[0.65rem] font-semibold text-ink-soft">Dialed {p.dialed}</span>
                  ) : null}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={cn('numeral rounded px-1.5 py-0.5 text-[0.65rem] font-black', p.roundPts > 0 ? 'bg-kelly text-on-kelly' : 'bg-paper-sunk text-ink-soft')}>
                  +{p.roundPts}
                </span>
                <span className="numeral font-black">{p.score} pts</span>
              </span>
            </li>
          ))}
        </ul>

        {canAdvance ? (
          <button
            type="button"
            onClick={() => {
              playSound('pop_tap');
              void act('wl_next').catch(() => undefined);
            }}
            className="btn-press h-12 w-full bg-sun text-base text-on-sun [--press:4px]"
          >
            {wl.round >= wl.config.totalRounds ? 'Show podium' : 'Next round'} <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <p className="text-center text-xs font-bold text-ink-soft">
            Waiting for host or Psychic to deal the next card…
          </p>
        )}
      </GameStage>
    </div>
  );
}

function WLPodium({
  view,
  me,
  isHost,
  act,
  onLeave,
}: {
  view: WLView;
  me: string;
  isHost: boolean;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const fx = useFx();
  const { claim } = useRewards();
  const fired = useRef(false);
  const wl = view.wavelength;

  const standings = useMemo(
    () =>
      [...view.players]
        .map((uid) => ({ uid, name: view.names[uid] ?? 'Player', score: wl.scores[uid] ?? 0 }))
        .sort((a, b) => b.score - a.score),
    [view.players, view.names, wl.scores],
  );
  const top = standings[0];
  const topScore = top?.score ?? 0;
  const won = topScore > 0 && (wl.scores[me] ?? 0) >= topScore;

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    const pay = () => void claim({ source: 'play', id: view.id });
    void fx
      .fire({
        kind: 'game',
        outcome: won ? 'win' : 'draw',
        mode: 'pvp',
        title: top ? `${top.name} dialed in!` : 'Session complete!',
        detail: `${top?.score ?? 0} pts`,
      })
      .then(pay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="mx-auto mt-5 w-full max-w-lg space-y-5 pb-10">
      <div className="text-center">
        <span className="stamp text-2xl text-sun">Peak Wavelength</span>
      </div>

      <GamePanel className="space-y-2 p-4">
        <p className="kicker mb-1 text-xs">Final standings</p>
        {standings.map((p, idx) => (
          <div key={p.uid} className="game-panel flex items-center justify-between gap-2 bg-paper px-3 py-2 text-sm font-bold">
            <span className="flex min-w-0 items-center gap-2">
              <span className="numeral w-5 font-black text-ink-soft">#{idx + 1}</span>
              <ProfileFrame uid={p.uid} name={p.name} size={32} tone={idx === 0 ? 'ink' : 'cobalt'} />
              <span className="flex items-center gap-1 truncate">
                {idx === 0 && <Crown className="h-3.5 w-3.5 fill-sun text-ink" />}
                <PlayerName uid={p.uid} name={p.name} />
              </span>
            </span>
            <span className="numeral font-black">{p.score} pts</span>
          </div>
        ))}
      </GamePanel>

      <div className="space-y-2">
        {isHost ? (
          <button
            type="button"
            onClick={() => void act('wl_start').catch(() => undefined)}
            className="btn-press h-12 w-full bg-sun text-on-sun [--press:4px]"
          >
            <RotateCcw className="h-4 w-4" /> Play again
          </button>
        ) : (
          <p className="text-center text-xs font-bold text-ink-soft">Waiting for host to start another game…</p>
        )}
        <button type="button" onClick={onLeave} className="btn-press h-11 w-full bg-card [--press:3px]">
          <Home className="h-4 w-4" /> Leave room
        </button>
      </div>
    </section>
  );
}
