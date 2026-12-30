'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onValue, ref, set } from 'firebase/database';
import {
  Bot,
  Crown,
  Flame,
  Heart,
  Home,
  Lock,
  LogOut,
  RotateCcw,
  Skull,
  UserX,
  Users,
} from 'lucide-react';

import { GameBanner } from '@/components/game/game-banner';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { useFirebase } from '@/components/firebase-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { useSound } from '@/components/sound-provider';
import { PlayerName } from '@/components/profile/player-name';
import { ProfileFrame } from '@/components/profile-frame';
import { Input } from '@/components/ui/input';
import { socialPost } from '@/lib/social-client';
import {
  BOMB_BOT_UID,
  BOMB_MIN_PARTY,
  BOMB_PACES,
  type BombClientState,
  type BombPace,
} from '@/lib/play/bomb';
import { cn, NO_AUTOFILL } from '@/lib/utils';

import { BombStage } from './bomb-stage';
import { GameOfflineHostBanner, GamePanel } from './game-surface';
import { LobbyInviteBar } from './lobby-invite-bar';
import type { PlayView } from './use-play';

type BombView = PlayView & { bomb: BombClientState };

function useBombTypingMirror(playId: string, activeUid: string | null, me: string) {
  const { rtdb } = useFirebase();
  const [preview, setPreview] = useState('');

  useEffect(() => {
    setPreview('');
    if (!rtdb || !activeUid || activeUid === me || activeUid === BOMB_BOT_UID) return;
    return onValue(
      ref(rtdb, `games/play_${playId}/typing/${activeUid}/bomb`),
      (snap) => {
        const val = snap.val() as { text?: string } | null;
        setPreview(typeof val?.text === 'string' ? val.text : '');
      },
      () => {},
    );
  }, [rtdb, playId, activeUid, me]);

  return preview;
}

export function BombRoom({
  view,
  me,
  act,
  setView,
  refresh,
  bump,
  here,
  focused = {},
  connected = true,
  onLeave,
}: {
  view: BombView;
  me: string;
  act: (action: string, extra?: Record<string, unknown>) => Promise<PlayView>;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
  here: Record<string, boolean>;
  focused?: Record<string, boolean>;
  connected?: boolean;
  onLeave: () => void;
}) {
  const b = view.bomb;
  const isSeated = view.players.includes(me);
  const isHost = view.createdBy === me;
  const isBotMatch = view.style === 'bot';
  const hostHere = Boolean(here[view.createdBy]);

  const [hostOfflineSecs, setHostOfflineSecs] = useState(0);
  useEffect(() => {
    if (isHost || !isSeated || isBotMatch || hostHere) {
      setHostOfflineSecs(0);
      return;
    }
    const t = window.setInterval(() => setHostOfflineSecs((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [isHost, isSeated, isBotMatch, hostHere]);

  const phaseLabel =
    b.phase === 'lobby'
      ? 'Lobby'
      : b.phase === 'live'
        ? `Turn ${b.turnNumber + 1}`
        : 'Finished';

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col px-4 pb-safe">
      <GameBanner
        className="px-0"
        title="Hot Type"
        onBack={onLeave}
        mode={{
          icon: isBotMatch ? Bot : Users,
          label: isBotMatch ? 'Vs bot' : `Party · ${view.players.length}/${b.config.maxPlayers}`,
          detail: `${BOMB_PACES[b.config.pace].label} · ${phaseLabel}`,
        }}
      >
        <MatchStatusBar connected={connected} className="mb-1" />
      </GameBanner>

      {!isHost && isSeated && !isBotMatch && hostOfflineSecs >= 15 && (
        <GameOfflineHostBanner
          hostName={view.names[view.createdBy] ?? ''}
          onClaim={() => void act('bomb_claim_host').catch(() => undefined)}
        />
      )}

      {!isSeated ? (
        <JoinBombCard view={view} act={act} />
      ) : b.phase === 'lobby' ? (
        <BombLobby view={view} me={me} isHost={isHost} here={here} focused={focused} act={act} onLeave={onLeave} />
      ) : b.phase === 'live' ? (
        <BombLive
          view={view}
          me={me}
          act={act}
          setView={setView}
          refresh={refresh}
          bump={bump}
          here={here}
          focused={focused}
        />
      ) : (
        <BombOver view={view} me={me} isHost={isHost} act={act} onLeave={onLeave} />
      )}
    </div>
  );
}

function JoinBombCard({
  view,
  act,
}: {
  view: BombView;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
}) {
  const { playSound } = useSound();
  const b = view.bomb;
  const [passcode, setPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const canJoin = b.phase === 'lobby' || b.phase === 'over';

  const join = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('join', b.hasPasscode ? { passcode } : {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t join room');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-8 w-full max-w-md">
      <div className="sheet board-paper p-6 text-center">
        <div className="mx-auto grid h-14 w-14 -rotate-3 place-items-center rounded-xl border-2 border-ink bg-tomato text-on-tomato shadow-print-sm">
          <Flame className="h-7 w-7" />
        </div>
        <p className="kicker mt-3">Hot Type · Word Bomb</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">
          {view.names[view.createdBy] ?? 'Host'}’s Pressroom
        </h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          {BOMB_PACES[b.config.pace].label} ({BOMB_PACES[b.config.pace].seconds}s) · {b.config.startingHearts} hearts · {view.players.length}/{b.config.maxPlayers} seated
        </p>

        {!canJoin ? (
          <p className="game-panel mt-4 bg-sun/20 p-3 text-sm font-bold">
            Round is sizzling right now — join as soon as it ends!
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {b.hasPasscode && (
              <Input
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Room passcode"
                {...NO_AUTOFILL}
                className="h-11 bg-card text-center font-bold"
              />
            )}
            {err && <p className="text-sm font-bold text-tomato">{err}</p>}
            <button type="button" disabled={busy} onClick={() => void join()} className="btn-press h-12 w-full bg-tomato text-on-tomato [--press:4px]">
              {busy ? 'Joining…' : 'Take a seat'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function BombLobby({
  view,
  me,
  isHost,
  here,
  focused,
  act,
  onLeave,
}: {
  view: BombView;
  me: string;
  isHost: boolean;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const { playSound } = useSound();
  const b = view.bomb;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const url = typeof window === 'undefined' ? `/play/${view.id}` : `${window.location.origin}/play/${view.id}`;
  const canStart = view.players.length >= BOMB_MIN_PARTY;

  const updateCfg = (patch: Record<string, unknown>) => {
    playSound('click_pallo');
    void act('bomb_config', { config: patch }).catch(() => undefined);
  };

  const start = async () => {
    setBusy(true);
    setErr(null);
    playSound('ready');
    try {
      await act('bomb_start');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t start');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto mt-4 w-full max-w-lg space-y-4 pb-8">
      <LobbyInviteBar
        code={view.id}
        url={url}
        isPrivate={b.hasPasscode}
        onPlayBot={
          isHost && view.status === 'open' && view.players.length === 1
            ? (bot) => act('switch_to_bot', { bot })
            : undefined
        }
        onPlaySolo={
          isHost && view.status === 'open' && view.players.length === 1
            ? () => {
                window.location.assign('/hot-type');
              }
            : undefined
        }
      />

      <GamePanel className="p-4">
        <div className="flex items-center justify-between">
          <p className="kicker text-xs">
            Seated ({view.players.length}/{b.config.maxPlayers})
          </p>
          {b.hasPasscode && (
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
                    onClick={() => void act('bomb_kick', { target: uid }).catch(() => undefined)}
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
          <p className="kicker text-xs">Pressroom rules</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[0.68rem] font-extrabold text-ink-soft">Fuse pace</p>
              <div className="mt-1 flex gap-1">
                {(['fast', 'standard', 'chill'] as BombPace[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => updateCfg({ pace: p })}
                    className={cn(
                      'h-8 flex-1 rounded-lg border-[1.5px] border-ink text-[0.7rem] font-black',
                      b.config.pace === p ? 'bg-tomato text-on-tomato' : 'bg-paper',
                    )}
                  >
                    {BOMB_PACES[p].seconds}s
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[0.68rem] font-extrabold text-ink-soft">Hearts</p>
              <div className="mt-1 flex gap-1">
                {([2, 3] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => updateCfg({ startingHearts: h })}
                    className={cn(
                      'h-8 flex-1 rounded-lg border-[1.5px] border-ink text-xs font-black',
                      b.config.startingHearts === h ? 'bg-ink text-on-ink' : 'bg-paper',
                    )}
                  >
                    {h} ♥
                  </button>
                ))}
              </div>
            </div>
          </div>
        </GamePanel>
      )}

      {err && <p className="text-center text-xs font-bold text-tomato">{err}</p>}

      {isHost ? (
        <button
          type="button"
          disabled={busy || !canStart}
          onClick={() => void start()}
          className="btn-press h-13 w-full bg-tomato text-base text-on-tomato [--press:4px] disabled:opacity-50"
        >
          {busy ? 'Igniting…' : canStart ? 'Light the fuse' : `Need ${BOMB_MIN_PARTY}+ players`}
        </button>
      ) : (
        <p className="game-panel p-3 text-center text-sm font-bold text-ink-soft">
          Waiting for {view.names[view.createdBy] ?? 'host'} to light the fuse…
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

function BombLive({
  view,
  me,
  act,
  setView,
  refresh,
  bump,
  here,
  focused,
}: {
  view: BombView;
  me: string;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  setView: (v: PlayView | null) => void;
  refresh: () => Promise<PlayView | null>;
  bump: () => void;
  here: Record<string, boolean>;
  focused: Record<string, boolean>;
}) {
  const { rtdb } = useFirebase();
  const { playSound, triggerHaptic } = useSound();
  const b = view.bomb;
  const isMyTurn = b.activeUid === me;
  const myState = b.players[me] ?? {
    hearts: b.config.startingHearts,
    maxHearts: b.config.startingHearts,
    alive: true,
    wordsPlayed: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    lettersHit: [],
    racksCleared: 0,
    longestWord: '',
  };

  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [rackFlash, setRackFlash] = useState(false);
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, b.turnEndsAt - Date.now()));
  const tickFiredRef = useRef<string | null>(null);
  const botFiredRef = useRef<string | null>(null);
  const turnKey = `${b.round}:${b.turnNumber}`;
  const typingPreview = useBombTypingMirror(view.id, b.activeUid, me);

  // Reset input & error on turn change.
  useEffect(() => {
    setDraft('');
    setError(null);
    if (b.activeUid === me && rtdb) {
      void set(ref(rtdb, `games/play_${view.id}/typing/${me}/bomb`), { text: '' }).catch(() => {});
    }
  }, [turnKey, b.activeUid, me, rtdb, view.id]);

  // Debounced RTDB typing broadcast while it's my turn so spectators see live typing.
  useEffect(() => {
    if (!rtdb || !isMyTurn) return;
    const t = window.setTimeout(() => {
      void set(ref(rtdb, `games/play_${view.id}/typing/${me}/bomb`), { text: draft }).catch(() => {});
    }, 120);
    return () => window.clearTimeout(t);
  }, [draft, isMyTurn, rtdb, view.id, me]);

  // Smooth countdown anchored to server `turnEndsAt`; auto-triggers timeout check when fuse hits 0.
  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, b.turnEndsAt - Date.now());
      setRemainingMs(left);
      if (left <= 0 && b.activeUid !== BOMB_BOT_UID && tickFiredRef.current !== turnKey) {
        tickFiredRef.current = turnKey;
        void act('bomb_tick').catch(() => {
          tickFiredRef.current = null;
        });
      }
    };
    tick();
    const t = window.setInterval(tick, 100);
    return () => window.clearInterval(t);
  }, [b.turnEndsAt, b.activeUid, turnKey, act]);

  // Dramatic bot turn beat in Vs Bot mode.
  useEffect(() => {
    if (view.style !== 'bot' || b.activeUid !== BOMB_BOT_UID || botFiredRef.current === turnKey) return;
    botFiredRef.current = turnKey;
    const delay = 1250 + Math.floor(Math.random() * 650);
    const t = window.setTimeout(() => {
      void act('bomb_bot_step').catch(() => {
        botFiredRef.current = null;
      });
    }, delay);
    return () => window.clearTimeout(t);
  }, [view.style, b.activeUid, turnKey, act]);

  // Play sound on boom feed entry.
  const lastFeedIdRef = useRef<string | null>(b.feed[b.feed.length - 1]?.id ?? null);
  useEffect(() => {
    const latest = b.feed[b.feed.length - 1];
    if (!latest || latest.id === lastFeedIdRef.current) return;
    lastFeedIdRef.current = latest.id;
    if (latest.kind === 'boom') {
      playSound('cancel');
      triggerHaptic('warning');
    } else if (latest.kind === 'heart') {
      playSound('ready');
      triggerHaptic('success');
      if (latest.uid === me) {
        setRackFlash(true);
        window.setTimeout(() => setRackFlash(false), 1400);
      }
    }
  }, [b.feed, me, playSound, triggerHaptic]);

  const handleSubmit = useCallback(async () => {
    if (!isMyTurn || busy || draft.trim().length < 3) return;
    setBusy(true);
    setError(null);
    try {
      const res = await socialPost<{
        ok: boolean;
        message?: string;
        clearedRack?: boolean;
        view: BombView;
      }>(`/api/play/${view.id}`, { action: 'bomb_word', word: draft.trim() });
      bump();
      setView(res.view);
      if (res.ok) {
        playSound('success_green');
        triggerHaptic('success');
        setDraft('');
        if (res.clearedRack) {
          setRackFlash(true);
          window.setTimeout(() => setRackFlash(false), 1400);
        }
      } else {
        playSound('cancel');
        triggerHaptic('warning');
        setError(res.message ?? 'Try another word.');
        setShake(true);
        window.setTimeout(() => setShake(false), 320);
      }
    } catch {
      void refresh();
    } finally {
      setBusy(false);
    }
  }, [isMyTurn, busy, draft, view.id, bump, setView, refresh, playSound, triggerHaptic]);

  const activeName = b.activeUid ? (view.names[b.activeUid] ?? (b.activeUid === BOMB_BOT_UID ? 'Bot' : 'Player')) : '';

  return (
    <div className="mt-2 space-y-3">
      <BombStage
        syllable={b.syllable}
        tier={b.tier}
        remainingMs={remainingMs}
        totalMs={b.fuseMs}
        isMyTurn={isMyTurn}
        activeName={activeName}
        typingPreview={typingPreview}
        draft={draft}
        onDraftChange={(v) => {
          setDraft(v);
          if (error) setError(null);
        }}
        onSubmit={() => void handleSubmit()}
        error={error}
        busy={busy}
        shake={shake}
        hearts={myState.hearts}
        maxHearts={myState.maxHearts}
        score={myState.score}
        streak={myState.streak}
        lettersHit={myState.lettersHit}
        rackFlash={rackFlash}
        recentWords={b.recentWords}
        topSlot={
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {b.turnOrder.map((uid) => {
              const p = b.players[uid];
              if (!p) return null;
              const isTurn = b.activeUid === uid;
              const online = uid === me || uid === BOMB_BOT_UID || Boolean(here[uid]);
              const isFocused = uid === me || uid === BOMB_BOT_UID || Boolean(focused[uid]);
              return (
                <li
                  key={uid}
                  className={cn(
                    'game-panel relative flex flex-col gap-1 p-2 transition-all',
                    isTurn && 'border-tomato bg-tomato/10 shadow-print-sm -translate-y-0.5',
                    !p.alive && 'opacity-45 grayscale',
                  )}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-display text-xs font-extrabold">
                      {uid === BOMB_BOT_UID ? 'Bot' : (view.names[uid] ?? 'Player')}
                    </span>
                    {!p.alive ? (
                      <Skull className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                    ) : isTurn ? (
                      <Flame className="h-3.5 w-3.5 shrink-0 animate-pulse text-tomato" />
                    ) : !online ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-tomato" title="Offline" />
                    ) : !isFocused ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-sun" title="Tabbed out" />
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex gap-0.5">
                      {Array.from({ length: p.maxHearts }, (_, i) => (
                        <Heart
                          key={i}
                          className={cn('h-3 w-3', i < p.hearts ? 'fill-tomato text-tomato' : 'text-ink/20')}
                        />
                      ))}
                    </span>
                    <span className="numeral text-[0.65rem] font-black text-ink-soft">{p.score}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        }
        bottomSlot={
          b.feed.length > 0 ? (
            <GamePanel className="p-3">
              <p className="kicker mb-1.5 text-[0.65rem]">Press feed</p>
              <ul className="space-y-1 text-xs font-bold">
                {b.feed.slice(-5).reverse().map((item) => (
                  <li
                    key={item.id}
                    className={cn(
                      'flex items-center justify-between gap-2',
                      item.kind === 'boom' ? 'text-tomato' : item.kind === 'heart' ? 'text-kelly' : 'text-ink',
                    )}
                  >
                    <span className="truncate">
                      {item.kind === 'word' && (
                        <span className="mr-1.5 text-ink-soft">
                          {item.uid === BOMB_BOT_UID ? 'Bot' : (view.names[item.uid] ?? 'Player')}:
                        </span>
                      )}
                      {item.text}
                    </span>
                    {typeof item.points === 'number' && (
                      <span className="numeral shrink-0 font-black text-kelly">+{item.points}</span>
                    )}
                  </li>
                ))}
              </ul>
            </GamePanel>
          ) : null
        }
      />
    </div>
  );
}

function BombOver({
  view,
  me,
  isHost,
  act,
  onLeave,
}: {
  view: BombView;
  me: string;
  isHost: boolean;
  act: (a: string, e?: Record<string, unknown>) => Promise<PlayView>;
  onLeave: () => void;
}) {
  const fx = useFx();
  const { claim } = useRewards();
  const b = view.bomb;
  const fired = useRef(false);
  const won = b.winnerUid === me;
  const winnerName = b.winnerUid
    ? b.winnerUid === BOMB_BOT_UID
      ? 'Bot'
      : (view.names[b.winnerUid] ?? 'Winner')
    : null;

  const standings = useMemo(() => {
    return b.turnOrder
      .map((uid) => ({
        uid,
        name: uid === BOMB_BOT_UID ? 'Bot' : (view.names[uid] ?? 'Player'),
        ...(b.players[uid] ?? {
          hearts: 0,
          maxHearts: b.config.startingHearts,
          alive: false,
          wordsPlayed: 0,
          score: 0,
          streak: 0,
          bestStreak: 0,
          lettersHit: [],
          racksCleared: 0,
          longestWord: '',
        }),
      }))
      .sort((a, c) => (c.uid === b.winnerUid ? 1 : 0) - (a.uid === b.winnerUid ? 1 : 0) || c.score - a.score);
  }, [b, view.names]);

  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    const pay = () => void claim({ source: 'play', id: view.id });
    void fx
      .fire({
        kind: 'game',
        outcome: won ? 'win' : view.style === 'bot' ? 'loss' : 'draw',
        mode: view.style === 'bot' ? 'solo' : 'pvp',
        title: winnerName ? `${winnerName} survives!` : 'Round over!',
        detail: `${standings[0]?.wordsPlayed ?? 0} words stamped`,
      })
      .then(pay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canRestart = isHost || view.style === 'bot';

  return (
    <section className="mx-auto mt-5 w-full max-w-lg space-y-5 pb-10">
      <div className="text-center">
        <span className={cn('stamp text-2xl', won ? 'text-kelly' : 'text-tomato')}>
          {won ? 'Last press standing' : winnerName ? `${winnerName} wins` : 'Edition closed'}
        </span>
      </div>

      <GamePanel className="p-4">
        <p className="kicker mb-2.5 text-xs">Final pressroom tally</p>
        <ul className="space-y-2">
          {standings.map((p, idx) => (
            <li key={p.uid} className="game-panel flex items-center justify-between gap-2 bg-paper px-3 py-2 text-sm font-bold">
              <div className="flex min-w-0 items-center gap-2">
                <span className="numeral w-5 font-black text-ink-soft">#{idx + 1}</span>
                {p.uid !== BOMB_BOT_UID && (
                  <ProfileFrame uid={p.uid} name={p.name} size={32} tone={p.uid === b.winnerUid ? 'ink' : 'cobalt'} />
                )}
                <div className="min-w-0">
                  <p className="flex items-center gap-1 truncate font-display font-bold">
                    {p.uid === b.winnerUid && <Crown className="h-3.5 w-3.5 fill-sun text-ink" />}
                    {p.uid === BOMB_BOT_UID ? 'Bot' : <PlayerName uid={p.uid} name={p.name} />}
                  </p>
                  <p className="text-[0.66rem] font-semibold text-ink-soft">
                    {p.wordsPlayed} words{p.longestWord ? ` · best: ${p.longestWord.toUpperCase()}` : ''}
                    {p.racksCleared > 0 ? ` · ${p.racksCleared} rack${p.racksCleared === 1 ? '' : 's'}` : ''}
                  </p>
                </div>
              </div>
              <span className="numeral font-black">{p.score.toLocaleString()}</span>
            </li>
          ))}
        </ul>
      </GamePanel>

      <div className="space-y-2">
        {canRestart ? (
          <button
            type="button"
            onClick={() => void act('bomb_start').catch(() => undefined)}
            className="btn-press h-12 w-full bg-tomato text-on-tomato [--press:4px]"
          >
            <RotateCcw className="h-4 w-4" /> Light it again
          </button>
        ) : (
          <p className="text-center text-xs font-bold text-ink-soft">
            Waiting for host to start another round…
          </p>
        )}
        <button type="button" onClick={onLeave} className="btn-press h-11 w-full bg-card [--press:3px]">
          <Home className="h-4 w-4" /> Leave room
        </button>
      </div>
    </section>
  );
}
