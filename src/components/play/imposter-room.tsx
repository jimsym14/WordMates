'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  Drama,
  Eye,
  EyeOff,
  FastForward,
  Gavel,
  Globe,
  Lock,
  LogOut,
  MessageCircle,
  Send,
  Settings2,
  ShieldAlert,
  Sparkles,
  UserMinus,
  Users,
  Vote,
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
  IMPOSTER_CATEGORIES,
  IMPOSTER_CHAT_MAX,
  IMPOSTER_CLUE_MAX,
  IMPOSTER_MIN_PLAYERS,
  type ImposterCategory,
  type ImposterClientState,
  type ImposterConfig,
} from '@/lib/play/imposter';
import { cn } from '@/lib/utils';

type Act = (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;

export function ImposterRoom({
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

  const imp = view.imposter as ImposterClientState;
  const amIn = view.players.includes(me);
  const isHost = view.createdBy === me;
  const nameOf = useCallback(
    (uid: string | null | undefined) => (!uid ? 'Player' : uid === me ? 'You' : (view.names[uid] ?? 'Player')),
    [me, view.names]
  );

  // Brief audio/FX cues when phase changes or it becomes my turn.
  const prevPhaseRef = useRef(imp.phase);
  const prevSpeakerRef = useRef(imp.currentSpeaker);
  const revealFiredRef = useRef(0);
  const claimedRoundRef = useRef(0);
  useEffect(() => {
    if (imp.phase === 'reveal' && imp.round > 0 && claimedRoundRef.current !== imp.round && amIn) {
      claimedRoundRef.current = imp.round;
      void claim({ source: 'play', id: view.id });
    }
  }, [imp.phase, imp.round, amIn, claim, view.id]);

  // Lobby join cue when a new player sits down.
  const prevPlayersRef = useRef<string[]>(view.players);
  const [joinBanner, setJoinBanner] = useState<string | null>(null);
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

  // Calm host-offline takeover offer after 15s.
  const [hostOfflineTakeover, setHostOfflineTakeover] = useState(false);
  useEffect(() => {
    if (!amIn || isHost || here[view.createdBy]) {
      setHostOfflineTakeover(false);
      return;
    }
    const t = window.setTimeout(() => setHostOfflineTakeover(true), 15_000);
    return () => window.clearTimeout(t);
  }, [amIn, isHost, here, view.createdBy]);

  // 35s soft nudge highlighting host's Skip turn / Close ballots control.
  const [hostNudge, setHostNudge] = useState(false);
  useEffect(() => {
    setHostNudge(false);
    if (!isHost || (imp.phase !== 'clues' && imp.phase !== 'vote')) return;
    const t = window.setTimeout(() => setHostNudge(true), 35_000);
    return () => window.clearTimeout(t);
  }, [isHost, imp.phase, imp.currentSpeaker, imp.clues.length, imp.votedIds.length]);

  const [leaveOpen, setLeaveOpen] = useState(false);
  const requestLeave = useCallback(() => {
    if (imp.phase !== 'lobby' && imp.phase !== 'reveal') {
      setLeaveOpen(true);
      return;
    }
    onLeave();
  }, [imp.phase, onLeave]);
  useEffect(() => {
    if (imp.phase !== prevPhaseRef.current) {
      if (imp.phase === 'briefing') playSound('paper_open');
      else if (imp.phase === 'clues') playSound('ready');
      else if (imp.phase === 'vote') playSound('notif_default');
      else if (imp.phase === 'last_guess') playSound('notif_slow');
      else if (imp.phase === 'reveal' && imp.outcome && revealFiredRef.current !== imp.round) {
        revealFiredRef.current = imp.round;
        const myWin =
          (imp.outcome.winner === 'imposter' && imp.myRole === 'imposter') ||
          (imp.outcome.winner === 'crew' && imp.myRole === 'crew');
        void fx.fire({
          kind: 'game',
          outcome: myWin ? 'win' : 'loss',
          mode: 'pvp',
          title:
            imp.outcome.reason === 'stolen'
              ? 'Stolen at the wire'
              : imp.outcome.winner === 'crew'
                ? 'Imposter unmasked'
                : 'Got away with it',
          detail: imp.secretWord ? `The word was ${imp.secretWord}` : undefined,
        });
      }
      prevPhaseRef.current = imp.phase;
    }
    if (imp.phase === 'clues' && imp.currentSpeaker === me && prevSpeakerRef.current !== me) {
      playCue({ kind: 'reveal', marks: ['present'], staggerMs: 0, flipMs: 180 });
      triggerHaptic('light');
    }
    prevSpeakerRef.current = imp.currentSpeaker;
  }, [imp.phase, imp.currentSpeaker, imp.outcome, imp.round, imp.myRole, imp.secretWord, me, playSound, playCue, triggerHaptic, fx]);

  // Chat drawer state & unread counter.
  const [chatOpen, setChatOpen] = useState(false);
  const [seenChatCount, setSeenChatCount] = useState(imp.chat.length);
  useEffect(() => {
    if (chatOpen) setSeenChatCount(imp.chat.length);
  }, [chatOpen, imp.chat.length]);
  const unreadChat = chatOpen ? 0 : Math.max(0, imp.chat.length - seenChatCount);

  // Brief word-peek toggle during clues/vote so crewmates can glance at their secret without leaking it.
  const [peekWord, setPeekWord] = useState(false);
  useEffect(() => {
    setPeekWord(false);
  }, [imp.round, imp.phase]);

  // Error banner for actions.
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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

  // Join gate if viewer is not seated yet.
  if (!amIn) {
    return <JoinTable view={view} imp={imp} onJoin={(passcode) => run('join', passcode ? { passcode } : {})} busy={busy} err={err} onLeave={onLeave} />;
  }

  const phaseLabel =
    imp.phase === 'lobby'
      ? `${view.players.length}/${imp.config.maxPlayers} seated`
      : imp.phase === 'briefing'
        ? 'Check your card'
        : imp.phase === 'clues'
          ? `Clues · lap ${imp.currentClueLap}/${imp.config.clueRounds}`
          : imp.phase === 'vote'
            ? `Ballot · ${imp.votedIds.length}/${view.players.length}`
            : imp.phase === 'last_guess'
              ? 'Last-word steal'
              : 'Unmasked';

  return (
    <div className="fixed inset-x-0 z-10 flex flex-col bg-paper" style={{ top: 'var(--app-top, 0px)', height: 'var(--app-h, 100dvh)' }}>
      {/* Top press bar */}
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
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 -rotate-3 place-items-center rounded border-2 border-ink bg-tomato text-on-tomato shadow-print-sm">
              <Drama className="h-4 w-4" />
            </span>
            <span className="truncate font-display text-[1.3rem] font-black leading-none">Imposter</span>
            {imp.round > 0 && (
              <span className="numeral shrink-0 rounded-full border-[1.5px] border-ink bg-sun px-2 text-[0.68rem] font-black leading-5 text-on-sun">
                R{imp.round}
              </span>
            )}
            <span className="hidden truncate rounded-full border-[1.5px] border-ink/25 bg-card px-2 py-0.5 text-xs font-bold text-ink-soft sm:inline-block">
              {phaseLabel}
            </span>
          </div>

          {/* Discreet role/word peek chip during active play */}
          {(imp.phase === 'clues' || imp.phase === 'vote') && imp.myRole && (
            <button
              type="button"
              onClick={() => {
                playSound('tap');
                setPeekWord((p) => !p);
              }}
              className={cn(
                'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink px-2.5 text-xs font-extrabold shadow-print-sm transition-colors',
                peekWord
                  ? imp.myRole === 'imposter'
                    ? 'bg-tomato text-on-tomato'
                    : 'bg-kelly text-on-kelly'
                  : 'bg-card text-ink'
              )}
              aria-pressed={peekWord}
            >
              {peekWord ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span className="max-w-[7rem] truncate">
                {peekWord
                  ? imp.myRole === 'imposter'
                    ? imp.category
                      ? `Imposter · ${imp.category}`
                      : 'Imposter'
                    : imp.secretWord ?? 'Crew'
                  : 'My card'}
              </span>
            </button>
          )}

          {/* Table talk toggle */}
          <button
            type="button"
            onClick={() => {
              playSound('pop_tap');
              setChatOpen((o) => !o);
            }}
            className={cn(
              'relative grid h-9 w-9 shrink-0 place-items-center rounded-md border-2 border-ink shadow-print-sm transition-colors',
              chatOpen ? 'bg-cobalt text-on-cobalt' : 'bg-card text-ink'
            )}
            aria-label="Table talk"
          >
            <MessageCircle className="h-4 w-4" />
            {unreadChat > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-ink bg-tomato px-1 text-[0.62rem] font-black text-on-tomato">
                {unreadChat > 9 ? '9+' : unreadChat}
              </span>
            )}
          </button>

          <InlineDock className="shrink-0" />
        </div>
        <MatchStatusBar connected={connected} className="mb-1" />
      </header>

      {/* Main scrolling arena */}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-5">
          {joinBanner && (
            <div className="mb-3 animate-press-in rounded-full border-2 border-ink bg-kelly px-3 py-1 text-center text-xs font-extrabold text-on-kelly shadow-print-sm">
              {joinBanner}
            </div>
          )}
          {hostOfflineTakeover && !isHost && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-sun/25 px-3 py-2 text-xs font-bold shadow-print-sm">
              <span>Host seems offline — keep the table rolling?</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run('imp_claim_host')}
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

          {imp.phase === 'lobby' && (
            <LobbyStage
              view={view}
              imp={imp}
              me={me}
              isHost={isHost}
              here={here}
              focused={focused}
              busy={busy}
              onUpdateConfig={(cfg, passcode) => run('imp_config', { config: cfg, ...(passcode ? { passcode } : {}) })}
              onStart={() => {
                playSound('ready');
                return run('imp_start');
              }}
              onKick={(uid) => run('imp_kick', { target: uid })}
              onLeave={requestLeave}
            />
          )}

          {imp.phase === 'briefing' && (
            <BriefingStage
              view={view}
              imp={imp}
              me={me}
              isHost={isHost}
              nameOf={nameOf}
              busy={busy}
              onReady={(force) => {
                playSound('ready');
                return run('imp_ready', { forceStart: force });
              }}
            />
          )}

          {(imp.phase === 'clues' || imp.phase === 'vote') && (
            <EvidenceStage
              view={view}
              imp={imp}
              me={me}
              isHost={isHost}
              here={here}
              focused={focused}
              hostNudge={hostNudge}
              nameOf={nameOf}
              busy={busy}
              onVote={(target) => {
                playSound('click_pallo');
                return run('imp_vote', { target });
              }}
              onTally={() => {
                playSound('ready');
                return run('imp_tally');
              }}
            />
          )}

          {imp.phase === 'last_guess' && (
            <LastGuessStage
              view={view}
              imp={imp}
              me={me}
              isHost={isHost}
              nameOf={nameOf}
              busy={busy}
              onGuess={(guess, giveUp) => {
                playSound('ready');
                return run('imp_guess', { guess, giveUp });
              }}
            />
          )}

          {imp.phase === 'reveal' && (
            <RevealStage
              view={view}
              imp={imp}
              me={me}
              isHost={isHost}
              here={here}
              focused={focused}
              nameOf={nameOf}
              busy={busy}
              onUpdateConfig={(cfg) => run('imp_config', { config: cfg })}
              onResetScores={() => run('imp_reset_scores')}
              onNextRound={() => {
                playSound('ready');
                return run('imp_start');
              }}
              onKick={(uid) => run('imp_kick', { target: uid })}
              onLeave={requestLeave}
            />
          )}
        </div>
      </main>

      {/* Bottom contextual action dock */}
      {imp.phase === 'clues' && (
        <ClueDock
          imp={imp}
          me={me}
          isHost={isHost}
          hostNudge={hostNudge}
          nameOf={nameOf}
          busy={busy}
          keyboardOpen={keyboardOpen}
          onSubmitClue={(text) => {
            playSound('pop_tap');
            return run('imp_clue', { text });
          }}
          onSkip={() => {
            playSound('click_pallo');
            return run('imp_skip');
          }}
        />
      )}

      {/* Slide-up Table Talk drawer */}
      {chatOpen && (
        <TableChatSheet
          imp={imp}
          me={me}
          nameOf={nameOf}
          busy={busy}
          onSend={(text) => run('imp_chat', { text })}
          onClose={() => setChatOpen(false)}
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

/* ── Join screen for visitors opening a table link ─────────────────────── */

function JoinTable({
  view,
  imp,
  onJoin,
  busy,
  err,
  onLeave,
}: {
  view: PlayView;
  imp: ImposterClientState;
  onJoin: (passcode?: string) => Promise<boolean>;
  busy: boolean;
  err: string | null;
  onLeave: () => void;
}) {
  const [passcode, setPasscode] = useState('');
  const host = view.names[view.createdBy] ?? 'Host';
  const canJoin = (imp.phase === 'lobby' || imp.phase === 'reveal') && view.players.length < imp.config.maxPlayers;

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="sheet relative overflow-hidden p-6 text-center">
        <span className="halftone pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-25" aria-hidden />
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-tomato text-on-tomato shadow-print-sm">
          <Drama className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Imposter table</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          <PlayerName uid={view.createdBy} name={host} /> pulled up a chair
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {imp.config.category} · {view.players.length}/{imp.config.maxPlayers} seated · {imp.config.clueRounds}{' '}
          {imp.config.clueRounds === 1 ? 'clue lap' : 'clue laps'}
        </p>

        {!canJoin ? (
          <p className="mt-5 rounded-lg border-2 border-dashed border-ink/30 bg-paper-sunk p-3 text-sm font-semibold text-ink-soft">
            {view.players.length >= imp.config.maxPlayers
              ? 'Every chair at this table is taken.'
              : 'A round is already rolling — check back when they unmask.'}
          </p>
        ) : (
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void onJoin(imp.hasPasscode ? passcode : undefined);
            }}
          >
            {imp.hasPasscode && (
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
              disabled={busy || (imp.hasPasscode && !passcode.trim())}
              className="btn-press h-12 w-full bg-tomato text-base text-on-tomato [--press:4px]"
            >
              {busy ? 'Sitting down…' : 'Sit down at the table'}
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

/* ── Phase 1: Lobby ────────────────────────────────────────────────────── */

function LobbyStage({
  view,
  imp,
  me,
  isHost,
  here,
  focused,
  busy,
  onUpdateConfig,
  onStart,
  onKick,
  onLeave,
}: {
  view: PlayView;
  imp: ImposterClientState;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  busy: boolean;
  onUpdateConfig: (cfg: Partial<ImposterConfig>, passcode?: string) => Promise<boolean>;
  onStart: () => Promise<boolean>;
  onKick: (uid: string) => Promise<boolean>;
  onLeave: () => void;
}) {
  const { playSound } = useSound();
  const [showRules, setShowRules] = useState(false);
  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const needMore = Math.max(0, IMPOSTER_MIN_PLAYERS - view.players.length);

  return (
    <div className="space-y-4 pb-6">
      {/* Shareable invite bar */}
      <LobbyInviteBar code={view.id} url={url} isPrivate={imp.hasPasscode} className="w-full" />

      {/* Table roster */}
      <section className="sheet p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-2.5">
          <div>
            <p className="kicker">Around the table</p>
            <h2 className="font-display text-2xl font-extrabold leading-tight">
              <span className="numeral">{view.players.length}</span> of{' '}
              <span className="numeral">{imp.config.maxPlayers}</span> seated
            </h2>
          </div>
          {isHost && (
            <button
              type="button"
              onClick={() => {
                playSound('click_pallo');
                setShowRules((s) => !s);
              }}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-ink px-3 text-xs font-extrabold shadow-print-sm',
                showRules ? 'bg-ink text-paper' : 'bg-card text-ink'
              )}
            >
              <Settings2 className="h-3.5 w-3.5" /> Table rules
            </button>
          )}
        </div>

        <ul className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {view.players.map((uid, i) => {
            const online = uid === me || Boolean(here[uid]);
            const isFocused = uid === me || Boolean(focused[uid]);
            const host = uid === view.createdBy;
            return (
              <li
                key={uid}
                className="animate-press-in flex items-center gap-2.5 rounded-lg border-2 border-ink bg-card p-2.5 shadow-print-sm"
                style={{ '--d': `${i * 45}ms` } as CSSProperties}
              >
                <ProfileFrame uid={uid} name={view.names[uid] ?? 'Player'} size={36} online={online} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-extrabold leading-tight">
                    {uid === me ? 'You' : (view.names[uid] ?? 'Player')}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-[0.7rem] font-semibold text-ink-soft">
                    {host ? (
                      <>
                        <Crown className="h-3 w-3 text-[hsl(var(--sun-text))]" /> Host
                      </>
                    ) : online ? (
                      isFocused ? 'Ready' : <span className="text-[hsl(var(--sun-text))]">Tabbed out</span>
                    ) : (
                      'Away'
                    )}
                  </p>
                </div>
                {isHost && !host && (
                  <button
                    type="button"
                    onClick={() => void onKick(uid)}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded text-ink-soft hover:bg-tomato/15 hover:text-tomato"
                    title="Free this seat"
                    aria-label={`Remove ${view.names[uid] ?? 'player'}`}
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            );
          })}
          {Array.from({ length: Math.max(0, Math.min(3, imp.config.maxPlayers - view.players.length)) }).map((_, i) => (
            <li
              key={`empty-${i}`}
              className="flex items-center justify-center rounded-lg border-2 border-dashed border-ink/25 bg-paper-sunk/40 p-2.5 text-xs font-bold text-ink-soft"
            >
              Open chair
            </li>
          ))}
        </ul>

        {/* Current rules summary strip */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-bold text-ink-soft">
          <span className="rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 py-1 text-ink">
            Deck: {imp.config.category}
          </span>
          <span className="rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 py-1 text-ink">
            {imp.config.clueRounds} {imp.config.clueRounds === 1 ? 'clue lap' : 'clue laps'}
          </span>
          <span className="rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 py-1 text-ink">
            {imp.config.imposterCount === 2 ? '2 imposters (6+)' : '1 imposter'}
          </span>
          <span className="rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 py-1 text-ink">
            {imp.config.imposterHint ? 'Imposter sees category' : 'Imposter flies blind'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink/30 bg-paper px-2.5 py-1 text-ink">
            {imp.hasPasscode ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
            {imp.hasPasscode ? 'Passcode' : 'Open in Lobbies'}
          </span>
        </div>

        {/* Inline host rules editor */}
        {isHost && showRules && (
          <div className="mt-4 space-y-3 border-t-2 border-dashed border-ink/25 pt-4 animate-press-in">
            <div>
              <p className="text-xs font-bold text-ink-soft">Category</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {IMPOSTER_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => void onUpdateConfig({ category: cat as ImposterCategory })}
                    className={cn(
                      'rounded-full border-[1.5px] border-ink px-2.5 py-1 text-xs font-bold transition-colors',
                      imp.config.category === cat ? 'bg-tomato text-on-tomato' : 'bg-card hover:bg-ink/[0.05]'
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <p className="text-xs font-bold text-ink-soft">Clue laps</p>
                <div className="mt-1 flex gap-1">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => void onUpdateConfig({ clueRounds: n })}
                      className={cn(
                        'h-8 flex-1 rounded border-[1.5px] border-ink text-xs font-black',
                        imp.config.clueRounds === n ? 'bg-tomato text-on-tomato' : 'bg-card'
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-bold text-ink-soft">Imposters</p>
                <div className="mt-1 flex gap-1">
                  {[1, 2].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => void onUpdateConfig({ imposterCount: n })}
                      className={cn(
                        'h-8 flex-1 rounded border-[1.5px] border-ink text-xs font-black',
                        imp.config.imposterCount === n ? 'bg-tomato text-on-tomato' : 'bg-card'
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-xs font-bold text-ink-soft">Imposter hint</p>
                <button
                  type="button"
                  onClick={() => void onUpdateConfig({ imposterHint: !imp.config.imposterHint })}
                  className={cn(
                    'mt-1 h-8 w-full rounded border-[1.5px] border-ink px-2 text-xs font-extrabold',
                    imp.config.imposterHint ? 'bg-sun text-on-sun' : 'bg-card text-ink-soft'
                  )}
                >
                  {imp.config.imposterHint ? 'Category shown' : 'No hint'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Deal / Wait footer */}
      <div className="space-y-2.5">
        {isHost ? (
          <button
            type="button"
            disabled={busy || needMore > 0}
            onClick={() => void onStart()}
            className="btn-press h-14 w-full bg-tomato text-lg text-on-tomato [--press:4px]"
          >
            {needMore > 0
              ? `Need ${needMore} more ${needMore === 1 ? 'player' : 'players'} to deal`
              : busy
                ? 'Dealing…'
                : 'Deal the cards'}
          </button>
        ) : (
          <div className="sheet-flat p-4 text-center text-sm font-bold text-ink-soft">
            {needMore > 0
              ? `Waiting for ${needMore} more ${needMore === 1 ? 'player' : 'players'} to sit down…`
              : `Waiting for ${view.names[view.createdBy] ?? 'the host'} to deal the cards…`}
          </div>
        )}
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
        >
          <LogOut className="h-4 w-4" /> Leave table
        </button>
      </div>
    </div>
  );
}

/* ── Phase 2: Briefing (3D Dossier Peek) ───────────────────────────────── */

function BriefingStage({
  view,
  imp,
  me,
  isHost,
  nameOf,
  busy,
  onReady,
}: {
  view: PlayView;
  imp: ImposterClientState;
  me: string;
  isHost: boolean;
  nameOf: (uid: string) => string;
  busy: boolean;
  onReady: (force?: boolean) => Promise<boolean>;
}) {
  const { playSound, triggerHaptic } = useSound();
  const [opened, setOpened] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const amReady = imp.readyIds.includes(me);
  const isImp = imp.myRole === 'imposter';

  const flip = () => {
    playSound(opened ? 'paper_close' : 'paper_open');
    triggerHaptic('light');
    setOpened((o) => !o);
    setEverOpened(true);
  };

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 py-3 text-center">
      <div>
        <p className="kicker">Round {imp.round} · Eyes only</p>
        <h2 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          {amReady ? 'Card tucked away' : opened ? 'Memorise it, then flip shut' : 'Tap your dossier to peek'}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          {imp.readyIds.length} of {view.players.length} players ready
        </p>
      </div>

      {/* Tactile 3D-flipping press dossier */}
      <div className="dossier-stage w-full max-w-[21rem]">
        <button
          type="button"
          onClick={flip}
          className="dossier-card block h-64 w-full text-left focus:outline-none"
          data-open={opened ? 'true' : 'false'}
          aria-label={opened ? 'Hide your secret card' : 'Peek at your secret card'}
        >
          {/* Front: sealed redaction cover */}
          <div className="dossier-face absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-ink bg-sun/25 p-5 shadow-print">
            <span className="halftone pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-25" aria-hidden />
            <div className="relative flex items-center justify-between">
              <span className="stamp text-xs text-tomato">Confidential</span>
              <span className="numeral text-xs font-black text-ink-soft">No. 0{imp.round}</span>
            </div>
            <div className="relative space-y-2.5 py-2">
              <div className="h-4 w-4/5 rounded-sm bg-ink" />
              <div className="h-4 w-3/5 rounded-sm bg-ink/85" />
              <div className="h-3 w-2/5 rounded-sm bg-ink/30" />
            </div>
            <div className="relative flex items-center justify-between border-t-2 border-dashed border-ink/30 pt-3">
              <span className="font-display text-lg font-extrabold">Tap to unseal</span>
              <Eye className="h-5 w-5" />
            </div>
          </div>

          {/* Back: Role & Secret Word */}
          <div
            className={cn(
              'dossier-face dossier-back absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-ink p-5 shadow-print',
              isImp ? 'bg-tomato text-on-tomato' : 'bg-card text-ink'
            )}
          >
            <span className="halftone pointer-events-none absolute -bottom-10 -right-10 h-40 w-40 rounded-full opacity-25" aria-hidden />
            <div className="relative flex items-center justify-between">
              <span className={cn('stamp text-xs', isImp ? 'text-on-tomato' : 'text-kelly')}>
                {isImp ? 'Imposter' : 'In the loop'}
              </span>
              {imp.category && (
                <span
                  className={cn(
                    'rounded-full border-[1.5px] px-2.5 py-0.5 text-[0.7rem] font-extrabold',
                    isImp ? 'border-current bg-paper/15' : 'border-ink/30 bg-paper text-ink'
                  )}
                >
                  {imp.category}
                </span>
              )}
            </div>

            <div className="relative my-auto text-center">
              {isImp ? (
                <>
                  <p className="font-display text-3xl font-black leading-none">Blend in.</p>
                  <p className="mt-2 text-sm font-semibold opacity-95">
                    {imp.category
                      ? `You only know the category (${imp.category}). Listen closely and bluff.`
                      : 'You’re flying blind. Read the room and fake it.'}
                  </p>
                  {imp.fellowImposters.length > 0 && (
                    <p className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-current/40 bg-paper/15 px-2.5 py-0.5 text-xs font-bold">
                      Partner: {imp.fellowImposters.map(nameOf).join(', ')}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-xs font-bold text-ink-soft">The secret word is</p>
                  <p className="mt-1 font-display text-4xl font-black tracking-tight">{imp.secretWord}</p>
                  <p className="mt-2 text-xs font-semibold text-ink-soft">
                    Drop clues that prove you know it — without handing it to the bluffer.
                  </p>
                </>
              )}
            </div>

            <div className="relative flex items-center justify-between border-t border-current/25 pt-2.5 text-xs font-bold opacity-85">
              <span>Tap again to cover</span>
              <EyeOff className="h-4 w-4" />
            </div>
          </div>
        </button>
      </div>

      {/* Ready pills */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {view.players.map((uid) => {
          const rdy = imp.readyIds.includes(uid);
          return (
            <span
              key={uid}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border-[1.5px] px-2.5 py-0.5 text-xs font-bold transition-colors',
                rdy ? 'border-ink bg-kelly text-on-kelly' : 'border-ink/25 bg-card text-ink-soft'
              )}
            >
              {rdy && <Check className="h-3 w-3" strokeWidth={3} />}
              {nameOf(uid)}
            </span>
          );
        })}
      </div>

      {/* Ready CTA */}
      <div className="w-full max-w-[21rem] space-y-2">
        {!amReady ? (
          <button
            type="button"
            disabled={busy || !everOpened}
            onClick={() => {
              setOpened(false);
              void onReady(false);
            }}
            className="btn-press h-12 w-full bg-kelly text-base text-on-kelly [--press:4px]"
          >
            {everOpened ? 'Got it, ready to talk' : 'Peek at your card first'}
          </button>
        ) : (
          <p className="text-sm font-bold text-ink-soft">Waiting on the rest of the table…</p>
        )}
        {isHost && imp.readyIds.length >= 1 && imp.readyIds.length < view.players.length && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void onReady(true)}
            className="text-xs font-bold text-ink-soft underline underline-offset-4 hover:text-ink"
          >
            Start clues now anyway
          </button>
        )}
      </div>
    </div>
  );
}

/* ── Phases 3 & 4: Evidence Board (Clues + Ballot Voting) ──────────────── */

function EvidenceStage({
  view,
  imp,
  me,
  isHost,
  here,
  focused,
  hostNudge,
  nameOf,
  busy,
  onVote,
  onTally,
}: {
  view: PlayView;
  imp: ImposterClientState;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  hostNudge: boolean;
  nameOf: (uid: string) => string;
  busy: boolean;
  onVote: (target: string) => Promise<boolean>;
  onTally: () => Promise<boolean>;
}) {
  const isVote = imp.phase === 'vote';
  const [selectedSuspect, setSelectedSuspect] = useState<string | null>(imp.myVote);
  useEffect(() => {
    setSelectedSuspect(imp.myVote);
  }, [imp.myVote]);

  const cluesByPlayer = useMemo(() => {
    const map: Record<string, typeof imp.clues> = {};
    for (const c of imp.clues) {
      map[c.uid] = [...(map[c.uid] ?? []), c];
    }
    return map;
  }, [imp.clues]);

  const order = imp.turnOrder.length ? imp.turnOrder : view.players;

  return (
    <div className="space-y-4 pb-6">
      {/* Phase banner */}
      <div
        className={cn(
          'sheet-flat relative overflow-hidden border-2 border-ink px-4 py-3 shadow-print-sm',
          isVote ? 'bg-tomato text-on-tomato' : 'bg-card text-ink'
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className={cn('text-xs font-extrabold', isVote ? 'opacity-90' : 'kicker')}>
              {isVote ? 'Time to point fingers' : `Lap ${imp.currentClueLap} of ${imp.config.clueRounds}`}
            </p>
            <h2 className="font-display text-xl font-black leading-tight sm:text-2xl">
              {isVote
                ? imp.myVote
                  ? `Ballot locked (${imp.votedIds.length}/${view.players.length} in)`
                  : 'Who is faking it?'
                : imp.currentSpeaker === me
                  ? 'Your turn — drop a clue'
                  : `${nameOf(imp.currentSpeaker ?? '')} is on the mic…`}
            </h2>
          </div>
          {isVote && (
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-current bg-paper/15 px-3 py-1 text-xs font-black">
              <Vote className="h-3.5 w-3.5" /> {imp.votedIds.length}/{view.players.length} voted
            </span>
          )}
        </div>
      </div>

      {/* Player evidence slips */}
      <ul className="grid gap-3 sm:grid-cols-2">
        {order.map((uid) => {
          const isSpeaking = !isVote && imp.currentSpeaker === uid;
          const myClues = cluesByPlayer[uid] ?? [];
          const hasVoted = isVote && imp.votedIds.includes(uid);
          const isPicked = isVote && selectedSuspect === uid;
          const isMe = uid === me;
          const online = isMe || Boolean(here[uid]);
          const isFocused = isMe || Boolean(focused[uid]);

          const content = (
            <div
              className={cn(
                'relative flex h-full flex-col justify-between rounded-xl border-2 border-ink bg-card p-3.5 text-left transition-[transform,box-shadow,background-color] duration-150',
                isSpeaking && 'seat-turn bg-sun/15 shadow-print [--ring:hsl(var(--tomato)/0.45)]',
                isVote && !isMe && 'cursor-pointer hover:-translate-y-0.5 hover:shadow-print-sm',
                isPicked && 'bg-tomato/12 shadow-print ring-2 ring-tomato',
                !isSpeaking && !isPicked && 'shadow-print-sm'
              )}
            >
              <div className="flex items-center gap-2.5">
                <ProfileFrame uid={uid} name={view.names[uid] ?? 'Player'} size={36} online={online} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-base font-extrabold leading-tight">{nameOf(uid)}</p>
                  <p className="text-[0.72rem] font-semibold text-ink-soft">
                    {!online
                      ? 'Offline'
                      : !isFocused
                        ? 'Tabbed out'
                        : isSpeaking
                          ? 'Writing a clue…'
                          : isVote
                            ? hasVoted
                              ? 'Ballot cast'
                              : 'Deciding…'
                            : `${myClues.length}/${imp.config.clueRounds} clues`}
                  </p>
                </div>
                {isPicked && (
                  <span className="stamp animate-stamp-in text-xs text-tomato">Suspect</span>
                )}
                {!isPicked && isVote && hasVoted && (
                  <span className="grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-ink bg-kelly text-on-kelly">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                )}
              </div>

              {/* Stamped clues */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {myClues.length === 0 ? (
                  <span className="text-xs italic text-ink-soft/75">No clue yet</span>
                ) : (
                  myClues.map((c, idx) => (
                    <span
                      key={`${c.uid}-${c.round}-${idx}`}
                      className={cn(
                        'animate-stamp-in inline-flex items-baseline gap-1 rounded-md border-[1.5px] px-2.5 py-1 text-sm font-extrabold',
                        c.skipped
                          ? 'border-dashed border-ink/30 bg-paper-sunk text-ink-soft italic'
                          : 'border-ink bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                      )}
                    >
                      <span className="text-[0.62rem] font-bold text-ink-soft">#{c.round}</span>
                      <span>{c.text}</span>
                    </span>
                  ))
                )}
              </div>
            </div>
          );

          return (
            <li key={uid}>
              {isVote && !isMe ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setSelectedSuspect(uid)}
                  className="block h-full w-full text-left"
                >
                  {content}
                </button>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>

      {/* Ballot actions */}
      {isVote && (
        <div className="sheet-flat space-y-2.5 bg-card p-3.5 shadow-print-sm">
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={busy || !selectedSuspect || selectedSuspect === imp.myVote}
              onClick={() => selectedSuspect && void onVote(selectedSuspect)}
              className="btn-press h-12 flex-1 bg-tomato text-base text-on-tomato [--press:4px]"
            >
              <Gavel className="h-4 w-4" />
              {imp.myVote && selectedSuspect === imp.myVote
                ? `Voted for ${imp.myVote === 'skip' ? 'skip' : nameOf(imp.myVote)}`
                : selectedSuspect && selectedSuspect !== 'skip'
                  ? `Cast ballot for ${nameOf(selectedSuspect)}`
                  : 'Tap a suspect above'}
            </button>
            <button
              type="button"
              disabled={busy || imp.myVote === 'skip'}
              onClick={() => {
                setSelectedSuspect('skip');
                void onVote('skip');
              }}
              className="btn-press h-12 bg-paper px-4 text-sm [--press:3px]"
            >
              Skip vote
            </button>
          </div>
          {isHost && imp.votedIds.length >= 2 && imp.votedIds.length < view.players.length && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onTally()}
              className={cn(
                'mx-auto block text-xs font-bold transition-colors',
                hostNudge
                  ? 'rounded-full border-2 border-ink bg-sun px-3 py-1 text-on-sun shadow-print-sm'
                  : 'text-ink-soft underline underline-offset-4 hover:text-ink'
              )}
            >
              Close ballots & count now ({imp.votedIds.length}/{view.players.length})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ── Clue composer dock ────────────────────────────────────────────────── */

function ClueDock({
  imp,
  me,
  isHost,
  hostNudge,
  nameOf,
  busy,
  keyboardOpen,
  onSubmitClue,
  onSkip,
}: {
  imp: ImposterClientState;
  me: string;
  isHost: boolean;
  hostNudge: boolean;
  nameOf: (uid: string) => string;
  busy: boolean;
  keyboardOpen: boolean;
  onSubmitClue: (text: string) => Promise<boolean>;
  onSkip: () => Promise<boolean>;
}) {
  const [text, setText] = useState('');
  const myTurn = imp.currentSpeaker === me;

  const submit = async () => {
    if (!text.trim() || busy) return;
    const ok = await onSubmitClue(text);
    if (ok) setText('');
  };

  return (
    <div className={cn('shrink-0 border-t-2 border-ink bg-paper', keyboardOpen ? 'pb-1.5' : 'pb-[max(env(safe-area-inset-bottom),0.65rem)]')}>
      <div className="mx-auto w-full max-w-3xl px-3 pt-2.5 sm:px-5">
        {myTurn ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, IMPOSTER_CLUE_MAX))}
              placeholder={imp.myRole === 'imposter' ? 'Bluff a clue (1–2 words)…' : 'Drop a subtle clue (1–2 words)…'}
              className="h-12 min-w-0 flex-1 rounded-lg border-2 border-ink bg-card px-3.5 text-base font-bold placeholder:font-normal placeholder:text-ink-soft"
              autoComplete="off"
              autoFocus
            />
            <button
              type="submit"
              disabled={busy || !text.trim()}
              className="btn-press h-12 shrink-0 bg-tomato px-4 text-sm text-on-tomato [--press:3px]"
            >
              Stamp clue
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2 py-1">
            <p className="text-sm font-bold text-ink-soft">
              Waiting for <span className="text-ink">{nameOf(imp.currentSpeaker ?? '')}</span> to stamp a clue…
            </p>
            {isHost && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onSkip()}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1 rounded-md border-[1.5px] px-2.5 text-xs font-bold transition-colors',
                  hostNudge
                    ? 'border-ink bg-sun text-on-sun shadow-print-sm'
                    : 'border-ink/35 bg-card text-ink-soft hover:border-ink hover:text-ink'
                )}
              >
                <FastForward className="h-3.5 w-3.5" /> Skip turn
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Phase 5a: Last-Word Steal ─────────────────────────────────────────── */

function LastGuessStage({
  imp,
  me,
  isHost,
  nameOf,
  busy,
  onGuess,
}: {
  view: PlayView;
  imp: ImposterClientState;
  me: string;
  isHost: boolean;
  nameOf: (uid: string) => string;
  busy: boolean;
  onGuess: (guess: string, giveUp?: boolean) => Promise<boolean>;
}) {
  const [guess, setGuess] = useState('');
  const amCaught = imp.caughtImposterId === me;
  const caughtName = nameOf(imp.caughtImposterId ?? '');

  return (
    <div className="mx-auto max-w-md py-6 text-center">
      <div className="sheet relative overflow-hidden border-2 border-ink p-6">
        <span className="halftone pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-25" aria-hidden />
        <span className="stamp animate-stamp-in text-base text-tomato">
          <ShieldAlert className="h-4 w-4" /> Caught red-handed
        </span>
        <h2 className="mt-3 font-display text-3xl font-black leading-tight">
          {amCaught ? 'One last shot to steal it' : `${caughtName} IS the Imposter`}
        </h2>
        <p className="mt-2 text-sm font-semibold text-ink-soft">
          {amCaught
            ? 'The table voted you out — but if you name the secret word right now, you steal the round.'
            : `${caughtName} gets one desperate guess at the secret word. Hold your breath.`}
        </p>

        {amCaught ? (
          <form
            className="mt-5 space-y-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (guess.trim()) void onGuess(guess.trim(), false);
            }}
          >
            <input
              value={guess}
              onChange={(e) => setGuess(e.target.value.slice(0, 40))}
              placeholder="Type the secret word…"
              className="h-12 w-full rounded-lg border-2 border-ink bg-card px-3.5 text-center font-display text-xl font-black"
              autoComplete="off"
              autoFocus
            />
            <button
              type="submit"
              disabled={busy || !guess.trim()}
              className="btn-press h-12 w-full bg-sun text-base text-on-sun [--press:4px]"
            >
              Call the word
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onGuess('', true)}
              className="text-xs font-bold text-ink-soft underline underline-offset-4"
            >
              I have no clue, concede
            </button>
          </form>
        ) : (
          <div className="mt-6 space-y-3">
            <div className="mx-auto flex w-fit items-center gap-2 rounded-full border-2 border-ink bg-sun/30 px-4 py-2 text-sm font-extrabold">
              <Sparkles className="h-4 w-4 animate-pulse" />
              {caughtName} is guessing…
            </div>
            {isHost && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void onGuess('', true)}
                className="block w-full text-xs font-bold text-ink-soft underline underline-offset-4"
              >
                Skip last guess
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Phase 5b: Dramatic Unmasking & Running Table Scoreboard ───────────── */

function RevealStage({
  view,
  imp,
  me,
  isHost,
  here,
  focused,
  nameOf,
  busy,
  onUpdateConfig,
  onResetScores,
  onNextRound,
  onKick,
  onLeave,
}: {
  view: PlayView;
  imp: ImposterClientState;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  nameOf: (uid: string) => string;
  busy: boolean;
  onUpdateConfig: (cfg: Partial<ImposterConfig>) => Promise<boolean>;
  onResetScores: () => Promise<boolean>;
  onNextRound: () => Promise<boolean>;
  onKick: (uid: string) => Promise<boolean>;
  onLeave: () => void;
}) {
  const out = imp.outcome;
  const crewWon = out?.winner === 'crew';
  const headline =
    out?.reason === 'forfeit'
      ? 'The Imposter fled the table'
      : out?.reason === 'stolen'
        ? 'Stolen at the wire'
        : out?.reason === 'caught'
          ? 'Imposter unmasked'
          : out?.reason === 'tie'
            ? 'Split ballot — imposter walks'
            : 'The bluffer got away';

  const ranked = useMemo(
    () => [...view.players].sort((a, b) => (imp.scores[b] ?? 0) - (imp.scores[a] ?? 0)),
    [view.players, imp.scores]
  );

  return (
    <div className="space-y-4 pb-8">
      {/* Verdict press card */}
      <section className="sheet relative overflow-hidden p-5 text-center">
        <span className="halftone pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-20" aria-hidden />
        <span
          className={cn(
            'stamp animate-stamp-in text-base',
            out?.reason === 'stolen' ? 'text-[hsl(var(--sun-text))]' : crewWon ? 'text-kelly' : 'text-tomato'
          )}
        >
          {crewWon ? 'Crew wins' : 'Imposter wins'}
        </span>
        <h2 className="mt-2 font-display text-3xl font-black leading-tight">{headline}</h2>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-lg border-2 border-ink bg-paper p-3">
            <p className="text-xs font-bold text-ink-soft">The secret word</p>
            <p className="mt-0.5 font-display text-2xl font-black">{imp.secretWord ?? '—'}</p>
            {imp.category && <p className="text-xs font-semibold text-ink-soft">{imp.category}</p>}
          </div>
          <div className="rounded-lg border-2 border-ink bg-tomato/10 p-3">
            <p className="text-xs font-bold text-tomato">
              {imp.imposterIds.length > 1 ? 'The Imposters' : 'The Imposter'}
            </p>
            <p className="mt-0.5 font-display text-2xl font-black">
              {imp.imposterIds.map(nameOf).join(' & ')}
            </p>
            {out?.lastGuess && (
              <p className="mt-0.5 text-xs font-bold text-ink-soft">
                Last guess: “{out.lastGuess.guess}” ({out.lastGuess.correct ? 'nailed it!' : 'missed'})
              </p>
            )}
          </div>
        </div>

        {/* Ballot breakdown */}
        {imp.votes && Object.keys(imp.votes).length > 0 && (
          <div className="mt-4 border-t-2 border-dashed border-ink/25 pt-3 text-left">
            <p className="text-xs font-bold text-ink-soft">How the table voted</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(imp.votes).map(([voter, target]) => {
                const hit = target !== 'skip' && imp.imposterIds.includes(target);
                return (
                  <span
                    key={voter}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border-[1.5px] px-2 py-0.5 text-xs font-bold',
                      hit ? 'border-ink bg-kelly/20 text-ink' : 'border-ink/25 bg-card text-ink-soft'
                    )}
                  >
                    <span className="text-ink">{nameOf(voter)}</span>
                    <span>→</span>
                    <span className={cn(hit && 'font-black text-kelly')}>
                      {target === 'skip' ? 'skipped' : nameOf(target)}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Running scoreboard */}
      <section className="sheet-flat p-4">
        <div className="flex items-center justify-between border-b-2 border-ink pb-2">
          <h3 className="font-display text-xl font-extrabold">Table scores</h3>
          <span className="text-xs font-bold text-ink-soft">After round {imp.round}</span>
        </div>
        <ol className="mt-2.5 space-y-2">
          {ranked.map((uid, idx) => {
            const delta = out?.pointsAwarded?.[uid] ?? 0;
            const wasImp = imp.imposterIds.includes(uid);
            const online = uid === me || Boolean(here[uid]);
            const isFocused = uid === me || Boolean(focused[uid]);
            return (
              <li
                key={uid}
                className="flex items-center gap-2.5 rounded-lg border-[1.5px] border-ink/25 bg-card px-3 py-2"
              >
                <span className="numeral w-5 text-sm font-black text-ink-soft">{idx + 1}.</span>
                <ProfileFrame uid={uid} name={view.names[uid] ?? 'Player'} size={30} online={online} />
                <span className="min-w-0 flex-1 truncate font-display text-base font-bold">
                  {nameOf(uid)}
                  {wasImp && (
                    <span className="ml-1.5 rounded bg-tomato px-1.5 py-0.5 font-sans text-[0.65rem] font-black text-on-tomato">
                      Imposter
                    </span>
                  )}
                  {online && !isFocused && (
                    <span className="ml-1.5 font-sans text-[0.65rem] font-bold text-[hsl(var(--sun-text))]">Tabbed out</span>
                  )}
                </span>
                {delta > 0 && (
                  <span className="numeral rounded-full bg-kelly/20 px-2 py-0.5 text-xs font-black text-kelly">
                    +{delta}
                  </span>
                )}
                <span className="numeral text-lg font-black">{(imp.scores[uid] ?? 0).toLocaleString()}</span>
                {isHost && uid !== me && (
                  <button
                    type="button"
                    onClick={() => void onKick(uid)}
                    className="ml-1 grid h-7 w-7 place-items-center rounded text-ink-soft hover:bg-tomato/15 hover:text-tomato"
                    title="Free this seat"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Host quick controls before next round */}
      {isHost && (
        <div className="sheet-flat space-y-2.5 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-ink-soft">Next round deck</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onResetScores()}
              className="text-xs font-bold text-ink-soft underline underline-offset-4 hover:text-tomato"
            >
              Reset scores
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {IMPOSTER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                disabled={busy}
                onClick={() => void onUpdateConfig({ category: cat as ImposterCategory })}
                className={cn(
                  'rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-xs font-bold transition-colors',
                  imp.config.category === cat ? 'bg-tomato text-on-tomato' : 'bg-card hover:bg-ink/[0.05]'
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Next round CTA */}
      <div className="space-y-2.5">
        {isHost ? (
          <button
            type="button"
            disabled={busy || view.players.length < IMPOSTER_MIN_PLAYERS}
            onClick={() => void onNextRound()}
            className="btn-press h-13 w-full bg-tomato py-3 text-base text-on-tomato [--press:4px]"
          >
            {view.players.length < IMPOSTER_MIN_PLAYERS
              ? `Need ${IMPOSTER_MIN_PLAYERS} players for another round`
              : busy
                ? 'Dealing…'
                : 'Deal next round'}
          </button>
        ) : (
          <div className="sheet-flat p-3.5 text-center text-sm font-bold text-ink-soft">
            Waiting for {view.names[view.createdBy] ?? 'the host'} to deal the next round…
          </div>
        )}
        <button
          type="button"
          onClick={onLeave}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato"
        >
          <LogOut className="h-4 w-4" /> Leave table
        </button>
      </div>
    </div>
  );
}

/* ── Slide-up Table Talk drawer ────────────────────────────────────────── */

function TableChatSheet({
  imp,
  me,
  nameOf,
  busy,
  onSend,
  onClose,
}: {
  imp: ImposterClientState;
  me: string;
  nameOf: (uid: string) => string;
  busy: boolean;
  onSend: (text: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [imp.chat.length]);

  const send = async () => {
    if (!draft.trim() || busy) return;
    const ok = await onSend(draft);
    if (ok) setDraft('');
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-ink/45 backdrop-blur-[1px] sm:items-end sm:justify-center sm:p-4" onClick={onClose}>
      <div
        className="flex h-[min(78dvh,32rem)] w-full flex-col overflow-hidden rounded-t-2xl border-t-2 border-ink bg-paper shadow-print sm:h-[min(84dvh,36rem)] sm:max-w-sm sm:rounded-2xl sm:border-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-ink bg-cobalt px-4 py-2.5 text-on-cobalt">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span className="font-display text-lg font-black">Table talk</span>
          </div>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-md hover:bg-paper/20" aria-label="Close table talk">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3.5">
          {imp.chat.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-soft">
              Whisper, accuse, defend yourself. No spilling the secret word.
            </p>
          ) : (
            imp.chat.map((m) => {
              if (m.uid === 'system') {
                return (
                  <p key={m.id} className="py-1 text-center text-xs font-semibold italic text-ink-soft">
                    {m.text}
                  </p>
                );
              }
              const mine = m.uid === me;
              return (
                <div key={m.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
                  <span className="px-1 text-[0.68rem] font-bold text-ink-soft">{nameOf(m.uid)}</span>
                  <span
                    className={cn(
                      'mt-0.5 max-w-[85%] select-text whitespace-pre-wrap break-words rounded-xl border-[1.5px] border-ink px-3 py-1.5 text-sm font-semibold [overflow-wrap:anywhere]',
                      mine ? 'rounded-br-sm bg-cobalt text-on-cobalt' : 'rounded-bl-sm bg-card text-ink'
                    )}
                  >
                    {m.text}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <form
          className="flex gap-2 border-t-2 border-ink bg-paper p-2.5 pb-[max(env(safe-area-inset-bottom),0.65rem)]"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, IMPOSTER_CHAT_MAX))}
            placeholder="Say something to the table…"
            className="h-10 min-w-0 flex-1 rounded-lg border-2 border-ink bg-card px-3 text-sm font-semibold"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            className="btn-press grid h-10 w-10 shrink-0 place-items-center bg-cobalt text-on-cobalt [--press:2px]"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
