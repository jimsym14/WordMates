'use client';

import { arrayRemove, arrayUnion, doc, onSnapshot, runTransaction, updateDoc, type DocumentData, type DocumentSnapshot } from 'firebase/firestore';
import {
  AlertTriangle,
  Crown,
  DoorOpen,
  Flag,
  Handshake,
  Home,
  Link2,
  RefreshCcw,
  Swords,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useParams, useRouter } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFirebase } from '@/components/firebase-provider';
import { usePlayerNames } from '@/hooks/use-player-names';
import { useToast } from '@/hooks/use-toast';
import { createGame, advanceGameRound, toggleEndVote, surrenderMatch } from '@/lib/actions/game';
import type { GameDocument } from '@/types/game';
import { scoreGuess, type GuessResult } from '@/lib/wordle';
import { cn } from '@/lib/utils';
import { DictionaryDefinition } from '@/components/daily/dictionary-definition';
import { ResultStamp } from '@/components/play/result-stamp';
import { PrintScroll } from '@/components/print-scroll';
import { ChatDock } from '@/components/chat-dock';
import { useGameDock } from '@/components/dock/corner-dock';
import { forgetActiveGame, useActiveGameMarker } from '@/lib/active-game';
import { ABSENCE_GRACE_MINUTES, GiveUpButton, LeaveSoloDialog } from '@/components/play/leave-solo-dialog';
import { LeaveMatchDialog } from '@/components/play/leave-match-dialog';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { PlayerName } from '@/components/profile/player-name';
import { isGuestProfile } from '@/types/user';
import type { ChatAvailability, ChatContextDescriptor } from '@/types/social';
import { runWithFirestoreRetry } from '@/lib/firestore-retry';
import { useGamePresence } from '@/hooks/use-game-presence';
import { useGameTyping } from '@/hooks/use-game-typing';
import { useSound, type FxMode } from '@/components/sound-provider';
import { useFx } from '@/components/fx/fx-provider';
import { useRewards } from '@/components/rewards-provider';
import { socialGet, socialPost } from '@/lib/social-client';
import { PlayArea, type SubmitResult } from '@/components/game/play-area';
import { GameBanner } from '@/components/game/game-banner';
import { revealDuration } from '@/components/game/game-grid';
import { isValidGuess } from '@/lib/words/lexicon';
import { useScrollLock } from '@/hooks/use-scroll-lock';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const MATCH_HARD_STOP_MINUTES = 30;
const DISCONNECT_DRAW_MS = 60_000;

const getNextTurnPlayerId = (order: string[], current: string | null): string | null => {
  if (!order.length) return null;
  const currentIndex = current ? order.indexOf(current) : -1;
  return order[(currentIndex + 1) % order.length];
};

const matchMinutesFromSetting = (value?: string) => {
  if (!value || value === 'unlimited') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const turnSecondsFromSetting = (value?: string) => {
  if (!value || value === 'unlimited') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const addMinutesIso = (iso: string, minutes: number | null) => {
  if (!minutes) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getTime() + minutes * 60 * 1000).toISOString();
};

const addSecondsIso = (iso: string, seconds: number | null) => {
  if (!seconds) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getTime() + seconds * 1000).toISOString();
};

const formatClock = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

const describeNameGroup = (names: string[], pluralLabel: string) => {
  if (!names.length) return null;
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.length} ${pluralLabel}`;
};



type Optimistic = { index: number; round: number; entry: GuessResult } | null;

export default function GamePage() {
  useScrollLock();
  const params = useParams<{ gameId?: string }>();
  const router = useRouter();
  const { db, userId, user, profile } = useFirebase();
  const { toast } = useToast();
  const { playSound, triggerHaptic } = useSound();
  const fx = useFx();
  const rewards = useRewards();
  const [eloDelta, setEloDelta] = useState<number | null>(null);

  const [game, setGame] = useState<GameDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [optimistic, setOptimistic] = useState<Optimistic>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [missingPlayerNames, setMissingPlayerNames] = useState<string[]>([]);
  const [disconnectCountdown, setDisconnectCountdown] = useState<number | null>(null);
  const [isEndMatchDialogOpen, setIsEndMatchDialogOpen] = useState(false);
  const [leaveSoloOpen, setLeaveSoloOpen] = useState(false);
  const [leaveMpOpen, setLeaveMpOpen] = useState(false);
  const [leavingSolo, setLeavingSolo] = useState(false);
  const givingUpRef = useRef(false);
  const [showVoteAnnouncement, setShowVoteAnnouncement] = useState(false);
  const [showBonusPopup, setShowBonusPopup] = useState(false);
  const [showTiebreaker, setShowTiebreaker] = useState(false);
  const [chatComposerFocused, setChatComposerFocused] = useState(false);

  const gameRefLatest = useRef<GameDocument | null>(null);
  const loadedRef = useRef(false);
  const completedOnLoadRef = useRef(false);
  const hardStopHandledRef = useRef(false);
  const rejoinHandledRef = useRef(false);
  const disconnectTimerRef = useRef<number | null>(null);
  const disconnectIntervalRef = useRef<number | null>(null);
  const disconnectHandledRef = useRef(false);
  const lastBonusRoundRef = useRef(-1);
  const tiebreakerShownRef = useRef(false);
  const previousVoteCountRef = useRef(0);

  const gameId = params?.gameId ? String(params.gameId) : '';
  const { activePlayers: realtimePlayers, connected: presenceConnected, loading: presenceLoading } = useGamePresence(gameId);
  const isMultiplayer = game?.gameType === 'multiplayer';
  const { broadcastTyping, clearTyping, peerTyping } = useGameTyping(gameId, Boolean(isMultiplayer));
  const guest = profile ? isGuestProfile(profile) : false;
  const chatAvailability: ChatAvailability = user && !guest ? 'persistent' : 'guest-blocked';

  // ── Derived match state ──
  const isPlayer = Boolean(userId && game?.players?.includes(userId));
  const turnOrder = game?.turnOrder?.length ? game.turnOrder : game?.players ?? [];
  const isMultiplayerGame = isMultiplayer && turnOrder.length > 0;
  const activeTurnPlayerId = isMultiplayerGame ? game?.currentTurnPlayerId ?? null : null;
  const hasLockedTurn = Boolean(isMultiplayerGame && activeTurnPlayerId);
  const isMyTurn = !isMultiplayerGame || !hasLockedTurn || activeTurnPlayerId === userId;
  const isCoopMode = game?.multiplayerMode === 'co-op';
  const isPvp = isMultiplayer && !isCoopMode;
  const roundsSetting = game?.roundsSetting ?? 1;
  const isMultiRound = Boolean(isPvp && roundsSetting > 1 && game?.matchState);
  const currentRound = game?.matchState?.currentRound ?? 1;
  const canInteract = Boolean(isPlayer && game?.status === 'in_progress' && isMyTurn);
  useActiveGameMarker(
    isPlayer && game ? { kind: 'game', id: gameId, label: game.gameType === 'solo' ? 'your solo game' : game.ranked ? 'a ranked match' : isCoopMode ? 'a co-op game' : 'a versus match' } : null,
    game?.status === 'completed'
  );

  const spectatorIds = useMemo(() => {
    if (!game) return [];
    return Array.from(new Set(game.activePlayers ?? [])).filter((id) => !game.players.includes(id));
  }, [game]);

  const trackedPlayerIds = useMemo(() => {
    if (!game) return [];
    const ids = new Set<string>();
    [...(game.players ?? []), ...(game.activePlayers ?? []), ...(game.turnOrder ?? []), ...Object.keys(game.playerAliases ?? {})].forEach(
      (id) => id && ids.add(id)
    );
    if (game.winnerId) ids.add(game.winnerId);
    return Array.from(ids);
  }, [game]);
  const { getPlayerName } = usePlayerNames({ db, playerIds: trackedPlayerIds });
  const aliasesKey = JSON.stringify(game?.playerAliases ?? {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const playerAliases = useMemo(() => game?.playerAliases, [aliasesKey]);

  const formatPlayerLabel = useCallback(
    (playerId?: string | null, fallback = 'Player') => {
      if (!playerId) return fallback;
      if (playerId === userId) return profile?.username ?? 'You';
      return playerAliases?.[playerId]?.trim() || getPlayerName(playerId)?.trim() || fallback;
    },
    [getPlayerName, playerAliases, profile?.username, userId]
  );

  const fxMode: FxMode = !isMultiplayer ? 'solo' : isCoopMode ? 'coop' : game?.ranked ? 'ranked' : 'pvp';

  const otherPlayerNames = useMemo(
    () =>
      (game?.players ?? [])
        .filter((id) => id && id !== userId)
        .map((id) => formatPlayerLabel(id, isCoopMode ? 'Teammate' : 'Opponent')),
    [game?.players, userId, formatPlayerLabel, isCoopMode]
  );

  // ── Firestore subscription (single listener) ──
  useEffect(() => {
    if (!db || !gameId) return;
    const unsubscribe = onSnapshot(
      doc(db, 'games', gameId),
      (snapshot: DocumentSnapshot<DocumentData>) => {
        if (!snapshot.exists()) {
          toast({ variant: 'destructive', title: 'Match not found', description: 'This match no longer exists.' });
          router.push('/');
          return;
        }
        const data = { ...(snapshot.data() as GameDocument), id: snapshot.id };
        if (!loadedRef.current) {
          loadedRef.current = true;
          completedOnLoadRef.current = data.status === 'completed';
        }
        gameRefLatest.current = data;
        setGame(data);
        setLoading(false);
      },
      (error) => {
        console.error('Error loading game', error);
        toast({ variant: 'destructive', title: 'Could not load the match', description: 'Check your connection and try again.' });
        router.push('/');
      }
    );
    return () => unsubscribe();
  }, [db, gameId, router, toast]);

  // Drop the optimistic row once the server has it (or the round moved on).
  useEffect(() => {
    if (!optimistic || !game) return;
    const serverCount = game.guesses?.length ?? 0;
    if (serverCount > optimistic.index || currentRound !== optimistic.round) setOptimistic(null);
  }, [game, optimistic, currentRound]);

  // Keep my alias fresh on the match doc.
  useEffect(() => {
    if (!db || !gameId || !userId || !profile?.username) return;
    if (!game?.players?.includes(userId)) return;
    if (game.playerAliases?.[userId] === profile.username) return;
    void updateDoc(doc(db, 'games', gameId), { [`playerAliases.${userId}`]: profile.username });
  }, [db, game?.playerAliases, game?.players, gameId, profile?.username, userId]);

  // ── Presence on the match doc (with automatic 2-minute absence close when everyone leaves) ──
  useEffect(() => {
    if (!db || !userId || !gameId || !isPlayer) return;
    const gameDoc = doc(db, 'games', gameId);
    const register = () =>
      runWithFirestoreRetry(() =>
        runTransaction(db, async (tx) => {
          const snap = await tx.get(gameDoc);
          if (!snap.exists()) return;
          const data = snap.data() as GameDocument;
          const nowIso = new Date().toISOString();
          const curActive = (data.activePlayers ?? []).filter(Boolean);
          // If everyone left and the short grace window already elapsed, close instead of reviving.
          if (
            data.status === 'in_progress' &&
            curActive.length === 0 &&
            data.lobbyClosesAt &&
            Date.now() >= new Date(data.lobbyClosesAt).getTime()
          ) {
            tx.update(gameDoc, {
              status: 'completed',
              completedAt: nowIso,
              completionMessage: 'Match closed after everyone left.',
              lobbyClosesAt: null,
              turnDeadline: null,
              matchDeadline: null,
            });
            return;
          }
          const nextActive = Array.from(new Set([...curActive, userId]));
          tx.update(gameDoc, { activePlayers: nextActive, lobbyClosesAt: null, lastActivityAt: nowIso });
        })
      ).catch((e) => console.error('Failed to register presence', e));

    const unregister = () => {
      if (givingUpRef.current) return;
      void runWithFirestoreRetry(() =>
        runTransaction(db, async (tx) => {
          const snap = await tx.get(gameDoc);
          if (!snap.exists()) return;
          const data = snap.data() as GameDocument;
          const filtered = (data.activePlayers ?? []).filter((id) => id && id !== userId);
          const patch: Partial<GameDocument> & Record<string, unknown> = { activePlayers: filtered };
          if (filtered.length === 0 && data.status === 'in_progress') {
            patch.lobbyClosesAt = addMinutesIso(new Date().toISOString(), ABSENCE_GRACE_MINUTES);
          }
          tx.update(gameDoc, patch);
        })
      ).catch(() => {});
    };

    void register();
    window.addEventListener('beforeunload', unregister);
    window.addEventListener('pagehide', unregister);
    return () => {
      window.removeEventListener('beforeunload', unregister);
      window.removeEventListener('pagehide', unregister);
      unregister();
    };
  }, [db, gameId, isPlayer, userId]);

  // Seed a hard stop once a match is running.
  useEffect(() => {
    if (!db || !game || !gameId || game.status !== 'in_progress' || game.matchHardStopAt) return;
    const gameDoc = doc(db, 'games', gameId);
    void runWithFirestoreRetry(() =>
      runTransaction(db, async (tx) => {
        const snap = await tx.get(gameDoc);
        if (!snap.exists() || (snap.data() as GameDocument).matchHardStopAt) return;
        tx.update(gameDoc, { matchHardStopAt: addMinutesIso(new Date().toISOString(), MATCH_HARD_STOP_MINUTES) });
      })
    ).catch((e) => console.error('Failed to seed match hard stop', e));
  }, [db, game, gameId]);

  // Deadline-driven closers (timeouts instead of a 1Hz re-render of the page).
  const scheduleAt = (iso: string | null | undefined, fn: () => void) => {
    if (!iso) return undefined;
    const at = new Date(iso).getTime();
    if (Number.isNaN(at)) return undefined;
    const id = window.setTimeout(fn, Math.max(0, at - Date.now()));
    return () => window.clearTimeout(id);
  };

  useEffect(() => {
    if (!db || game?.status !== 'in_progress') {
      hardStopHandledRef.current = false;
      return;
    }
    return scheduleAt(game.matchHardStopAt, async () => {
      if (hardStopHandledRef.current) return;
      hardStopHandledRef.current = true;
      try {
        await updateDoc(doc(db, 'games', gameId), {
          status: 'completed',
          completedAt: new Date().toISOString(),
          completionMessage: 'Match ended after 30 minutes.',
          turnDeadline: null,
          matchDeadline: null,
        });
        toast({ title: 'Match ended', description: 'The 30-minute limit was reached.' });
      } catch (e) {
        console.error('Failed to enforce hard stop', e);
      }
    });
  }, [db, game?.matchHardStopAt, game?.status, gameId, toast]);

  useEffect(() => {
    if (!db || game?.status !== 'in_progress') {
      rejoinHandledRef.current = false;
      return;
    }
    return scheduleAt(game.lobbyClosesAt, async () => {
      if (rejoinHandledRef.current) return;
      rejoinHandledRef.current = true;
      try {
        await updateDoc(doc(db, 'games', gameId), {
          status: 'completed',
          completedAt: new Date().toISOString(),
          completionMessage: 'Match closed after everyone left.',
          lobbyClosesAt: null,
        });
      } finally {
        router.push('/');
      }
    });
  }, [db, game?.lobbyClosesAt, game?.status, gameId, router]);

  // Disconnect watchdog (RTDB presence).
  const clearDisconnect = useCallback(() => {
    if (disconnectTimerRef.current) window.clearTimeout(disconnectTimerRef.current);
    if (disconnectIntervalRef.current) window.clearInterval(disconnectIntervalRef.current);
    disconnectTimerRef.current = null;
    disconnectIntervalRef.current = null;
    setDisconnectCountdown(null);
  }, []);

  useEffect(() => {
    if (!db || !game || !isMultiplayerGame || game.status !== 'in_progress' || presenceLoading) {
      clearDisconnect();
      setMissingPlayerNames((p) => (p.length ? [] : p));
      disconnectHandledRef.current = false;
      return;
    }
    const all = (game.players ?? []).filter(Boolean);
    const online = new Set(realtimePlayers.filter((p) => p.online).map((p) => p.userId));
    const missing = all.length >= 2 && online.size > 0 && online.size < all.length ? all.filter((id) => !online.has(id)) : [];
    const names = missing.map((id) => formatPlayerLabel(id));
    setMissingPlayerNames((prev) => (prev.join('|') === names.join('|') ? prev : names));
    if (!missing.length) {
      clearDisconnect();
      disconnectHandledRef.current = false;
      return;
    }
    if (disconnectHandledRef.current || disconnectTimerRef.current) return;
    const deadline = Date.now() + DISCONNECT_DRAW_MS;
    setDisconnectCountdown(Math.ceil(DISCONNECT_DRAW_MS / 1000));
    disconnectIntervalRef.current = window.setInterval(() => {
      setDisconnectCountdown(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 1000);
    disconnectTimerRef.current = window.setTimeout(async () => {
      disconnectHandledRef.current = true;
      clearDisconnect();
      try {
        const connectedUid = all.find((id) => online.has(id)) ?? null;
        const winnerName = connectedUid ? formatPlayerLabel(connectedUid) : null;
        const missingLabel = names.join(', ');
        const awardWin = Boolean(isPvp && connectedUid && missing.length > 0);
        await updateDoc(doc(db, 'games', gameId), {
          status: 'completed',
          completedAt: new Date().toISOString(),
          winnerId: awardWin ? connectedUid : null,
          completionMessage: awardWin
            ? `${missingLabel} disconnected — ${winnerName} wins`
            : 'Draw: a player disconnected',
          turnDeadline: null,
          matchDeadline: null,
          lobbyClosesAt: null,
          inactivityClosesAt: null,
          matchHardStopAt: null,
          endedBy: 'system_disconnect',
        });
        playSound(awardWin ? (connectedUid === userId ? 'win' : 'draw') : 'draw');
      } catch (e) {
        console.error('Failed to finish disconnect draw', e);
        disconnectHandledRef.current = false;
      }
    }, DISCONNECT_DRAW_MS);
  }, [clearDisconnect, db, formatPlayerLabel, game, gameId, isMultiplayerGame, isPvp, playSound, presenceLoading, realtimePlayers, userId]);

  useEffect(() => clearDisconnect, [clearDisconnect]);

  // ── Submitting a guess (optimistic) ──
  const handleSubmit = useCallback(
    async (word: string): Promise<SubmitResult> => {
      const g = gameRefLatest.current;
      if (!db || !g || !gameId || !userId) return { ok: false, message: 'Still connecting' };
      if (!g.players.includes(userId)) return { ok: false, message: "You're watching this one" };
      if (g.status !== 'in_progress') return { ok: false, message: 'This round is over' };
      const order = g.turnOrder?.length ? g.turnOrder : g.players;
      const multiplayer = g.gameType === 'multiplayer' && order.length > 0;
      if (multiplayer && g.currentTurnPlayerId && g.currentTurnPlayerId !== userId) {
        return { ok: false, message: 'Hold on, not your turn' };
      }

      const guess = word.toLowerCase();
      if (!(await isValidGuess(guess, g.wordLength))) return { ok: false, message: 'Not in our dictionary' };

      // Re-read after the (usually instant) dictionary check.
      const live = gameRefLatest.current ?? g;
      if (live.status !== 'in_progress') return { ok: false, message: 'This round is over' };
      if (multiplayer && live.currentTurnPlayerId && live.currentTurnPlayerId !== userId) {
        return { ok: false, message: 'Hold on, not your turn' };
      }

      const evaluations = scoreGuess(guess, live.solution);
      const submittedAt = new Date().toISOString();
      const entry: GuessResult = { word: guess, evaluations, playerId: userId, submittedAt };
      const index = live.guesses?.length ?? 0;
      const round = live.matchState?.currentRound ?? 1;
      const isWin = evaluations.every((v) => v === 'correct');
      const outOfAttempts = index + 1 >= live.maxAttempts;
      const isCoop = live.multiplayerMode === 'co-op';
      const shouldRotate = live.gameType === 'multiplayer' && order.length > 1;
      const nextTurnPlayerId = shouldRotate ? getNextTurnPlayerId(order, live.currentTurnPlayerId ?? userId) : live.currentTurnPlayerId ?? null;

      const payload: Record<string, any> = {
        guesses: arrayUnion(entry),
        lastActivityAt: submittedAt,
        lobbyClosesAt: null,
        endVotes: [],
      };
      const matchMinutes = matchMinutesFromSetting(live.matchTime);
      const turnSeconds = turnSecondsFromSetting(live.turnTime);
      if (matchMinutes && !live.roundDeadline) payload.roundDeadline = addMinutesIso(submittedAt, matchMinutes);
      if (live.playerTimers && live.turnStartedAt && typeof live.playerTimers[userId] === 'number') {
        const startedMs = new Date(live.turnStartedAt).getTime();
        const elapsedSec = Number.isNaN(startedMs) ? 0 : Math.max(0, Math.floor((Date.now() - startedMs) / 1000));
        payload[`playerTimers.${userId}`] = Math.max(0, live.playerTimers[userId]! - elapsedSec);
      }
      if (!live.turnStartedAt) payload.turnStartedAt = submittedAt;
      payload.turnDeadline = turnSeconds ? addSecondsIso(submittedAt, turnSeconds) : null;

      if (isWin || outOfAttempts) {
        payload.status = 'completed';
        payload.completedAt = submittedAt;
        payload.winnerId = isWin ? userId : null;
        payload.completionMessage = null;
        payload.turnDeadline = null;
        payload.matchDeadline = null;
        payload.currentTurnPlayerId = null;
      } else if (live.gameType === 'multiplayer') {
        if (shouldRotate && nextTurnPlayerId) {
          payload.currentTurnPlayerId = nextTurnPlayerId;
          payload.turnStartedAt = submittedAt;
        } else if (!live.currentTurnPlayerId && order.length) {
          payload.currentTurnPlayerId = order[0];
        }
        if (!live.turnOrder?.length) payload.turnOrder = order;
      }

      // Show it now; the server catches up behind the flip animation.
      setOptimistic({ index, round, entry });
      if (live.gameType === 'multiplayer') clearTyping();

      void updateDoc(doc(db, 'games', gameId), payload)
        .then(async () => {
          if (live.gameType === 'multiplayer' && live.multiplayerMode === 'pvp' && live.matchState && (isWin || outOfAttempts)) {
            const projectedWins = (live.matchState.scores[userId] || 0) + (isWin ? 1 : 0);
            const isLastRound = live.matchState.currentRound >= (live.roundsSetting ?? 1);
            if (projectedWins >= live.matchState.maxWins || isLastRound) {
              await advanceGameRound(gameId, isWin ? userId : null, live.matchState.currentRound).catch((err) =>
                console.error('Background advance failed', err)
              );
            }
          }
        })
        .catch((error) => {
          console.error('Failed to submit guess', error);
          setOptimistic(null);
          toast({ variant: 'destructive', title: "That guess didn't send", description: 'Check your connection and try again.' });
        });

      return { ok: true };
    },
    [clearTyping, db, gameId, toast, userId]
  );

  const handleTypingChange = useCallback(
    (guess: string) => {
      const g = gameRefLatest.current;
      if (!g || g.gameType !== 'multiplayer') return;
      broadcastTyping(guess, g.guesses?.length ?? 0);
    },
    [broadcastTyping]
  );

  // ── Guesses as displayed (server + optimistic) ──
  const displayGuesses = useMemo(() => {
    const base = (game?.guesses ?? []) as GuessResult[];
    if (optimistic && optimistic.index === base.length && optimistic.round === currentRound) return [...base, optimistic.entry];
    return base;
  }, [game?.guesses, optimistic, currentRound]);

  const winRow = useMemo(() => {
    const i = displayGuesses.findIndex((g) => g.evaluations.every((e) => e === 'correct'));
    return i >= 0 ? i : null;
  }, [displayGuesses]);

  const peer = useMemo(() => {
    if (!game || canInteract || game.status !== 'in_progress' || !isMultiplayer) return null;
    const row = game.guesses?.length ?? 0;
    const entry = Object.entries(peerTyping).find(
      ([uid, t]) => uid !== userId && t?.rowIndex === row && t.guess && (!game.currentTurnPlayerId || uid === game.currentTurnPlayerId)
    );
    if (!entry) return null;
    return { letters: entry[1].guess, masked: !isCoopMode };
  }, [canInteract, game, isCoopMode, isMultiplayer, peerTyping, userId]);

  const hint = useMemo(() => {
    const bonus = game?.matchState?.roundBonus;
    if (!bonus || bonus.beneficiaryId !== userId || !bonus.revealedLetter) return null;
    return { index: bonus.revealedLetterIndex, letter: bonus.revealedLetter };
  }, [game?.matchState?.roundBonus, userId]);

  // ── Result sheet timing: let the flip + hop land first ──
  useEffect(() => {
    if (game?.status !== 'completed') {
      setShowResult(false);
      return;
    }
    if (completedOnLoadRef.current) {
      setShowResult(true);
      // Catch up on anything missed if the tab closed mid-celebration (both calls are idempotent).
      const g = gameRefLatest.current;
      const over = g && (!g.matchState || g.matchState.isMatchOver || (g.roundsSetting ?? 1) <= 1 || g.multiplayerMode === 'co-op');
      if (g && over && userId && g.players?.includes(userId)) {
        if (g.ranked) void socialPost('/api/ranked/settle', { gameId }).catch(() => {});
        void rewards.claim({ source: 'game', id: gameId }, { silent: true });
      }
      return;
    }
    // Flip + hop land, then the round/game moment plays, then the sheet slides up.
    const delay = revealDuration(game.wordLength) + (winRow !== null ? 650 : 250);
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const g = gameRefLatest.current;
      if (!g || cancelled) return;
      const mine = Boolean(userId && g.players?.includes(userId));
      const coop = g.multiplayerMode === 'co-op';
      const multiRound = Boolean(g.gameType === 'multiplayer' && !coop && (g.roundsSetting ?? 1) > 1 && g.matchState);
      const ms = g.matchState;
      const roundWinner = g.winnerId ?? null;
      const roundOutcome = !roundWinner ? 'draw' : roundWinner === userId || (coop && mine) ? 'win' : 'loss';
      const name = (id?: string | null) => formatPlayerLabel(id);
      let effect: Parameters<typeof fx.fire>[0];
      if (multiRound && ms && !ms.isMatchOver) {
        const mineScore = (userId && ms.scores?.[userId]) || 0;
        const theirs = Object.entries(ms.scores ?? {}).filter(([id]) => id !== userId).reduce((m, [, v]) => Math.max(m, v || 0), 0);
        effect = {
          kind: 'round',
          outcome: roundOutcome,
          mode: fxMode,
          title: roundOutcome === 'win' ? `Round ${ms.currentRound}` : roundOutcome === 'draw' ? 'Draw' : `${name(roundWinner)} takes it`,
          detail: `${mineScore}–${theirs}`,
        };
      } else {
        // Ranked: settle Elo first so the delta can ride on the result card.
        let delta: number | null = null;
        if (g.ranked && userId && g.players?.includes(userId)) {
          try {
            const res = await Promise.race([
              socialPost<{ deltas: Record<string, number> }>('/api/ranked/settle', { gameId }),
              new Promise<null>((r) => window.setTimeout(() => r(null), 2500)),
            ]);
            delta = res?.deltas?.[userId] ?? null;
            setEloDelta(delta);
          } catch (e) {
            console.warn('Ranked settle failed', e);
          }
        }
        const winner = ms?.matchWinnerId ?? roundWinner;
        const outcome = !winner ? (g.gameType === 'solo' || coop ? 'loss' : 'draw') : winner === userId || (coop && mine) ? 'win' : 'loss';
        const tries = (g.guesses ?? []).length;
        effect = {
          kind: 'game',
          outcome,
          mode: fxMode,
          title:
            outcome === 'win'
              ? g.gameType === 'solo' || coop
                ? 'Solved'
                : 'You win'
              : outcome === 'draw'
                ? 'Draw'
                : g.gameType === 'solo' || coop
                  ? (g.solution ?? '').toUpperCase()
                  : `${name(winner)} wins`,
          detail:
            delta != null
              ? `${delta >= 0 ? '+' : '−'}${Math.abs(delta)} rating`
              : outcome === 'win' && (g.gameType === 'solo' || coop)
                ? `${tries}/${g.maxAttempts}`
                : outcome === 'loss' && (g.gameType === 'solo' || coop)
                  ? 'The word'
                  : undefined,
        };
      }
      const finalMoment = effect.kind === 'game';
      if (!mine) {
        setShowResult(true);
        return;
      }
      await fx.fire(effect);
      if (finalMoment && !cancelled) await rewards.claim({ source: 'game', id: gameId });
      if (!cancelled) setShowResult(true);
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.status, game?.wordLength, winRow]);

  // ── Match opening: beams sweep in once per match, before the first guess ──
  const openingShownRef = useRef<string | null>(null);
  useEffect(() => {
    if (!game || !isMultiplayer || !isPlayer || game.status !== 'in_progress') return;
    if ((game.guesses?.length ?? 0) > 0 || currentRound !== 1) return;
    const key = `wm-opening-${gameId}`;
    if (openingShownRef.current === gameId || sessionStorage.getItem(key)) return;
    openingShownRef.current = gameId;
    sessionStorage.setItem(key, '1');
    const others = (game.players ?? []).filter((id) => id && id !== userId);
    const ratingsP: Promise<Record<string, number>> = game.ranked
      ? Promise.race([
          socialGet<{ ratings: Record<string, number> }>(`/api/ranked/ratings?ids=${(game.players ?? []).join(',')}`).then((r) => r.ratings),
          new Promise<Record<string, number>>((r) => window.setTimeout(() => r({}), 900)),
        ]).catch(() => ({}))
      : Promise.resolve({});
    void ratingsP.then((ratings) => {
    const rating = (id?: string | null) => (id && ratings[id] != null ? `${ratings[id]}` : undefined);
    void fx.fire({
      kind: 'opening',
      mode: fxMode,
      title: isCoopMode ? 'Co-op' : game.ranked ? 'Ranked' : roundsSetting > 1 ? `Best of ${roundsSetting}` : undefined,
      left: { name: formatPlayerLabel(userId), detail: rating(userId) },
      right: others.length
        ? { name: others.length === 1 ? formatPlayerLabel(others[0]) : `${others.length} players`, detail: others.length === 1 ? rating(others[0]) : undefined }
        : undefined,
    });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.status, game?.players?.length, gameId, isPlayer]);

  useEffect(() => {
    if (game?.status === 'in_progress') completedOnLoadRef.current = false;
  }, [game?.status]);

  // ── Rounds, rematch, votes ──
  const handleNextRound = useCallback(async () => {
    const g = gameRefLatest.current;
    if (!gameId || isBusy || !db || !userId || !g) return;
    setIsBusy(true);
    try {
      const votes = g.nextRoundVotes ?? [];
      const total = g.players?.length ?? 0;
      if (g.gameType === 'solo' || total < 2) {
        await advanceGameRound(gameId, g.winnerId || null, g.matchState?.currentRound ?? 1);
        return;
      }
      if (!votes.includes(userId)) {
        await updateDoc(doc(db, 'games', gameId), { nextRoundVotes: arrayUnion(userId) });
        if (votes.length + 1 >= total) await advanceGameRound(gameId, g.winnerId || null, g.matchState?.currentRound ?? 1);
      }
    } catch (e) {
      console.error('Failed to vote next round', e);
      toast({ variant: 'destructive', title: "Couldn't register your vote", description: 'Try again in a moment.' });
    } finally {
      setIsBusy(false);
    }
  }, [db, gameId, isBusy, toast, userId]);

  useEffect(() => {
    if (!game || !gameId || !userId || game.status !== 'completed' || game.gameType === 'solo') return;
    const total = game.players.length;
    if ((game.nextRoundVotes ?? []).length >= total && total > 1 && [...game.players].sort()[0] === userId) {
      void advanceGameRound(gameId, game.winnerId || null, game.matchState?.currentRound ?? 1).catch((e) =>
        console.error('Failed to auto-advance round', e)
      );
    }
  }, [game, gameId, userId]);

  useEffect(() => {
    if (game?.rematchGameId) router.push(`/lobby/${game.rematchGameId}`);
  }, [game?.rematchGameId, router]);

  // Finalise a match whose deciding round just ended.
  useEffect(() => {
    if (!game?.matchState || game.matchState.isMatchOver || isBusy) return;
    if (game.status !== 'completed') return;
    const projected = game.winnerId ? (game.matchState.scores[game.winnerId] ?? 0) + 1 : 0;
    const decisive = roundsSetting === 1 || (game.winnerId && projected >= game.matchState.maxWins) || game.matchState.currentRound >= roundsSetting;
    if (!decisive) return;
    const t = window.setTimeout(() => void handleNextRound(), 1500);
    return () => window.clearTimeout(t);
  }, [game, handleNextRound, isBusy, roundsSetting]);

  const handleRematch = useCallback(async () => {
    const g = gameRefLatest.current;
    if (!userId || !g || !db) return;
    try {
      const votes = g.rematchVotes ?? [];
      if (votes.includes(userId)) return;
      if (g.gameType !== 'solo' && g.players.length >= 2) {
        await updateDoc(doc(db, 'games', g.id!), { rematchVotes: arrayUnion(userId) });
        if (votes.length + 1 < g.players.length) return;
      }
      const authToken = await user?.getIdToken?.();
      if (!authToken) throw new Error('Missing auth token');
      const newGameId = await createGame(
        {
          creatorId: userId,
          gameType: g.gameType,
          multiplayerMode: g.multiplayerMode,
          wordLength: g.wordLength,
          matchTime: g.matchTime,
          turnTime: g.turnTime ?? 'unlimited',
          roundsSetting: g.roundsSetting,
        },
        firebaseConfig,
        authToken
      );
      if (!newGameId) throw new Error('Failed to create rematch');
      if (g.gameType !== 'solo') await updateDoc(doc(db, 'games', g.id!), { rematchGameId: newGameId });
      else router.push(`/game/${newGameId}`);
    } catch (e) {
      console.error('Failed to start rematch', e);
      toast({ variant: 'destructive', title: "Couldn't start a rematch", description: 'Try again in a moment.' });
    }
  }, [db, router, toast, user, userId]);

  const handleSurrenderTimeout = useCallback(async () => {
    const g = gameRefLatest.current;
    if (!g || !userId) return;
    const opponentId = g.players.find((p) => p !== userId);
    if (opponentId) await advanceGameRound(gameId, opponentId, g.matchState?.currentRound ?? 1);
  }, [gameId, userId]);

  const handleVoteCancel = useCallback(async () => {
    if (!gameId || !user) return;
    try {
      await toggleEndVote(gameId, await user.getIdToken());
    } catch (e) {
      console.error('Failed to vote cancel', e);
      toast({ variant: 'destructive', title: "Couldn't send your vote" });
    }
  }, [gameId, toast, user]);

  const handleSurrenderMatch = useCallback(async () => {
    if (!gameId || !user) return;
    try {
      await surrenderMatch(gameId, await user.getIdToken());
      setIsEndMatchDialogOpen(false);
    } catch (e) {
      console.error('Failed to surrender', e);
      toast({ variant: 'destructive', title: "Couldn't concede the match" });
    }
  }, [gameId, toast, user]);

  const handleSoloEnd = useCallback(async () => {
    if (!db || !gameId || !userId) return;
    givingUpRef.current = true;
    forgetActiveGame(gameId);
    try {
      await updateDoc(doc(db, 'games', gameId), {
        status: 'completed',
        completionMessage: 'Gave up',
        completedAt: new Date().toISOString(),
        endedBy: userId,
        winnerId: null,
        lobbyClosesAt: null,
        activePlayers: arrayRemove(userId),
      });
    } catch (e) {
      givingUpRef.current = false;
      console.warn('Failed to end solo game', e);
    }
  }, [db, gameId, userId]);

  const handleBackArrow = useCallback(() => {
    if (game?.status === 'in_progress' && isPlayer) {
      if (game.gameType === 'solo') setLeaveSoloOpen(true);
      else setLeaveMpOpen(true);
      return;
    }
    router.push('/');
  }, [game?.gameType, game?.status, isPlayer, router]);

  const handleSoloComeBack = useCallback(async () => {
    if (leavingSolo) return;
    setLeavingSolo(true);
    if (db && gameId && userId) {
      try {
        const gameDoc = doc(db, 'games', gameId);
        await runWithFirestoreRetry(() =>
          runTransaction(db, async (tx) => {
            const snap = await tx.get(gameDoc);
            if (!snap.exists()) return;
            const data = snap.data() as GameDocument;
            const filtered = (data.activePlayers ?? []).filter((id) => id && id !== userId);
            const patch: Partial<GameDocument> & Record<string, unknown> = { activePlayers: filtered };
            if (filtered.length === 0 && data.status === 'in_progress') {
              patch.lobbyClosesAt = addMinutesIso(new Date().toISOString(), ABSENCE_GRACE_MINUTES);
            }
            tx.update(gameDoc, patch);
          })
        );
      } catch {
        /* unregister on unmount still runs as fallback */
      }
    }
    setLeaveSoloOpen(false);
    router.push('/');
  }, [db, gameId, leavingSolo, router, userId]);

  const handleSoloGiveUpAndLeave = useCallback(async () => {
    if (leavingSolo) return;
    setLeavingSolo(true);
    await handleSoloEnd();
    setLeaveSoloOpen(false);
    router.push('/');
  }, [handleSoloEnd, leavingSolo, router]);

  useEffect(() => {
    const count = game?.endVotes?.length ?? 0;
    if (count > previousVoteCountRef.current && count > 0 && !isEndMatchDialogOpen) setShowVoteAnnouncement(true);
    previousVoteCountRef.current = count;
  }, [game?.endVotes, isEndMatchDialogOpen]);

  useEffect(() => {
    if (game?.status === 'completed') {
      setIsEndMatchDialogOpen(false);
      setShowVoteAnnouncement(false);
    }
  }, [game?.status]);

  // Bonus + tiebreaker announcements at the start of a round.
  useEffect(() => {
    const bonus = game?.matchState?.roundBonus;
    if (bonus && currentRound !== lastBonusRoundRef.current && (game?.guesses?.length ?? 0) === 0) {
      lastBonusRoundRef.current = currentRound;
      setShowBonusPopup(true);
    }
  }, [currentRound, game?.guesses?.length, game?.matchState?.roundBonus]);

  useEffect(() => {
    if (!game?.matchState || !isPvp || tiebreakerShownRef.current) return;
    if (currentRound !== roundsSetting || roundsSetting <= 1 || (game.guesses?.length ?? 0) > 0) return;
    const me = userId ?? '';
    const other = game.players.find((p) => p !== me) ?? '';
    if ((game.matchState.scores[me] || 0) === (game.matchState.scores[other] || 0)) {
      tiebreakerShownRef.current = true;
      setShowTiebreaker(true);
    }
  }, [currentRound, game, isPvp, roundsSetting, userId]);

  // ── Timers: one tick source, state only changes when the visible text does ──
  const [clock, setClock] = useState<{ round: string | null; turn: Record<string, string> }>({ round: null, turn: {} });
  const roundTimeoutFiredRef = useRef(false);
  const turnTimeoutFiredRef = useRef(false);

  useEffect(() => {
    turnTimeoutFiredRef.current = false;
  }, [game?.currentTurnPlayerId]);
  useEffect(() => {
    roundTimeoutFiredRef.current = false;
  }, [currentRound]);

  useEffect(() => {
    if (!game || game.status !== 'in_progress') {
      setClock((c) => (c.round === null && !Object.keys(c.turn).length ? c : { round: null, turn: {} }));
      return;
    }
    const roundLimit = game.roundTimeLimit || matchMinutesFromSetting(game.matchTime);
    const roundDeadline = game.roundDeadline ? new Date(game.roundDeadline).getTime() : null;
    const tick = () => {
      const now = Date.now();
      let round: string | null = null;
      if (roundDeadline) {
        const left = roundDeadline - now;
        round = formatClock(left);
        if (left <= 0 && !roundTimeoutFiredRef.current) {
          roundTimeoutFiredRef.current = true;
          if (game.creatorId === userId) {
            void advanceGameRound(gameId, null, game.matchState?.currentRound ?? 1).catch(console.error);
          }
        }
      } else if (roundLimit) {
        round = `${roundLimit}:00`;
      }
      const turn: Record<string, string> = {};
      if (game.playerTimers) {
        const onlineNow = new Set(realtimePlayers.filter((p) => p.online).map((p) => p.userId));
        const started = game.turnStartedAt ? new Date(game.turnStartedAt).getTime() : now;
        Object.entries(game.playerTimers).forEach(([pid, bank]) => {
          if (typeof bank !== 'number') return;
          const remaining = game.currentTurnPlayerId === pid && game.turnStartedAt ? bank * 1000 - (now - started) : bank * 1000;
          turn[pid] = formatClock(remaining);
          const isActiveExpired = remaining <= 0 && game.currentTurnPlayerId === pid && !turnTimeoutFiredRef.current;
          const canSettleTimeout = pid === userId || (!presenceLoading && !onlineNow.has(pid));
          if (isActiveExpired && canSettleTimeout) {
            turnTimeoutFiredRef.current = true;
            if (pid === userId) {
              void handleSurrenderTimeout();
            } else {
              void advanceGameRound(gameId, userId ?? null, game.matchState?.currentRound ?? 1).catch(() => {
                turnTimeoutFiredRef.current = false;
              });
            }
          }
        });
      }
      setClock((prev) => {
        const same = prev.round === round && JSON.stringify(prev.turn) === JSON.stringify(turn);
        return same ? prev : { round, turn };
      });
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [game, gameId, handleSurrenderTimeout, presenceLoading, realtimePlayers, userId]);

  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/lobby/${gameId}`);
      toast({ title: 'Invite link copied' });
    } catch {
      toast({ variant: 'destructive', title: "Couldn't copy the link" });
    }
  }, [gameId, toast]);

  // ── Chat ──
  const chatParticipantCount = (game?.players ?? []).filter(Boolean).length;
  const chatDockContext = useMemo<ChatContextDescriptor>(
    () => ({ scope: 'game', gameId, gameName: `Match ${gameId.slice(0, 4)}` }),
    [gameId]
  );
  const chatParticipants = useMemo(
    () =>
      (game?.players ?? [])
        .filter(Boolean)
        .slice(0, 2)
        .map((id) => ({ id, displayName: formatPlayerLabel(id), photoURL: id === userId ? profile?.photoURL ?? null : null, isSelf: id === userId })),
    [formatPlayerLabel, game?.players, profile?.photoURL, userId]
  );

  // ── Render ──
  // Head-to-head: count a finished two-player match once (the server ignores repeats).
  const pairPosted = useRef(false);
  useEffect(() => {
    if (pairPosted.current || !game || game.status !== 'completed') return;
    if (game.gameType !== 'multiplayer' || (game.players?.length ?? 0) !== 2 || !isPlayer) return;
    pairPosted.current = true;
    void socialPost('/api/pairs/classic', { gameId }).catch(() => undefined);
  }, [game, isPlayer, gameId]);

  // Corner dock: the settings button opens this game's sheet while the board is up.
  const dockGame = useMemo(
    () =>
      game
        ? {
            title: game.gameType === 'solo' ? 'Solo' : isCoopMode ? 'Co-op' : game.ranked ? 'Ranked' : 'Versus',
            rules: [
              `Find the ${game.wordLength}-letter word in ${game.maxAttempts ?? 6} tries.`,
              'Green: right letter, right spot. Yellow: in the word, wrong spot.',
              ...(game.gameType === 'multiplayer'
                ? [isCoopMode ? 'Take turns on one shared board.' : 'Take turns; whoever finds it first wins the round.']
                : []),
            ],
            leaveLabel: game.gameType === 'solo' ? 'Give up' : 'End match',
            helpId: game.gameType === 'solo' ? ('solo' as const) : ('multiplayer' as const),
            onLeave:
              isPlayer && game.status === 'in_progress'
                ? () => (game.gameType === 'solo' ? void handleSoloEnd() : setIsEndMatchDialogOpen(true))
                : () => router.push('/'),
          }
        : null,
    [game, isCoopMode, isPlayer, handleSoloEnd, router]
  );
  useGameDock(dockGame);

  if (loading) {
    return (
      <div className="grid min-h-[100dvh] place-items-center">
        <div className="flex flex-col items-center gap-4">
          <div className="flex gap-1.5">
            {'WORDS'.split('').map((l, i) => (
              <span key={i} className="tile h-10 w-10 text-xl animate-press-in" data-state={i % 2 ? 'present' : 'correct'} style={{ '--d': `${i * 90}ms` } as CSSProperties}>
                {l}
              </span>
            ))}
          </div>
          <p className="kicker">Loading…</p>
        </div>
      </div>
    );
  }
  if (!game) return null;

  const scores = game.matchState?.scores ?? {};
  const onlineIds = new Set(realtimePlayers.filter((p) => p.online).map((p) => p.userId));
  const focusedIds = new Set(realtimePlayers.filter((p) => p.online && p.focused).map((p) => p.userId));
  const players = game.players ?? [];
  const otherPeerId = isMultiplayer ? players.find((p) => p !== userId) ?? null : null;
  const isComplete = game.status === 'completed';
  const coopWin = Boolean(isComplete && isCoopMode && game.winnerId);
  const effectiveWinner = game.matchState?.matchWinnerId ?? game.winnerId;
  const matchOver = Boolean(game.matchState?.isMatchOver || !isMultiRound);
  const didWin = Boolean(isComplete && ((effectiveWinner && effectiveWinner === userId) || (coopWin && isPlayer)));
  const isMatchDraw = isComplete && game.gameType === 'multiplayer' && !isCoopMode && !effectiveWinner;

  const ModeIcon = game.gameType === 'solo' ? Crown : isCoopMode ? Handshake : Swords;
  const modeLabel = game.gameType === 'solo' ? 'Solo' : isCoopMode ? 'Co-op' : 'Versus';
  const attemptsLeft = Math.max(0, game.maxAttempts - displayGuesses.length);

  const turnName = activeTurnPlayerId ? formatPlayerLabel(activeTurnPlayerId) : null;
  const statusNode = (() => {
    if (isComplete) return <span className="text-ink-soft">Round over</span>;
    if (!isMultiplayerGame) {
      return (
        <span className="numeral text-base">
          {attemptsLeft} <span className="font-body text-sm font-medium text-ink-soft">{attemptsLeft === 1 ? 'try left' : 'tries left'}</span>
        </span>
      );
    }
    if (!hasLockedTurn) return <span className="text-ink-soft">{players.length < 2 ? 'Waiting for a player…' : 'Coin toss…'}</span>;
    if (isMyTurn) {
      return (
        <span className="inline-flex items-center gap-1.5 text-pink">
          <span className="live-dot !bg-pink" /> Your turn
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-cobalt">
        <span className="live-dot !bg-cobalt" /> {peer ? `${turnName} is typing` : `${turnName}'s turn`}
      </span>
    );
  })();

  const resultHeadline = (() => {
    if (isMultiRound && game.matchState) {
      if (game.matchState.isMatchOver || matchOver) {
        if (!effectiveWinner) return 'Draw';
        return effectiveWinner === userId ? 'You win the match' : `${formatPlayerLabel(effectiveWinner)} wins the match`;
      }
      if (game.winnerId) return game.winnerId === userId ? `Round ${currentRound}: you` : `Round ${currentRound}: ${formatPlayerLabel(game.winnerId)}`;
      return `Round ${currentRound}: draw`;
    }
    if (isCoopMode && game.winnerId) return 'Solved';
    if (game.winnerId) return game.winnerId === userId ? 'You win' : `${formatPlayerLabel(game.winnerId)} wins`;
    if (game.gameType === 'solo') return 'Not this time';
    return isMatchDraw ? 'Draw' : 'Unsolved';
  })();
  const resultKicker = didWin ? 'Win' : isMatchDraw ? 'Draw' : 'Loss';
  const resultDeck =
    (eloDelta != null ? `Rating ${eloDelta >= 0 ? '+' : '−'}${Math.abs(eloDelta)}` : null) ??
    game.completionMessage ??
    (didWin
      ? isCoopMode
        ? `With ${describeNameGroup(otherPlayerNames, 'teammates') ?? 'your team'}`
        : ''
      : '');

  return (
    <>
      <div
        className="mx-auto flex w-full max-w-[34rem] flex-col"
        style={{ height: 'var(--app-h, 100dvh)' }}
      >
        <GameBanner
          title="WordMates"
          onBack={handleBackArrow}
          mode={{ icon: ModeIcon, label: modeLabel, detail: null }}
          round={isMultiRound ? { current: currentRound, total: roundsSetting } : null}
          clock={clock.round}
          extra={
            isMultiplayer ? (
              <button
                type="button"
                onClick={handleCopyLink}
                className="grid h-8 w-8 place-items-center rounded-md text-ink hover:bg-ink/[0.06]"
                aria-label="Copy invite link"
              >
                <Link2 className="h-[18px] w-[18px]" />
              </button>
            ) : isPlayer && game.status === 'in_progress' ? (
              <GiveUpButton onGiveUp={() => void handleSoloEnd()} />
            ) : null
          }
          together={isCoopMode}
          players={
            isMultiplayer
              ? (userId && players.includes(userId) ? [userId, ...players.filter((p) => p !== userId)] : players).map((pid) => ({
                  id: pid,
                  uid: pid,
                  label: formatPlayerLabel(pid),
                  name:
                    players.length === 2 ? (
                      <PlayerName uid={pid} name={formatPlayerLabel(pid)} className="decoration-1" />
                    ) : pid === userId ? (
                      'You'
                    ) : (
                      <PlayerName uid={pid} name={formatPlayerLabel(pid)} className="decoration-1" />
                    ),
                  here: pid === userId ? true : presenceLoading ? undefined : onlineIds.has(pid),
                  focused: pid === userId ? true : presenceLoading ? undefined : focusedIds.has(pid),
                  active: activeTurnPlayerId === pid && game.status === 'in_progress',
                  score: isMultiRound ? scores[pid] ?? 0 : undefined,
                  clock: clock.turn[pid],
                }))
              : undefined
          }
          watching={spectatorIds.length}
        >
          <MatchStatusBar
            connected={presenceConnected}
            peerName={
              otherPeerId && game.status === 'in_progress' && !missingPlayerNames.length
                ? formatPlayerLabel(otherPeerId)
                : null
            }
            peerHere={otherPeerId && !presenceLoading ? onlineIds.has(otherPeerId) : undefined}
            peerFocused={otherPeerId && !presenceLoading ? focusedIds.has(otherPeerId) : undefined}
            className="mb-1"
          />
          {missingPlayerNames.length > 0 && (
            <div className="mb-1 flex items-center gap-2 rounded-md border-[1.5px] border-tomato bg-tomato/10 px-3 py-1.5 text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 text-tomato" />
              <span className="min-w-0 flex-1 truncate">
                Waiting for {missingPlayerNames.join(', ')} to reconnect
              </span>
              {disconnectCountdown !== null && <span className="numeral shrink-0">{disconnectCountdown}s</span>}
            </div>
          )}
        </GameBanner>

        <PlayArea
          wordLength={game.wordLength}
          maxAttempts={game.maxAttempts}
          guesses={displayGuesses}
          canType={canInteract}
          roundKey={`${currentRound}`}
          hint={hint}
          peer={peer}
          winRow={winRow}
          onSubmit={handleSubmit}
          onTypingChange={isMultiplayer ? handleTypingChange : undefined}
          status={statusNode}
          fxMode={fxMode}
        />
      </div>

      {/* Result sheet */}
      {showResult && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/35 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="result-headline">
          <div className="relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-xl border-[1.5px] border-ink bg-card shadow-print sm:rounded-xl animate-press-in">
          <PrintScroll contentClassName="px-5 pb-safe pt-5">
            <div className="flex items-center justify-between">
              <span className="kicker">{resultKicker}</span>
              {isMultiRound && game.matchState && (
                <span className="numeral text-lg">
                  {scores[userId ?? ''] ?? 0}
                  <span className="mx-1 text-ink-soft">–</span>
                  {scores[players.find((p) => p !== userId) ?? ''] ?? 0}
                </span>
              )}
            </div>
            <div className="rule-thick mt-2" />
            <div className="mt-3 text-center">
              <ResultStamp
                outcome={didWin ? 'win' : isMatchDraw ? 'draw' : 'loss'}
                label={resultHeadline}
                size="md"
              />
            </div>
            <h2 id="result-headline" className="sr-only">
              {resultHeadline}
            </h2>
            {resultDeck && <p className="mt-2 text-center text-[0.95rem] text-ink-soft">{resultDeck}</p>}

            <div className="mt-5 flex justify-center gap-1.5">
              {game.solution.split('').map((ch, i) => (
                <span
                  key={i}
                  className="tile aspect-square w-12 min-w-0 text-2xl animate-press-in"
                  data-state={didWin ? 'correct' : 'present'}
                  style={{ '--d': `${120 + i * 70}ms`, '--tilt': `${(i % 2 ? 1 : -1) * 2}deg` } as CSSProperties}
                >
                  {ch}
                </span>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 pb-4 [&_button]:min-h-12 [&_button]:whitespace-normal [&_button]:px-2 [&_button]:leading-tight">
              {game.matchState && !game.matchState.isMatchOver && isMultiRound ? (
                (() => {
                  const projected = game.winnerId ? (scores[game.winnerId] ?? 0) + 1 : 0;
                  const decisive = (game.winnerId && projected >= game.matchState.maxWins) || currentRound >= roundsSetting;
                  if (decisive) {
                    return (
                      <Button disabled variant="outline" className="col-span-2">
                        Tallying the match…
                      </Button>
                    );
                  }
                  const voted = game.nextRoundVotes?.includes(userId ?? '');
                  return (
                    <>
                      <Button onClick={handleNextRound} disabled={voted || isBusy}>
                        <Swords /> {voted ? `Ready ${game.nextRoundVotes?.length}/${players.length}` : 'Next round'}
                      </Button>
                      <Button variant="outline" onClick={() => router.push('/')}>
                        <DoorOpen /> Leave
                      </Button>
                    </>
                  );
                })()
              ) : (
                <>
                  <Button onClick={handleRematch} disabled={game.rematchVotes?.includes(userId ?? '')}>
                    <RefreshCcw />
                    {game.rematchVotes?.includes(userId ?? '') ? `Waiting ${game.rematchVotes.length}/${players.length}` : 'Play again'}
                  </Button>
                  <Button variant="outline" onClick={() => router.push('/')}>
                    <Home /> Front page
                  </Button>
                </>
              )}
            </div>
            {game.gameType !== 'solo' && (game.activePlayers?.length ?? 0) < players.length && (game.nextRoundVotes?.includes(userId ?? '') || game.rematchVotes?.includes(userId ?? '')) && (
              <p className="-mt-2 pb-4 text-center text-sm text-tomato">Your opponent may have left the table.</p>
            )}
            <div className="pb-4">
              <DictionaryDefinition word={game.solution.toUpperCase()} isWinState={didWin} />
            </div>

          </PrintScroll>
          </div>
        </div>
      )}

      {/* End match */}
      <LeaveSoloDialog
        open={leaveSoloOpen}
        onOpenChange={setLeaveSoloOpen}
        onComeBack={() => void handleSoloComeBack()}
        onGiveUp={() => void handleSoloGiveUpAndLeave()}
        busy={leavingSolo}
        hasClock={Boolean(game.matchDeadline)}
      />

      <LeaveMatchDialog
        open={leaveMpOpen}
        onOpenChange={setLeaveMpOpen}
        mode="step-away-or-forfeit"
        title="Leave this match?"
        description="Step away briefly (60s to return before disconnect settles), or resign this match right now."
        stepAwayLabel="Step away (60s to return)"
        forfeitLabel="Resign match"
        onStepAway={() => {
          setLeaveMpOpen(false);
          router.push('/');
        }}
        onForfeit={() => {
          setLeaveMpOpen(false);
          void handleSurrenderMatch().then(() => router.push('/'));
        }}
      />

      <Dialog open={isEndMatchDialogOpen} onOpenChange={setIsEndMatchDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>End this match?</DialogTitle>
            <DialogDescription>Concede now, or ask everyone to call it a draw.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="sheet-flat p-4">
              <p className="font-display text-lg font-bold">Concede</p>
              <p className="mb-3 text-sm text-ink-soft">The match goes to your opponent right away.</p>
              <Button variant="destructive" className="w-full" onClick={handleSurrenderMatch}>
                <Flag /> Concede match
              </Button>
            </div>
            <div className="sheet-flat p-4">
              <div className="flex items-baseline justify-between">
                <p className="font-display text-lg font-bold">Call it a draw</p>
                <span className="numeral text-sm">
                  {game.endVotes?.length ?? 0}/{game.activePlayers?.length ?? 0}
                </span>
              </div>
              <p className="mb-3 text-sm text-ink-soft">Everyone has to agree. Nobody wins.</p>
              <Button variant={game.endVotes?.includes(userId ?? '') ? 'outline' : 'secondary'} className="w-full" onClick={handleVoteCancel}>
                <Handshake /> {game.endVotes?.includes(userId ?? '') ? 'Take back my vote' : 'Vote for a draw'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Draw proposal notice */}
      {showVoteAnnouncement && !isEndMatchDialogOpen && game.status === 'in_progress' && (
        <div className="fixed inset-x-3 top-3 z-50 mx-auto max-w-sm sheet p-4 animate-press-in pt-safe">
          <p className="font-display text-lg font-bold">Someone proposed a draw</p>
          <p className="text-sm text-ink-soft">
            {game.endVotes?.length ?? 0} of {game.activePlayers?.length ?? 0} votes so far.
          </p>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setShowVoteAnnouncement(false)}>
              Keep playing
            </Button>
            <Button
              className="flex-1"
              onClick={() => {
                setShowVoteAnnouncement(false);
                setIsEndMatchDialogOpen(true);
              }}
            >
              See vote
            </Button>
          </div>
        </div>
      )}

      {/* Winner's perk */}
      {showBonusPopup && game.matchState?.roundBonus && game.status === 'in_progress' && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/35 px-4" onClick={() => setShowBonusPopup(false)}>
          <div className="w-full max-w-sm sheet sheet-pop p-6 text-center animate-press-in" onClick={(e) => e.stopPropagation()}>
            <span className="kicker">Round {currentRound}</span>
            <h3 className="mt-1 text-3xl font-black">
              {game.matchState.roundBonus.beneficiaryId === userId ? 'Bonus letter' : 'Opponent has a bonus letter'}
            </h3>
            <p className="mt-2 text-ink-soft">
              {game.matchState.roundBonus.beneficiaryId === userId
                ? 'For winning the last round. Keep it or swap it.'
                : 'You go first.'}
            </p>
            {game.matchState.roundBonus.beneficiaryId === userId && (
              <div className="mt-4 flex justify-center gap-1.5">
                {Array.from({ length: game.wordLength }, (_, i) => (
                  <span key={i} className="tile h-10 w-10 text-xl" data-hint={i === game.matchState!.roundBonus!.revealedLetterIndex ? 'true' : undefined}>
                    {i === game.matchState!.roundBonus!.revealedLetterIndex ? game.matchState!.roundBonus!.revealedLetter : ''}
                  </span>
                ))}
              </div>
            )}
            <Button className="mt-5 w-full" onClick={() => setShowBonusPopup(false)}>
              Let&apos;s go
            </Button>
          </div>
        </div>
      )}

      {/* Tiebreaker */}
      {showTiebreaker && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/40 px-4" onClick={() => setShowTiebreaker(false)}>
          <div className="w-full max-w-sm overflow-hidden rounded-xl border-[1.5px] border-ink halftone-pink p-6 text-center shadow-print animate-press-in">
            <span className="stamp bg-paper-raised text-lg text-ink animate-stamp-in">Extra!</span>
            <h3 className="masthead mt-4 text-6xl text-ink" style={{ textShadow: '3px 3px 0 hsl(var(--paper-raised))' }}>
              Tiebreaker
            </h3>
            <p className="mt-3 font-display text-xl font-bold italic text-ink">Final round. Winner takes the match.</p>
            <Button variant="outline" className="mt-6 w-full" onClick={() => setShowTiebreaker(false)}>
              Bring it on
            </Button>
          </div>
        </div>
      )}

      {chatParticipantCount >= 2 && (
        <ChatDock
          context={chatDockContext}
          availability={chatAvailability}
          participantCount={chatParticipantCount}
          participants={chatParticipants}
          unreadCount={0}
          onComposerFocusChange={setChatComposerFocused}
        />
      )}
    </>
  );
}
