'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Crown,
  Eye,
  EyeOff,
  Flag,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Pin,
  RotateCcw,
  Send,
  ShieldAlert,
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
  SPY_CATEGORIES,
  SPY_CLUE_MAX,
  SPY_MAX_PLAYERS,
  SPY_MIN_PLAYERS_COOP,
  SPY_MIN_PLAYERS_TEAMS,
  type SpyClientState,
  type SpyFormat,
  type SpyTeam,
} from '@/lib/play/spymaster';
import { cn, NO_AUTOFILL } from '@/lib/utils';

import { GameOfflineHostBanner, GamePanel, GameStage } from './game-surface';
import { LobbyInviteBar } from './lobby-invite-bar';
import { SpymasterBoard } from './spymaster-board';
import type { PlayView } from './use-play';

type SpyView = PlayView & { spymaster: SpyClientState };

const COUNT_CHOICES: { value: number; label: string }[] = [
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
  { value: 6, label: '6' },
  { value: 0, label: '0' },
  { value: -1, label: '∞' },
];

export function SpymasterRoom({
  view,
  me,
  act,
  here,
  focused = {},
  connected = true,
  onLeave,
}: {
  view: SpyView;
  me: string;
  act: (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;
  here: Record<string, boolean>;
  focused?: Record<string, boolean>;
  connected?: boolean;
  onLeave: () => void;
}) {
  const sp = view.spymaster;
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
    sp.phase === 'lobby'
      ? 'Lobby'
      : sp.phase === 'over'
        ? 'Wrap-up'
        : sp.config.format === 'coop'
          ? `${sp.coopTurnsLeft} turns left`
          : `${sp.activeTeam === 'cobalt' ? 'Cobalt' : 'Pink'} turn`;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col px-3 pb-safe sm:px-4">
      <GameBanner
        className="px-0"
        title="Press Desk"
        onBack={onLeave}
        mode={{ icon: Users, label: `Party · ${view.players.length}/${sp.config.maxPlayers}`, detail: phaseLabel }}
      >
        <MatchStatusBar connected={connected} className="mb-1" />
      </GameBanner>

      {!isHost && isSeated && hostOfflineSecs >= 15 && (
        <GameOfflineHostBanner
          hostName={view.names[view.createdBy] ?? ''}
          onClaim={() => void act('spy_claim_host').catch(() => undefined)}
        />
      )}

      {!isSeated ? (
        <JoinSpyCard view={view} act={act} />
      ) : sp.phase === 'lobby' ? (
        <SpyLobby view={view} me={me} isHost={isHost} here={here} focused={focused} act={act} onLeave={onLeave} />
      ) : (
        <SpyTable view={view} me={me} isHost={isHost} here={here} act={act} onLeave={onLeave} />
      )}
    </div>
  );
}

function JoinSpyCard({ view, act }: { view: SpyView; act: (a: string, e?: Record<string, unknown>) => Promise<PlayView> }) {
  const { playSound } = useSound();
  const sp = view.spymaster;
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const canJoin = sp.phase === 'lobby' || sp.phase === 'over';

  const join = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join', sp.hasPasscode ? { passcode } : {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t join room');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-8 w-full max-w-md">
      <div className="sheet board-paper p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-kelly text-on-kelly shadow-print-sm">
          <KeyRound className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Press Desk · 5×5 Leads</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          {view.names[view.createdBy] ?? 'Host'}’s Newsroom
        </h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          {sp.config.format === 'coop' ? 'Co-op' : 'Cobalt vs Pink'} · {sp.config.category} · {view.players.length}/{sp.config.maxPlayers} seated
        </p>

        {!canJoin ? (
          <p className="game-panel mt-4 bg-sun/20 p-3 text-sm font-bold">
            Board is live right now — check back when this round finishes!
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {sp.hasPasscode && (
              <Input
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Room passcode"
                {...NO_AUTOFILL}
                className="h-11 bg-card text-center font-bold"
              />
            )}
            {err && <p className="text-sm font-bold text-tomato">{err}</p>}
            <button type="button" disabled={busy} onClick={() => void join()} className="btn-press h-12 w-full bg-kelly text-on-kelly [--press:4px]">
              {busy ? 'Joining…' : 'Take a seat'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function SpyLobby({
  view,
  me,
  isHost,
  here,
  focused,
  act,
  onLeave,
}: {
  view: SpyView;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const { playSound } = useSound();
  const sp = view.spymaster;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const isCoop = sp.config.format === 'coop';

  const canStart = isCoop
    ? view.players.length >= SPY_MIN_PLAYERS_COOP
    : view.players.length >= SPY_MIN_PLAYERS_TEAMS && sp.teams.cobalt.length >= 2 && sp.teams.pink.length >= 2;

  const startLabel = canStart
    ? 'Deal Press Desk board'
    : isCoop
      ? `Need ${SPY_MIN_PLAYERS_COOP}+ players`
      : 'Need 2+ on each desk';

  const updateCfg = (patch: Record<string, unknown>) => {
    playSound('click_pallo');
    void act('spy_config', { config: patch }).catch((e) => setErr(e instanceof Error ? e.message : null));
  };

  const start = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('spy_start');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t deal board');
    } finally {
      setBusy(false);
    }
  };

  const renderRoster = (team: SpyTeam, label: string, members: string[], toneCls: string) => {
    const chiefUid = sp.chiefs[team];
    const onThisTeam = sp.myTeam === team;
    return (
      <GamePanel className="flex flex-col gap-2.5 bg-paper p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className={cn('game-pill', toneCls)}>
            {label} ({members.length})
          </span>
          {!isCoop && !onThisTeam && (
            <button
              type="button"
              onClick={() => {
                playSound('click_pallo');
                void act('spy_team', { team }).catch(() => undefined);
              }}
              className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2 py-0.5 text-[0.68rem] font-extrabold hover:bg-ink hover:text-paper"
            >
              <ArrowLeftRight className="h-3 w-3" /> Join
            </button>
          )}
        </div>

        <ul className="space-y-1.5">
          {members.length === 0 ? (
            <li className="rounded-lg border border-dashed border-ink/25 p-2.5 text-center text-xs font-semibold text-ink-soft">
              No reporters seated yet
            </li>
          ) : (
            members.map((uid) => {
              const isChief = chiefUid === uid;
              const pHere = uid === me || Boolean(here[uid]);
              const pFocused = uid === me || Boolean(focused[uid]);
              return (
                <li key={uid} className="flex items-center gap-2 rounded-lg border-[1.5px] border-ink/20 bg-card p-2">
                  <ProfileFrame uid={uid} name={view.names[uid] ?? 'Player'} size={32} tone={team === 'cobalt' ? 'cobalt' : 'pink'} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 truncate font-display text-xs font-bold">
                      <PlayerName uid={uid} name={view.names[uid] ?? 'Player'} />
                      {uid === view.createdBy && <Crown className="h-3 w-3 shrink-0 fill-sun text-ink" />}
                    </p>
                    <p className="text-[0.65rem] font-semibold text-ink-soft">
                      {isChief ? 'Desk Chief' : 'Reporter'} · {!pHere ? 'Offline' : !pFocused ? 'Tabbed out' : 'Ready'}
                    </p>
                  </div>
                  {isHost && uid !== me && (
                    <button
                      type="button"
                      onClick={() => void act('spy_kick', { target: uid }).catch(() => undefined)}
                      className="grid h-7 w-7 place-items-center rounded border border-ink/20 text-ink-soft hover:border-tomato hover:text-tomato"
                      aria-label="Remove player"
                    >
                      <UserX className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })
          )}
        </ul>

        {onThisTeam && (
          <button
            type="button"
            onClick={() => {
              playSound('click_pallo');
              void act('spy_role', { role: sp.isChief ? 'reporter' : 'chief' }).catch(() => undefined);
            }}
            className={cn(
              'btn-press h-8 w-full text-xs [--press:2px]',
              sp.isChief ? 'bg-card text-ink' : 'bg-ink text-on-ink',
            )}
          >
            {sp.isChief ? 'Step down to Reporter' : 'Become Desk Chief'}
          </button>
        )}
      </GamePanel>
    );
  };

  return (
    <section className="mx-auto mt-4 w-full max-w-xl space-y-4 pb-8">
      <LobbyInviteBar code={view.id} url={url} isPrivate={sp.hasPasscode} />

      <div className={cn('grid gap-3', isCoop ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2')}>
        {renderRoster('cobalt', isCoop ? 'Press Desk Team' : 'Cobalt Desk', sp.teams.cobalt, 'bg-cobalt text-on-cobalt')}
        {!isCoop && renderRoster('pink', 'Pink Desk', sp.teams.pink, 'bg-pink text-on-pink')}
      </div>

      {isHost && (
        <GamePanel className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="kicker text-xs">Rules &amp; word deck</p>
            {sp.hasPasscode && (
              <span className="game-pill">
                <Lock className="h-3 w-3" /> Private
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(['teams', 'coop'] as SpyFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => updateCfg({ format: fmt })}
                className={cn(
                  'h-9 rounded-lg border-[1.5px] border-ink text-xs font-black',
                  sp.config.format === fmt ? 'bg-kelly text-on-kelly' : 'bg-paper',
                )}
              >
                {fmt === 'teams' ? 'Teams (4–10)' : 'Co-op (2–10)'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SPY_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => updateCfg({ category: cat })}
                className={cn(
                  'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-extrabold',
                  sp.config.category === cat ? 'bg-ink text-on-ink' : 'bg-paper',
                )}
              >
                {cat}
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
          className="btn-press h-13 w-full bg-kelly text-base text-on-kelly [--press:4px] disabled:opacity-50"
        >
          {busy ? 'Dealing leads…' : startLabel}
        </button>
      ) : (
        <p className="game-panel p-3 text-center text-sm font-bold text-ink-soft">
          Waiting for {view.names[view.createdBy] ?? 'host'} to deal the board…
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

function SpyTable({
  view,
  me,
  isHost,
  here,
  act,
  onLeave,
}: {
  view: SpyView;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const { playSound, triggerHaptic } = useSound();
  const fx = useFx();
  const { claim } = useRewards();
  const sp = view.spymaster;
  const isCoop = sp.config.format === 'coop';
  const isMyTurn = sp.myTeam === sp.activeTeam && sp.phase !== 'over';
  const canGiveClue = isMyTurn && sp.isChief && sp.phase === 'clue';
  const canGuess = isMyTurn && !sp.isChief && sp.phase === 'guess';
  const canPass = canGuess && (sp.guessesMade >= 1 || sp.currentClue?.count === 0);

  const [showKeycard, setShowKeycard] = useState(sp.isChief);
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState(2);
  const [clueErr, setClueErr] = useState<string | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const fxGameRef = useRef<number>(0);

  // Keep keycard default synced when role changes across games; reset selection on turn/phase change.
  useEffect(() => {
    setShowKeycard(sp.isChief);
  }, [sp.isChief, sp.gameNum]);

  useEffect(() => {
    setSelectedIdx(null);
    setClueErr(null);
  }, [sp.phase, sp.activeTeam, sp.gameNum]);

  // Reward & FX celebration once per finished board.
  useEffect(() => {
    if (sp.phase !== 'over' || fxGameRef.current === sp.gameNum) return;
    fxGameRef.current = sp.gameNum;
    const won = isCoop ? sp.winner === 'coop' : sp.winner !== null && sp.winner === sp.myTeam;
    const title =
      sp.winner === 'coop'
        ? 'Front page cleared!'
        : sp.winner === 'cobalt'
          ? 'Cobalt Desk wins!'
          : sp.winner === 'pink'
            ? 'Pink Desk wins!'
            : sp.endReason === 'retraction'
              ? 'Retraction triggered!'
              : 'Out of turns!';
    const detail =
      sp.endReason === 'retraction'
        ? 'Someone tapped the Retraction lead'
        : sp.endReason === 'out_of_turns'
          ? `${sp.remaining.cobalt} leads remained`
          : 'All desk leads uncovered';
    const pay = () => void claim({ source: 'play', id: view.id });
    void fx
      .fire({
        kind: 'game',
        outcome: won ? 'win' : 'loss',
        mode: 'pvp',
        title,
        detail,
      })
      .then(pay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp.phase, sp.gameNum]);

  const activeTeamMembers = sp.teams[sp.activeTeam] ?? [];
  const activeChiefUid = sp.chiefs[sp.activeTeam];
  const chiefOffline = Boolean(sp.phase === 'clue' && activeChiefUid && !here[activeChiefUid]);
  const teamOffline = Boolean(sp.phase === 'guess' && activeTeamMembers.every((u) => !here[u]));

  const submitClue = async () => {
    if (!clueWord.trim() || busy) return;
    setBusy(true);
    setClueErr(null);
    playSound('ready');
    try {
      await act('spy_clue', { word: clueWord.trim(), count: clueCount });
      setClueWord('');
    } catch (e) {
      playSound('cancel');
      setClueErr(e instanceof Error ? e.message : 'Clue rejected');
    } finally {
      setBusy(false);
    }
  };

  const confirmReveal = async () => {
    if (selectedIdx === null || busy || !canGuess) return;
    setBusy(true);
    try {
      await act('spy_guess', { index: selectedIdx });
      playSound('pop_tap');
      triggerHaptic('light');
      setSelectedIdx(null);
    } catch (e) {
      playSound('cancel');
      setClueErr(e instanceof Error ? e.message : null);
    } finally {
      setBusy(false);
    }
  };

  const togglePing = async () => {
    if (selectedIdx === null || !canGuess) return;
    playSound('click_pallo');
    await act('spy_mark', { index: selectedIdx }).catch(() => undefined);
  };

  const selectedCard = selectedIdx !== null ? sp.cards[selectedIdx] : null;
  const clueCountText = sp.currentClue ? (sp.currentClue.count === -1 ? '∞' : String(sp.currentClue.count)) : '';

  const headlineAccent = sp.phase === 'over' ? 'kelly' : sp.activeTeam === 'cobalt' ? 'cobalt' : 'pink';
  const myTeamWin = isCoop ? sp.winner === 'coop' : sp.winner !== null && sp.winner === sp.myTeam;

  const recentLog = useMemo(() => [...(sp.log ?? [])].slice(-6).reverse(), [sp.log]);

  return (
    <div className="mt-2.5 space-y-3 pb-8">
      <GameStage accent={headlineAccent} className="space-y-3">
        {/* Top Desk Scoreboard */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={cn('game-pill bg-cobalt text-on-cobalt', sp.activeTeam === 'cobalt' && sp.phase !== 'over' && 'ring-2 ring-ink')}>
              Cobalt: {sp.remaining.cobalt}
            </span>
            {isCoop ? (
              <span className="game-pill bg-sun text-on-sun">{sp.coopTurnsLeft} turns left</span>
            ) : (
              <span className={cn('game-pill bg-pink text-on-pink', sp.activeTeam === 'pink' && sp.phase !== 'over' && 'ring-2 ring-ink')}>
                Pink: {sp.remaining.pink}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {sp.isChief && sp.phase !== 'over' && (
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setShowKeycard((v) => !v);
                }}
                className="game-pill bg-card text-ink hover:bg-paper-sunk"
              >
                {showKeycard ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                {showKeycard ? 'Keycard ON' : 'Field preview'}
              </button>
            )}
            {sp.myTeam && sp.phase !== 'over' && (
              <span className="game-pill bg-paper text-ink-soft">
                {sp.isChief ? 'Chief' : 'Reporter'}
              </span>
            )}
          </div>
        </div>

        {/* Turn / Clue / Over Banner */}
        {sp.phase === 'over' ? (
          <div className="game-panel flex flex-col items-center gap-2 bg-paper p-3.5 text-center sm:flex-row sm:justify-between sm:text-left">
            <div>
              <span className={cn('stamp px-2.5 py-0.5 text-sm', myTeamWin ? 'bg-kelly text-on-kelly' : 'bg-tomato text-on-tomato')}>
                {sp.winner === 'coop'
                  ? 'Desk cleared!'
                  : sp.winner === 'cobalt'
                    ? 'Cobalt wins!'
                    : sp.winner === 'pink'
                      ? 'Pink wins!'
                      : sp.endReason === 'retraction'
                        ? 'Retraction hit!'
                        : 'Out of turns'}
              </span>
              <p className="mt-1 text-xs font-bold text-ink-soft">
                Full keycard revealed below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isHost && (
                <button
                  type="button"
                  onClick={() => void act('spy_start').catch(() => undefined)}
                  className="btn-press h-9 bg-kelly px-3.5 text-xs text-on-kelly [--press:3px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Deal next board
                </button>
              )}
              <button type="button" onClick={onLeave} className="btn-press h-9 bg-card px-3 text-xs [--press:2px]">
                <Home className="h-3.5 w-3.5" /> Leave
              </button>
            </div>
          </div>
        ) : sp.phase === 'clue' ? (
          canGiveClue ? (
            <form
              className="game-panel space-y-2.5 bg-paper p-3"
              onSubmit={(e) => {
                e.preventDefault();
                void submitClue();
              }}
            >
              <div className="flex items-center gap-2">
                <Input
                  value={clueWord}
                  onChange={(e) => {
                    setClueWord(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, SPY_CLUE_MAX));
                    setClueErr(null);
                  }}
                  placeholder="One-word clue (e.g. OCEAN)"
                  {...NO_AUTOFILL}
                  className="h-10 flex-1 bg-card font-display text-sm font-black uppercase tracking-wider"
                />
                <button
                  type="submit"
                  disabled={busy || !clueWord.trim()}
                  className={cn(
                    'btn-press h-10 shrink-0 px-4 text-xs [--press:3px]',
                    sp.activeTeam === 'cobalt' ? 'bg-cobalt text-on-cobalt' : 'bg-pink text-on-pink',
                  )}
                >
                  <Send className="h-3.5 w-3.5" /> Send {clueCount === -1 ? '∞' : clueCount}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[0.65rem] font-extrabold text-ink-soft">Count:</span>
                {COUNT_CHOICES.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setClueCount(c.value);
                    }}
                    className={cn(
                      'h-7 min-w-7 rounded-md border-[1.5px] border-ink px-1.5 text-xs font-black',
                      clueCount === c.value ? 'bg-ink text-on-ink' : 'bg-card',
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              {clueErr && <p className="text-xs font-bold text-tomato">{clueErr}</p>}
            </form>
          ) : (
            <div className="game-panel flex flex-wrap items-center justify-between gap-2 bg-paper px-3.5 py-2.5 text-xs font-bold">
              <span>
                Waiting for {sp.activeTeam === 'cobalt' ? 'Cobalt' : 'Pink'} Chief (
                {view.names[activeChiefUid ?? ''] ?? 'Chief'}) to send a clue…
              </span>
              {isHost && (chiefOffline || true) && (
                <button
                  type="button"
                  onClick={() => void act('spy_skip').catch(() => undefined)}
                  className={cn(
                    'btn-press h-7 px-2.5 text-[0.68rem] [--press:2px]',
                    chiefOffline ? 'bg-sun text-on-sun' : 'bg-card text-ink-soft',
                  )}
                >
                  Skip stalled turn
                </button>
              )}
            </div>
          )
        ) : (
          <div className="game-panel flex flex-wrap items-center justify-between gap-2 bg-sun/20 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[0.65rem] font-black uppercase text-ink-soft">
                {sp.activeTeam === 'cobalt' ? 'Cobalt' : 'Pink'} clue
              </span>
              <span className="font-display text-lg font-black uppercase tracking-wide text-ink">
                {sp.currentClue?.word} · {clueCountText}
              </span>
              <span className="game-pill bg-card text-ink">
                {sp.currentClue && sp.currentClue.count <= 0
                  ? 'Unlimited tries'
                  : `${sp.guessesRemaining} ${sp.guessesRemaining === 1 ? 'try' : 'tries'} left`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {canPass && (
                <button
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    void act('spy_pass').catch(() => undefined);
                  }}
                  className="btn-press h-8 bg-card px-3 text-xs [--press:2px]"
                >
                  <Flag className="h-3.5 w-3.5" /> End turn
                </button>
              )}
              {isHost && !canGuess && teamOffline && (
                <button
                  type="button"
                  onClick={() => void act('spy_skip').catch(() => undefined)}
                  className="btn-press h-8 bg-sun px-2.5 text-xs text-on-sun [--press:2px]"
                >
                  Skip stalled turn
                </button>
              )}
            </div>
          </div>
        )}

        {/* 5x5 Board */}
        <SpymasterBoard
          cards={sp.cards}
          isChiefView={sp.phase === 'over' || (sp.isChief && showKeycard)}
          canSelect={canGuess}
          selectedIndex={selectedIdx}
          marks={sp.marks}
          names={view.names}
          onSelect={(idx) => {
            playSound('click_pallo');
            setSelectedIdx((cur) => (cur === idx ? null : idx));
          }}
        />

        {/* Mobile-safe 2-step Reveal Confirmation bar */}
        {canGuess && (
          <div className="game-panel flex flex-wrap items-center justify-between gap-2 bg-paper px-3 py-2.5">
            {selectedCard && !selectedCard.revealed ? (
              <>
                <span className="text-xs font-extrabold text-ink">
                  Inspecting <span className="font-display font-black uppercase">{selectedCard.word}</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void togglePing()}
                    className="btn-press h-8 bg-sun px-2.5 text-xs text-on-sun [--press:2px]"
                  >
                    <Pin className="h-3.5 w-3.5" /> Ping
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void confirmReveal()}
                    className={cn(
                      'btn-press h-8 px-3 text-xs [--press:2px]',
                      sp.activeTeam === 'cobalt' ? 'bg-cobalt text-on-cobalt' : 'bg-pink text-on-pink',
                    )}
                  >
                    Reveal {selectedCard.word}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs font-bold text-ink-soft">
                Tap any lead on the board to ping it for your team or confirm reveal.
              </p>
            )}
          </div>
        )}

        {clueErr && sp.phase !== 'clue' && (
          <p className="text-center text-xs font-bold text-tomato">{clueErr}</p>
        )}

        {/* Keycard warning footer for Chiefs */}
        {sp.isChief && sp.phase !== 'over' && (
          <p className="flex items-center justify-center gap-1.5 text-[0.68rem] font-bold text-ink-soft">
            <ShieldAlert className="h-3.5 w-3.5 text-tomato" />
            Symbol key: C = Cobalt · P = Pink · · = Neutral · ✕ = Retraction (instant loss)
          </p>
        )}
      </GameStage>

      {/* Compact Desk Log */}
      {recentLog.length > 0 && (
        <GamePanel className="bg-paper p-3">
          <p className="kicker mb-1.5 text-[0.62rem]">Desk log</p>
          <ul className="space-y-1 text-xs">
            {recentLog.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 truncate">
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full border border-ink',
                      entry.role === 'retraction'
                        ? 'bg-tomato'
                        : entry.role === 'cobalt' || (!entry.role && entry.team === 'cobalt')
                          ? 'bg-cobalt'
                          : entry.role === 'pink' || (!entry.role && entry.team === 'pink')
                            ? 'bg-pink'
                            : 'bg-paper-sunk',
                    )}
                    aria-hidden
                  />
                  <span className={cn('truncate', entry.kind === 'clue' && 'font-black')}>
                    {entry.kind === 'clue' ? `CLUE: ${entry.text}` : entry.text}
                  </span>
                </span>
                {entry.role && (
                  <span className="shrink-0 text-[0.62rem] font-black uppercase text-ink-soft">
                    {entry.role}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </GamePanel>
      )}
    </div>
  );
}
