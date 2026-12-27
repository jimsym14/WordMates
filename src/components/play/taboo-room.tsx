'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Ban,
  Check,
  Crown,
  Eye,
  Globe,
  Lock,
  LogOut,
  RotateCcw,
  Send,
  Settings2,
  SkipForward,
  Trophy,
  UserMinus,
  Users,
  X,
} from 'lucide-react';

import { InlineDock } from '@/components/dock/corner-dock';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { ProfileFrame } from '@/components/profile-frame';
import { PlayerName } from '@/components/profile/player-name';
import { LobbyInviteBar } from '@/components/play/lobby-invite-bar';
import { LeaveMatchDialog } from '@/components/play/leave-match-dialog';
import type { PlayView } from '@/components/play/use-play';
import { useSound } from '@/components/sound-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useScrollLock } from '@/hooks/use-scroll-lock';
import { useVisualViewport } from '@/hooks/use-visual-viewport';
import {
  TABOO_CATEGORIES,
  TABOO_CLUE_MAX,
  TABOO_GUESS_MAX,
  TABOO_MIN_COOP,
  type TabooCategory,
  type TabooClientState,
  type TabooConfig,
  type TabooTeamId,
} from '@/lib/play/taboo';
import { cn } from '@/lib/utils';

type Act = (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;

function fmtClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function TabooRoom({
  view,
  me,
  act,
  here,
  focused = {},
  connected = true,
  onLeave,
}: {
  view: PlayView;
  me: string;
  act: Act;
  here: Record<string, boolean>;
  focused?: Record<string, boolean>;
  connected?: boolean;
  onLeave: () => void;
}) {
  useScrollLock(true);
  const { keyboardOpen } = useVisualViewport();
  const { playSound, playCue, triggerHaptic } = useSound();
  const fx = useFx();
  const { claim } = useRewards();

  const tb = view.taboo as TabooClientState;
  const amIn = view.players.includes(me);
  const isHost = view.createdBy === me;
  const nameOf = useCallback(
    (uid: string | null | undefined) => (!uid ? 'Player' : uid === me ? 'You' : (view.names[uid] ?? 'Player')),
    [me, view.names]
  );

  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [joinBanner, setJoinBanner] = useState<string | null>(null);
  const [hostOfflineTakeover, setHostOfflineTakeover] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const prevPlayersRef = useRef<string[]>(view.players);
  const claimedGameRef = useRef(0);
  const fxGameRef = useRef(0);
  const endedTurnRef = useRef<number | null>(null);
  const lastWarnRef = useRef(0);

  const run = useCallback(
    async (action: string, extra: Record<string, unknown> = {}) => {
      setErr(null);
      setBusy(true);
      try {
        await act(action, extra);
        return true;
      } catch (e) {
        playSound('cancel');
        setErr(e instanceof Error ? e.message : 'That didn’t go through');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [act, playSound]
  );

  // Lobby join cue.
  useEffect(() => {
    const added = view.players.find((p) => !prevPlayersRef.current.includes(p));
    prevPlayersRef.current = view.players;
    if (added && added !== me) {
      playSound('pop_tap');
      setJoinBanner(`${view.names[added] ?? 'A player'} sat down!`);
      const t = window.setTimeout(() => setJoinBanner(null), 2600);
      return () => window.clearTimeout(t);
    }
  }, [view.players, view.names, me, playSound]);

  // Host offline takeover after 15s.
  useEffect(() => {
    if (!amIn || isHost || here[view.createdBy]) {
      setHostOfflineTakeover(false);
      return;
    }
    const t = window.setTimeout(() => setHostOfflineTakeover(true), 15_000);
    return () => window.clearTimeout(t);
  }, [amIn, isHost, here, view.createdBy]);

  // Live countdown timer synced to server turnEndsAt.
  useEffect(() => {
    if (tb.phase !== 'live' || !tb.turnEndsAt) return;
    lastWarnRef.current = 0;
    const id = window.setInterval(() => {
      const cur = Date.now();
      setNow(cur);
      const rem = tb.turnEndsAt ? tb.turnEndsAt - cur : 0;
      const s = Math.ceil(rem / 1000);
      if (s <= 10 && s > 0 && s !== lastWarnRef.current) {
        lastWarnRef.current = s;
        playCue({ kind: 'clockWarn' });
      }
      if (rem <= 0 && tb.turnEndsAt && endedTurnRef.current !== tb.turnEndsAt) {
        endedTurnRef.current = tb.turnEndsAt;
        void act('taboo_end_turn').catch(() => undefined);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [tb.phase, tb.turnEndsAt, act, playCue]);

  // Audio feedback for latest stream event.
  const lastStreamIdRef = useRef<string | null>(null);
  useEffect(() => {
    const latest = tb.stream[tb.stream.length - 1];
    if (!latest || latest.id === lastStreamIdRef.current) return;
    if (lastStreamIdRef.current !== null) {
      if (latest.kind === 'hit') {
        playSound('success_green');
        triggerHaptic('success');
      } else if (latest.kind === 'buzz') {
        playSound('cancel');
        triggerHaptic('warning');
      }
    }
    lastStreamIdRef.current = latest.id;
  }, [tb.stream, playSound, triggerHaptic]);

  // Match over FX + rewards claim (once per gameNum).
  useEffect(() => {
    if (tb.phase !== 'match_over' || !amIn) return;
    const gn = Math.max(1, tb.gameNum);
    if (claimedGameRef.current !== gn) {
      claimedGameRef.current = gn;
      void claim({ source: 'play', id: view.id });
    }
    if (fxGameRef.current !== gn) {
      fxGameRef.current = gn;
      const isCoop = tb.config.format === 'coop';
      const cScore = tb.scores.cobalt ?? 0;
      const pScore = tb.scores.pink ?? 0;
      const won = isCoop ? cScore > 0 : tb.myTeam === 'cobalt' ? cScore > pScore : pScore > cScore;
      const draw = !isCoop && cScore === pScore;
      void fx.fire({
        kind: 'game',
        outcome: draw ? 'draw' : won ? 'win' : 'loss',
        mode: 'pvp',
        title: isCoop ? `${cScore} points!` : draw ? 'Dead heat!' : won ? 'Your team wins!' : 'Rivals win',
        detail: isCoop ? 'Co-op Blitz complete' : `Cobalt ${cScore} – Pink ${pScore}`,
      });
    }
  }, [tb.phase, tb.gameNum, tb.config.format, tb.scores, tb.myTeam, amIn, claim, view.id, fx]);

  const requestLeave = useCallback(() => {
    if (tb.phase !== 'lobby' && tb.phase !== 'match_over') {
      setLeaveOpen(true);
      return;
    }
    onLeave();
  }, [tb.phase, onLeave]);

  if (!amIn) {
    return (
      <JoinTabooGate
        view={view}
        tb={tb}
        busy={busy}
        err={err}
        onJoin={(passcode) => run('join', passcode ? { passcode } : {})}
        onLeave={onLeave}
      />
    );
  }

  const remainingMs = tb.phase === 'live' && tb.turnEndsAt ? Math.max(0, tb.turnEndsAt - now) : tb.config.turnSeconds * 1000;
  const urgent = tb.phase === 'live' && remainingMs <= 10_000;
  const isCoop = tb.config.format === 'coop';

  return (
    <div className="fixed inset-x-0 z-10 flex flex-col bg-paper" style={{ top: 'var(--app-top, 0px)', height: 'var(--app-h, 100dvh)' }}>
      <header className="relative shrink-0 border-b-2 border-ink bg-paper pt-[max(env(safe-area-inset-top),0.35rem)]">
        <div className="mx-auto flex h-12 w-full max-w-3xl items-center gap-2 px-2.5">
          <button
            type="button"
            onClick={requestLeave}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-md hover:bg-ink/[0.06]"
            aria-label="Leave table"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="grid h-7 w-7 shrink-0 -rotate-3 place-items-center rounded border-2 border-ink bg-sun text-on-sun shadow-print-sm">
            <Ban className="h-4 w-4" />
          </span>
          <span className="truncate font-display text-[1.25rem] font-black leading-none">Redacted</span>
          <div className="ml-auto flex items-center gap-1.5">
            {tb.phase !== 'lobby' && (
              <div className="flex items-center gap-1 rounded-full border-2 border-ink bg-card px-2 py-0.5 text-xs font-black">
                <span className="numeral text-cobalt">{tb.scores.cobalt}</span>
                {!isCoop && (
                  <>
                    <span className="text-ink-soft">–</span>
                    <span className="numeral text-pink">{tb.scores.pink}</span>
                  </>
                )}
              </div>
            )}
            <InlineDock className="shrink-0" />
          </div>
        </div>
        <MatchStatusBar connected={connected} className="mb-1" />
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-5">
          {joinBanner && (
            <div className="mb-3 animate-press-in rounded-full border-2 border-ink bg-kelly px-3 py-1 text-center text-xs font-extrabold text-on-kelly shadow-print-sm">
              {joinBanner}
            </div>
          )}
          {hostOfflineTakeover && !isHost && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-sun/25 px-3 py-2 text-xs font-bold shadow-print-sm">
              <span>Host seems offline — keep the table going?</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run('taboo_claim_host')}
                className="btn-press h-7 bg-sun px-2.5 text-xs text-on-sun [--press:2px]"
              >
                Take over host
              </button>
            </div>
          )}
          {err && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-lg border-2 border-tomato bg-tomato/15 px-3 py-2 text-sm font-bold text-tomato animate-press-in">
              <span>{err}</span>
              <button type="button" onClick={() => setErr(null)} aria-label="Dismiss error">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {tb.phase === 'lobby' && (
            <LobbyStage
              view={view}
              tb={tb}
              me={me}
              isHost={isHost}
              here={here}
              focused={focused}
              busy={busy}
              onUpdateConfig={(cfg) => run('taboo_config', { config: cfg })}
              onSwitchTeam={(team) => run('taboo_team', { team })}
              onStart={() => run('taboo_start')}
              onKick={(uid) => run('taboo_kick', { target: uid })}
              onLeave={requestLeave}
            />
          )}

          {tb.phase === 'handoff' && (
            <HandoffStage
              tb={tb}
              me={me}
              isHost={isHost}
              nameOf={nameOf}
              busy={busy}
              onBegin={() => {
                playSound('ready');
                return run('taboo_begin_turn');
              }}
            />
          )}

          {tb.phase === 'live' && (
            <LiveStage
              tb={tb}
              me={me}
              nameOf={nameOf}
              remainingMs={remainingMs}
              urgent={urgent}
              busy={busy}
              onSkip={() => run('taboo_skip')}
              onBuzz={() => run('taboo_buzz')}
            />
          )}

          {tb.phase === 'turn_summary' && (
            <TurnSummaryStage
              tb={tb}
              isHost={isHost}
              isGiver={tb.activeGiverUid === me}
              nameOf={nameOf}
              busy={busy}
              onNext={() => {
                playSound('ready');
                return run('taboo_next_turn');
              }}
            />
          )}

          {tb.phase === 'match_over' && (
            <MatchOverStage
              tb={tb}
              isHost={isHost}
              busy={busy}
              onReplay={() => run('taboo_start')}
              onBackToLobby={() => run('taboo_config', { config: {} })}
              onLeave={requestLeave}
            />
          )}
        </div>
      </main>

      {/* Bottom Input Dock for Clue-Giver & Guessers during live turn */}
      {tb.phase === 'live' && (tb.myRole === 'giver' || tb.myRole === 'guesser') && (
        <LiveInputDock
          role={tb.myRole}
          keyboardOpen={keyboardOpen}
          busy={busy}
          onSubmit={(text) => run(tb.myRole === 'giver' ? 'taboo_clue' : 'taboo_guess', { text })}
        />
      )}

      <LeaveMatchDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        mode="leave-party"
        busy={busy}
        onForfeit={() => {
          setLeaveOpen(false);
          onLeave();
        }}
      />
    </div>
  );
}

function JoinTabooGate({
  view,
  tb,
  busy,
  err,
  onJoin,
  onLeave,
}: {
  view: PlayView;
  tb: TabooClientState;
  busy: boolean;
  err: string | null;
  onJoin: (passcode?: string) => Promise<boolean>;
  onLeave: () => void;
}) {
  const [passcode, setPasscode] = useState('');
  const host = view.names[view.createdBy] ?? 'Host';
  const canJoin = tb.phase !== 'live' && view.players.length < tb.config.maxPlayers;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="sheet p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-sun text-on-sun shadow-print-sm">
          <Ban className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Redacted table</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> started a match
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {tb.config.format === 'coop' ? 'Co-op Blitz' : 'Team Battle'} · {tb.config.category} · {view.players.length}/{tb.config.maxPlayers} seated
        </p>

        {!canJoin ? (
          <p className="mt-5 rounded-lg border-2 border-dashed border-ink/30 bg-paper-sunk p-3 text-sm font-semibold text-ink-soft">
            {view.players.length >= tb.config.maxPlayers
              ? 'Every seat is taken.'
              : 'A turn is live right now — try again in a few seconds.'}
          </p>
        ) : (
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void onJoin(tb.hasPasscode ? passcode : undefined);
            }}
          >
            {tb.hasPasscode && (
              <input
                value={passcode}
                onChange={(e) => setPasscode(e.target.value.slice(0, 24))}
                placeholder="Table passcode"
                className="h-12 w-full rounded-md border-2 border-ink bg-card px-3 text-center font-display text-lg font-bold tracking-wider"
                autoComplete="off"
              />
            )}
            {err && <p className="text-sm font-bold text-tomato">{err}</p>}
            <button
              type="submit"
              disabled={busy || (tb.hasPasscode && !passcode.trim())}
              className="btn-press h-12 w-full bg-sun text-base text-on-sun [--press:4px]"
            >
              {busy ? 'Joining…' : 'Join the table'}
            </button>
          </form>
        )}

        <button type="button" onClick={onLeave} className="mt-4 text-sm font-bold text-ink-soft underline underline-offset-4">
          Back to lobbies
        </button>
      </div>
    </div>
  );
}

function LobbyStage({
  view,
  tb,
  me,
  isHost,
  here,
  focused,
  busy,
  onUpdateConfig,
  onSwitchTeam,
  onStart,
  onKick,
  onLeave,
}: {
  view: PlayView;
  tb: TabooClientState;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  busy: boolean;
  onUpdateConfig: (cfg: Partial<TabooConfig>) => Promise<boolean>;
  onSwitchTeam: (team: TabooTeamId) => Promise<boolean>;
  onStart: () => Promise<boolean>;
  onKick: (uid: string) => Promise<boolean>;
  onLeave: () => void;
}) {
  const [showRules, setShowRules] = useState(false);
  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const isCoop = tb.config.format === 'coop';
  const canStart = isCoop
    ? view.players.length >= TABOO_MIN_COOP
    : tb.teams.cobalt.length >= 2 && tb.teams.pink.length >= 2;
  const startLabel = isCoop
    ? view.players.length < TABOO_MIN_COOP
      ? `Need ${TABOO_MIN_COOP - view.players.length} more player`
      : 'Start Co-op Blitz'
    : tb.teams.cobalt.length < 2 || tb.teams.pink.length < 2
      ? 'Need 2+ on Cobalt and 2+ on Pink'
      : 'Start Team Battle';

  const renderRoster = (teamId: TabooTeamId, label: string, toneCls: string) => {
    const members = tb.teams[teamId].filter((uid) => view.players.includes(uid));
    return (
      <div className="rounded-xl border-2 border-ink bg-card p-3 shadow-print-sm">
        <div className="flex items-center justify-between border-b border-ink/20 pb-2">
          <span className={cn('rounded-md border-[1.5px] border-ink px-2 py-0.5 font-display text-xs font-black', toneCls)}>
            {label}
          </span>
          <span className="numeral text-xs font-bold text-ink-soft">{members.length}</span>
        </div>
        <ul className="mt-2.5 space-y-2">
          {members.length === 0 ? (
            <li className="py-2 text-center text-xs font-semibold text-ink-soft">No players yet</li>
          ) : (
            members.map((uid) => {
              const online = uid === me || Boolean(here[uid]);
              const isFoc = uid === me || Boolean(focused[uid]);
              return (
                <li key={uid} className="flex items-center gap-2">
                  <ProfileFrame uid={uid} name={view.names[uid] ?? 'Player'} size={30} online={online} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-extrabold leading-tight">
                      {uid === me ? 'You' : (view.names[uid] ?? 'Player')}
                    </p>
                    <p className="text-[0.65rem] font-semibold text-ink-soft">
                      {uid === view.createdBy ? (
                        <span className="inline-flex items-center gap-0.5">
                          <Crown className="h-3 w-3 text-[hsl(var(--sun-text))]" /> Host
                        </span>
                      ) : online ? (
                        isFoc ? 'Ready' : 'Tabbed out'
                      ) : (
                        'Offline'
                      )}
                    </p>
                  </div>
                  {isHost && uid !== me && (
                    <button
                      type="button"
                      onClick={() => void onKick(uid)}
                      className="grid h-6 w-6 place-items-center rounded text-ink-soft hover:bg-tomato/15 hover:text-tomato"
                      aria-label="Remove player"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })
          )}
        </ul>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      <LobbyInviteBar code={view.id} url={url} isPrivate={tb.hasPasscode} className="w-full" />

      <section className="sheet p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-2.5">
          <div>
            <p className="kicker">{isCoop ? 'Co-op Blitz' : 'Team Battle'}</p>
            <h2 className="font-display text-2xl font-extrabold leading-tight">
              <span className="numeral">{view.players.length}</span>/{tb.config.maxPlayers} seated
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {!isCoop && tb.myTeam && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onSwitchTeam(tb.myTeam === 'cobalt' ? 'pink' : 'cobalt')}
                className="inline-flex h-9 items-center gap-1 rounded-lg border-2 border-ink bg-card px-2.5 text-xs font-extrabold shadow-print-sm"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" /> Switch team
              </button>
            )}
            {isHost && (
              <button
                type="button"
                onClick={() => setShowRules((s) => !s)}
                className={cn(
                  'inline-flex h-9 items-center gap-1 rounded-lg border-2 border-ink px-2.5 text-xs font-extrabold shadow-print-sm',
                  showRules ? 'bg-ink text-paper' : 'bg-card text-ink'
                )}
              >
                <Settings2 className="h-3.5 w-3.5" /> Rules
              </button>
            )}
          </div>
        </div>

        <div className={cn('mt-3.5 grid gap-3', !isCoop && 'sm:grid-cols-2')}>
          {renderRoster('cobalt', isCoop ? 'All players' : 'Team Cobalt', 'bg-cobalt text-on-cobalt')}
          {!isCoop && renderRoster('pink', 'Team Pink', 'bg-pink text-on-pink')}
        </div>

        <div className="mt-3.5 flex flex-wrap gap-1.5 text-xs font-bold text-ink-soft">
          <span className="rounded-full border border-ink/30 bg-paper px-2.5 py-0.5 text-ink">
            {tb.config.category}
          </span>
          <span className="rounded-full border border-ink/30 bg-paper px-2.5 py-0.5 text-ink">
            {tb.config.turnSeconds}s turns
          </span>
          <span className="rounded-full border border-ink/30 bg-paper px-2.5 py-0.5 text-ink">
            {tb.config.roundsPerTeam} rounds
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-ink/30 bg-paper px-2.5 py-0.5 text-ink">
            {tb.hasPasscode ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
            {tb.hasPasscode ? 'Passcode' : 'Open'}
          </span>
        </div>

        {isHost && showRules && (
          <div className="mt-4 space-y-3 border-t-2 border-dashed border-ink/25 pt-3.5 animate-press-in">
            <div className="grid grid-cols-2 gap-2">
              {(['teams', 'coop'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => void onUpdateConfig({ format: f })}
                  className={cn(
                    'h-9 rounded-lg border-2 border-ink text-xs font-black',
                    tb.config.format === f ? 'bg-sun text-on-sun' : 'bg-paper'
                  )}
                >
                  {f === 'teams' ? 'Team Battle (4+)' : 'Co-op Blitz (2+)'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TABOO_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => void onUpdateConfig({ category: cat as TabooCategory })}
                  className={cn(
                    'rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-xs font-bold',
                    tb.config.category === cat ? 'bg-sun text-on-sun' : 'bg-card'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="space-y-2.5">
        {isHost ? (
          <button
            type="button"
            disabled={busy || !canStart}
            onClick={() => void onStart()}
            className="btn-press h-14 w-full bg-sun text-lg text-on-sun [--press:4px]"
          >
            {busy ? 'Starting…' : startLabel}
          </button>
        ) : (
          <div className="sheet-flat p-4 text-center text-sm font-bold text-ink-soft">
            Waiting for {view.names[view.createdBy] ?? 'the host'} to start…
          </div>
        )}
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft hover:border-tomato hover:text-tomato"
        >
          <LogOut className="h-4 w-4" /> Leave table
        </button>
      </div>
    </div>
  );
}

function HandoffStage({
  tb,
  me,
  isHost,
  nameOf,
  busy,
  onBegin,
}: {
  tb: TabooClientState;
  me: string;
  isHost: boolean;
  nameOf: (uid: string | null | undefined) => string;
  busy: boolean;
  onBegin: () => Promise<boolean>;
}) {
  const isGiver = tb.activeGiverUid === me;
  const teamLabel = tb.config.format === 'coop' ? 'Co-op Team' : tb.activeTeam === 'cobalt' ? 'Team Cobalt' : 'Team Pink';
  const teamTone = tb.activeTeam === 'cobalt' ? 'bg-cobalt text-on-cobalt' : 'bg-pink text-on-pink';

  return (
    <div className="mx-auto max-w-md py-6 text-center">
      <div className="sheet p-6">
        <span className={cn('inline-block rounded-full border-2 border-ink px-3 py-0.5 text-xs font-black uppercase', teamTone)}>
          {tb.overtime ? 'Sudden Death' : `Round ${tb.round} · Turn ${tb.turnNumber}/${tb.totalTurns}`}
        </span>
        <h2 className="mt-3 font-display text-3xl font-black leading-tight">
          {isGiver ? 'You’re giving clues!' : `${nameOf(tb.activeGiverUid)} is on the mic`}
        </h2>
        <p className="mt-2 text-sm font-semibold text-ink-soft">
          {isGiver
            ? `Help ${teamLabel} guess as many cards as possible in ${tb.config.turnSeconds}s.`
            : tb.myRole === 'guesser'
              ? 'Get ready to type guesses fast — watch the clue stream!'
              : 'You’re on Buzz duty! Watch the clues and smash Buzz if they slip.'}
        </p>

        {isGiver || isHost ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onBegin()}
            className="btn-press mt-6 h-14 w-full bg-sun text-lg text-on-sun [--press:4px]"
          >
            {busy ? 'Starting…' : `Start ${tb.config.turnSeconds}s turn`}
          </button>
        ) : (
          <p className="mt-6 rounded-lg border-2 border-dashed border-ink/30 bg-paper-sunk p-3 text-sm font-bold text-ink-soft">
            Waiting for {nameOf(tb.activeGiverUid)} to start the clock…
          </p>
        )}
      </div>
    </div>
  );
}

function LiveStage({
  tb,
  me,
  nameOf,
  remainingMs,
  urgent,
  busy,
  onSkip,
  onBuzz,
}: {
  tb: TabooClientState;
  me: string;
  nameOf: (uid: string | null | undefined) => string;
  remainingMs: number;
  urgent: boolean;
  busy: boolean;
  onSkip: () => Promise<boolean>;
  onBuzz: () => Promise<boolean>;
}) {
  const streamRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = streamRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [tb.stream.length]);

  const skipsLeft = tb.config.skipLimit > 0 ? Math.max(0, tb.config.skipLimit - tb.skipsUsedThisTurn) : null;
  const card = tb.currentCard;

  return (
    <div className="space-y-3 pb-4">
      {/* Clock bar */}
      <div className="flex items-center gap-3">
        <span className={cn('numeral w-14 text-2xl font-black tabular-nums', urgent && 'animate-bump text-tomato')}>
          {fmtClock(remainingMs)}
        </span>
        <div className="relative h-3 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
          <div
            className={cn('absolute inset-y-0 left-0 transition-[width] duration-150 ease-linear', urgent ? 'bg-tomato' : 'bg-sun')}
            style={{ width: `${Math.min(100, (remainingMs / (tb.config.turnSeconds * 1000)) * 100)}%` }}
          />
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2 py-0.5 text-[0.68rem] font-extrabold">
          {tb.myRole === 'giver' ? 'Clue-giver' : tb.myRole === 'watcher' ? <><Eye className="h-3 w-3" /> Watcher</> : 'Guesser'}
        </span>
      </div>

      {/* Role-Specific Dossier Card */}
      {tb.myRole === 'guesser' ? (
        <div className="sheet overflow-hidden rounded-2xl border-2 border-ink bg-card p-5 text-center shadow-print">
          <p className="text-[0.68rem] font-black uppercase tracking-wider text-ink-soft">
            {tb.currentCardMeta?.category ?? 'Mystery card'} · {tb.currentCardMeta?.difficulty ?? ''}
          </p>
          <div className="mx-auto mt-3 flex max-w-xs flex-col items-center gap-2">
            <div className="h-9 w-4/5 rounded-md bg-ink" />
            <div className="flex gap-2">
              <span className="h-3 w-12 rounded-sm bg-ink/25" />
              <span className="h-3 w-16 rounded-sm bg-ink/25" />
            </div>
          </div>
          <p className="mt-3 text-xs font-bold text-ink-soft">
            Read {nameOf(tb.activeGiverUid)}’s clues below and type your guess!
          </p>
        </div>
      ) : card ? (
        <div className="sheet overflow-hidden rounded-2xl border-2 border-ink shadow-print">
          <div className="flex items-center justify-between border-b-2 border-ink bg-sun px-4 py-3 text-on-sun">
            <div>
              <p className="text-[0.64rem] font-black uppercase tracking-wider opacity-80">{card.category}</p>
              <h2 className="font-display text-2xl font-black uppercase leading-tight sm:text-3xl">{card.word}</h2>
            </div>
            {tb.myRole === 'giver' && (
              <button
                type="button"
                disabled={busy || (skipsLeft !== null && skipsLeft <= 0)}
                onClick={() => void onSkip()}
                className="btn-press h-10 shrink-0 gap-1 bg-card px-3 text-xs text-ink [--press:2px] disabled:opacity-40"
              >
                <SkipForward className="h-4 w-4" />
                {skipsLeft !== null ? `Skip (${skipsLeft})` : 'Skip'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 bg-card p-3">
            <span className="w-full text-[0.64rem] font-black uppercase tracking-wider text-ink-soft">Redacted words</span>
            {card.forbidden.map((fw) => (
              <span
                key={fw}
                className="rounded-md border-[1.5px] border-ink bg-ink px-2.5 py-1 font-display text-sm font-black uppercase text-paper"
              >
                {fw}
              </span>
            ))}
          </div>
          {tb.myRole === 'watcher' && (
            <div className="border-t-2 border-ink bg-paper p-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onBuzz()}
                className="btn-press h-12 w-full bg-tomato text-base text-on-tomato [--press:3px]"
              >
                <Ban className="h-5 w-5" /> BUZZ! Forbidden clue (−1)
              </button>
            </div>
          )}
        </div>
      ) : null}

      {/* Live Clue & Guess Feed */}
      <div className="sheet-flat rounded-xl border-2 border-ink bg-card p-3">
        <p className="mb-2 text-[0.68rem] font-black uppercase tracking-wider text-ink-soft">Live feed</p>
        <div ref={streamRef} className="max-h-[14rem] space-y-1.5 overflow-y-auto pr-1">
          {tb.stream.length === 0 ? (
            <p className="py-4 text-center text-xs font-semibold text-ink-soft">Clues and guesses appear here live…</p>
          ) : (
            tb.stream.map((m) => (
              <div
                key={m.id}
                className={cn(
                  'rounded-lg px-2.5 py-1.5 text-sm font-bold',
                  m.kind === 'system' && 'text-center text-xs font-semibold italic text-ink-soft',
                  m.kind === 'clue' && 'border-[1.5px] border-ink bg-sun/25 text-ink',
                  m.kind === 'guess' && (m.uid === me ? 'border-[1.5px] border-ink bg-cobalt text-on-cobalt' : 'border border-ink/25 bg-paper text-ink'),
                  m.kind === 'hit' && 'border-[1.5px] border-ink bg-kelly text-on-kelly text-center',
                  m.kind === 'buzz' && 'border-[1.5px] border-ink bg-tomato text-on-tomato text-center',
                  m.kind === 'skip' && 'bg-paper-sunk text-center text-xs text-ink-soft'
                )}
              >
                {m.kind === 'clue' && <span className="mr-1.5 text-[0.65rem] font-black uppercase opacity-75">Clue</span>}
                {m.kind === 'guess' && <span className="mr-1.5 text-[0.65rem] font-black uppercase opacity-75">{nameOf(m.uid)}:</span>}
                <span>{m.text}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function LiveInputDock({
  role,
  keyboardOpen,
  busy,
  onSubmit,
}: {
  role: 'giver' | 'guesser';
  keyboardOpen: boolean;
  busy: boolean;
  onSubmit: (text: string) => Promise<boolean>;
}) {
  const [text, setText] = useState('');
  const maxLen = role === 'giver' ? TABOO_CLUE_MAX : TABOO_GUESS_MAX;

  const submit = async () => {
    const clean = text.trim();
    if (!clean || busy) return;
    const ok = await onSubmit(clean);
    if (ok) setText('');
  };

  return (
    <div className={cn('shrink-0 border-t-2 border-ink bg-paper', keyboardOpen ? 'pb-1.5' : 'pb-[max(env(safe-area-inset-bottom),0.65rem)]')}>
      <form
        className="mx-auto flex w-full max-w-3xl gap-2 px-3 pt-2.5 sm:px-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, maxLen))}
          placeholder={role === 'giver' ? 'Describe it without redacted words…' : 'Type your guess fast!'}
          className="h-12 min-w-0 flex-1 rounded-lg border-2 border-ink bg-card px-3.5 text-base font-bold placeholder:font-normal placeholder:text-ink-soft"
          autoComplete="off"
          autoFocus
        />
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className={cn(
            'btn-press h-12 shrink-0 px-4 text-sm [--press:3px]',
            role === 'giver' ? 'bg-sun text-on-sun' : 'bg-cobalt text-on-cobalt'
          )}
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{role === 'giver' ? 'Send clue' : 'Guess'}</span>
        </button>
      </form>
    </div>
  );
}

function TurnSummaryStage({
  tb,
  isHost,
  isGiver,
  nameOf,
  busy,
  onNext,
}: {
  tb: TabooClientState;
  isHost: boolean;
  isGiver: boolean;
  nameOf: (uid: string | null | undefined) => string;
  busy: boolean;
  onNext: () => Promise<boolean>;
}) {
  const hits = tb.turnLog.filter((c) => c.outcome === 'got').length;
  const buzzes = tb.turnLog.filter((c) => c.outcome === 'buzzed').length;
  const net = hits - buzzes;
  const canAdvance = isHost || isGiver;

  return (
    <div className="mx-auto max-w-md space-y-4 pb-8">
      <div className="sheet p-5 text-center">
        <p className="kicker">Turn complete · {nameOf(tb.activeGiverUid)}</p>
        <h2 className="mt-1 font-display text-4xl font-black">
          {net >= 0 ? `+${net}` : net} pts
        </h2>
        <p className="mt-1 text-xs font-bold text-ink-soft">
          {hits} got it · {buzzes} buzzed · {tb.turnLog.filter((c) => c.outcome === 'skipped').length} skipped
        </p>
      </div>

      {tb.turnLog.length > 0 && (
        <ul className="space-y-2">
          {tb.turnLog.map((c, idx) => (
            <li key={`${c.cardId}-${idx}`} className="sheet-flat flex items-center justify-between gap-2 rounded-xl border-2 border-ink bg-card px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate font-display text-base font-black uppercase">{c.word}</p>
                {c.outcome === 'buzzed' && c.offendingWord && (
                  <p className="text-[0.68rem] font-bold text-tomato">Caught “{c.offendingWord}”</p>
                )}
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.7rem] font-black uppercase',
                  c.outcome === 'got' && 'bg-kelly text-on-kelly',
                  c.outcome === 'buzzed' && 'bg-tomato text-on-tomato',
                  c.outcome === 'skipped' && 'bg-sun text-on-sun'
                )}
              >
                {c.outcome === 'got' ? '+1' : c.outcome === 'buzzed' ? '−1' : 'Skip'}
              </span>
            </li>
          ))}
        </ul>
      )}

      {canAdvance ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void onNext()}
          className="btn-press h-13 w-full bg-ink py-3 text-base text-paper [--press:4px]"
        >
          {tb.turnNumber >= tb.totalTurns ? 'See final results' : 'Next turn'}
        </button>
      ) : (
        <p className="sheet-flat p-3 text-center text-sm font-bold text-ink-soft">
          Waiting for the host or clue-giver to continue…
        </p>
      )}
    </div>
  );
}

function MatchOverStage({
  tb,
  isHost,
  busy,
  onReplay,
  onBackToLobby,
  onLeave,
}: {
  tb: TabooClientState;
  isHost: boolean;
  busy: boolean;
  onReplay: () => Promise<boolean>;
  onBackToLobby: () => Promise<boolean>;
  onLeave: () => void;
}) {
  const isCoop = tb.config.format === 'coop';
  const cScore = tb.scores.cobalt ?? 0;
  const pScore = tb.scores.pink ?? 0;
  const headline = isCoop
    ? `${cScore} points together!`
    : cScore === pScore
      ? 'Dead heat!'
      : cScore > pScore
        ? 'Team Cobalt wins!'
        : 'Team Pink wins!';

  return (
    <div className="mx-auto max-w-md space-y-4 py-4 text-center">
      <div className="sheet p-6">
        <span className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-2xl border-2 border-ink bg-sun text-on-sun shadow-print-sm">
          <Trophy className="h-7 w-7" />
        </span>
        <p className="kicker mt-3">{tb.overtime ? 'Sudden Death finish' : 'Final score'}</p>
        <h2 className="mt-1 font-display text-3xl font-black">{headline}</h2>

        <div className={cn('mt-5 grid gap-3', !isCoop && 'grid-cols-2')}>
          <div className="rounded-xl border-2 border-ink bg-cobalt p-4 text-on-cobalt shadow-print-sm">
            <p className="text-xs font-black uppercase opacity-90">{isCoop ? 'Team score' : 'Team Cobalt'}</p>
            <p className="numeral mt-1 text-4xl font-black">{cScore}</p>
          </div>
          {!isCoop && (
            <div className="rounded-xl border-2 border-ink bg-pink p-4 text-on-pink shadow-print-sm">
              <p className="text-xs font-black uppercase opacity-90">Team Pink</p>
              <p className="numeral mt-1 text-4xl font-black">{pScore}</p>
            </div>
          )}
        </div>
      </div>

      {isHost ? (
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void onReplay()}
            className="btn-press h-13 w-full bg-sun py-3 text-base text-on-sun [--press:4px]"
          >
            <RotateCcw className="h-4 w-4" /> Play again
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onBackToLobby()}
            className="btn-press h-11 w-full bg-card text-sm [--press:3px]"
          >
            <Users className="h-4 w-4" /> Change teams &amp; rules
          </button>
        </div>
      ) : (
        <p className="sheet-flat p-3.5 text-sm font-bold text-ink-soft">
          Waiting for the host to start another match…
        </p>
      )}

      <button
        type="button"
        onClick={onLeave}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft hover:border-tomato hover:text-tomato"
      >
        <LogOut className="h-4 w-4" /> Leave table
      </button>
    </div>
  );
}
