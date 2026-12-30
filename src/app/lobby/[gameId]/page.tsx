'use client';

import { ProfileFrame } from '@/components/profile-frame';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Crown, Handshake, Lock, LogOut, Swords, Unlock, WifiOff } from 'lucide-react';
import { arrayRemove, arrayUnion, deleteDoc, doc, onSnapshot, runTransaction, updateDoc } from 'firebase/firestore';

import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { notifyLobbyJoinedAction } from '@/lib/actions/notifications';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { PageBar } from '@/components/page-bar';
import { useGameDock } from '@/components/dock/corner-dock';
import { MatchStatusBar } from '@/components/game/match-status-bar';
import { cn, NO_AUTOFILL } from '@/lib/utils';
import { usePlayerNames } from '@/hooks/use-player-names';
import type { GameDocument } from '@/types/game';
import { hashToHex } from '@/lib/hash-client';
import { readLobbyAccess, rememberLobbyAccess } from '@/lib/lobby-access';
import { readLobbyPasscode, rememberLobbyPasscode } from '@/lib/lobby-passcode';
import { isGuestProfile } from '@/types/user';
import { runWithFirestoreRetry } from '@/lib/firestore-retry';
import { useGamePresence } from '@/hooks/use-game-presence';
import { forgetActiveGame, useActiveGameMarker } from '@/lib/active-game';
import { LobbyInviteBar } from '@/components/play/lobby-invite-bar';

const LOBBY_GRACE_MINUTES = 2;
const WAITING_FOR_PLAYER_MINUTES = 10;
const MATCH_HARD_STOP_MINUTES = 30;

const addMinutesIso = (iso: string, minutes: number | null) => {
  if (!minutes) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getTime() + minutes * 60 * 1000).toISOString();
};

const parseMinutesSetting = (value?: string | null) => {
  if (!value || value === 'unlimited') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseSecondsSetting = (value?: string | null) => {
  if (!value || value === 'unlimited') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatDuration = (deadline: string | null, now: number) => {
  if (!deadline) return null;
  const target = new Date(deadline).getTime();
  if (Number.isNaN(target)) return null;
  const diff = Math.max(0, target - now);
  const totalSeconds = Math.floor(diff / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const formatMatchSettingLabel = (value?: string | null) => {
  const parsed = parseMinutesSetting(value);
  if (parsed === null) return '∞';
  return `${parsed} min`;
};

const formatTurnSettingLabel = (value?: string | null) => {
  const parsed = parseSecondsSetting(value);
  if (parsed === null) return '∞';
  if (parsed >= 60) {
    const minutes = Math.floor(parsed / 60);
    const seconds = parsed % 60;
    if (!seconds) return `${minutes} min`;
    return `${minutes}m ${seconds}s`;
  }
  return `${parsed}s`;
};

const abbreviateId = (value: string) => {
  if (value.length <= 8) return value;
  return `${value.slice(0, 4)}…${value.slice(-3)}`;
};

const rotateOrderToPlayer = (order: string[], firstPlayerId: string | null) => {
  if (!order.length || !firstPlayerId) return order;
  const index = order.indexOf(firstPlayerId);
  if (index <= 0) return order;
  return [...order.slice(index), ...order.slice(0, index)];
};

const pickRandomPlayerId = (players: string[]) => {
  if (!players.length) return null;
  const index = Math.floor(Math.random() * players.length);
  return players[index] ?? null;
};

const modeOf = (game: GameDocument | null) => {
  if (game?.ranked) return { label: 'Ranked table', Icon: Crown };
  if (!game || game.gameType !== 'multiplayer') return { label: 'Solo table', Icon: Crown };
  if (game.multiplayerMode === 'co-op') return { label: 'Co-op table', Icon: Handshake };
  return { label: 'Head-to-head table', Icon: Swords };
};

const LoadingState = () => (
  <div className="grid min-h-[100dvh] place-items-center px-6">
    <div className="flex flex-col items-center gap-4">
      <p className="masthead text-5xl">The Lobby</p>
      <Skeleton className="h-4 w-48" />
      <p className="kicker text-lg">Loading…</p>
    </div>
  </div>
);

export default function LobbyPage() {
  const params = useParams();
  const router = useRouter();
  const { db, userId, user, profile } = useFirebase();
  const { playSound, playCue } = useSound();
  const { resolvedTheme } = useTheme();
  const { toast } = useToast();
  const gameId = params?.gameId as string;
  const { activePlayers: realtimePlayers, connected: presenceConnected } = useGamePresence(gameId);

  const [game, setGame] = useState<GameDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLeaving, setIsLeaving] = useState(false);
  const leavingRef = useRef(false);
  useActiveGameMarker(
    !isLeaving && game && userId && game.players?.includes(userId) ? { kind: 'game', id: gameId, label: game.ranked ? 'a ranked lobby' : game.multiplayerMode === 'co-op' ? 'a co-op lobby' : 'your lobby' } : null,
    game?.status === 'completed'
  );
  const [now, setNow] = useState(() => Date.now());
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [isVerifyingPasscode, setIsVerifyingPasscode] = useState(false);
  const [cachedAccessHash, setCachedAccessHash] = useState<string | null>(null);
  const [rememberedPasscode, setRememberedPasscode] = useState<string | null>(null);
  const lobbyCloseAlertedRef = useRef(false);
  const inactivityAlertedRef = useRef(false);
  const closingSoonWarnedRef = useRef(false);

  const isDarkTheme = resolvedTheme === 'dark';
  const guest = profile ? isGuestProfile(profile) : false;
  const signedIn = Boolean(user);

  // A private table's link carries its code, so whoever gets it walks straight in.
  const inviteLink = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const base = `${window.location.origin}/lobby/${gameId}`;
    return rememberedPasscode ? `${base}?passcode=${encodeURIComponent(rememberedPasscode)}` : base;
  }, [gameId, rememberedPasscode]);


  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setCachedAccessHash(readLobbyAccess(gameId));
    setRememberedPasscode(readLobbyPasscode(gameId));
  }, [gameId]);

  const isLobbyPlayer = Boolean(userId && game?.players?.includes(userId));

  useEffect(() => {
    if (!db || !gameId || !userId || !profile?.username) return;
    if (!isLobbyPlayer) return;
    if (game?.playerAliases?.[userId] === profile.username) return;
    const gameRef = doc(db, 'games', gameId);
    void updateDoc(gameRef, { [`playerAliases.${userId}`]: profile.username });
  }, [db, game?.playerAliases, gameId, isLobbyPlayer, profile?.username, userId]);

  useEffect(() => {
    if (!game || !game.passcodeHash) return;
    const isPrivateLobby = (game.visibility ?? 'public') === 'private';
    if (!isPrivateLobby || !(game.hasPasscode ?? false)) return;
    if (!isLobbyPlayer) return;
    if (cachedAccessHash === game.passcodeHash) return;
    rememberLobbyAccess(gameId, game.passcodeHash);
    setCachedAccessHash(game.passcodeHash);
  }, [cachedAccessHash, game, gameId, isLobbyPlayer]);

  useEffect(() => {
    if (!db || !userId || !gameId || !isLobbyPlayer) return;
    const gameRef = doc(db, 'games', gameId);

    const registerPresence = async () => {
      try {
        await runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(gameRef);
          if (!snapshot.exists()) return;
          const data = snapshot.data() as GameDocument;
          const activePlayers = new Set(data.activePlayers ?? []);
          activePlayers.add(userId);
          const nowIso = new Date().toISOString();
          const waitingForOpponent = (data.status ?? 'waiting') === 'waiting' && (data.players?.length ?? 0) < 2;
          const updatePayload: Partial<GameDocument> & Record<string, unknown> = {
            activePlayers: Array.from(activePlayers),
            lastActivityAt: nowIso,
            lobbyClosesAt: null,
            inactivityClosesAt: waitingForOpponent ? addMinutesIso(nowIso, WAITING_FOR_PLAYER_MINUTES) : null,
          };
          transaction.update(gameRef, updatePayload);
        });
      } catch (error) {
        console.error('Failed to register lobby presence', error);
      }
    };

    const unregisterPresence = async () => {
      if (leavingRef.current) return;
      try {
        await runTransaction(db, async (transaction) => {
          const snapshot = await transaction.get(gameRef);
          if (!snapshot.exists()) return;
          const data = snapshot.data() as GameDocument;
          const filtered = (data.activePlayers ?? []).filter((id) => id !== userId);
          const playerCount = data.players?.length ?? 0;
          const waitingForOpponent = (data.status ?? 'waiting') === 'waiting' && playerCount > 0 && playerCount < 2;
          const updatePayload: Partial<GameDocument> & Record<string, unknown> = {
            activePlayers: filtered,
            inactivityClosesAt: waitingForOpponent ? addMinutesIso(new Date().toISOString(), WAITING_FOR_PLAYER_MINUTES) : null,
          };
          if (!filtered.length) {
            const nowIso = new Date().toISOString();
            updatePayload.lobbyClosesAt = addMinutesIso(nowIso, LOBBY_GRACE_MINUTES);
          }
          transaction.update(gameRef, updatePayload);
        });
      } catch (error) {
        console.error('Failed to unregister lobby presence', error);
      }
    };

    void registerPresence();

    const handleBeforeUnload = () => {
      void unregisterPresence();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      void unregisterPresence();
    };
  }, [db, gameId, userId, isLobbyPlayer]);

  useEffect(() => {
    if (!gameId || !db) return;
    const gameRef = doc(db, 'games', gameId);

    const unsubscribe = onSnapshot(
      gameRef,
      async (docSnap) => {
        if (!docSnap.exists()) {
          if (!leavingRef.current) {
            toast({ variant: 'destructive', title: 'Game not found', description: 'The lobby may have expired.' });
            router.push('/');
          }
          return;
        }

        const gameData = docSnap.data() as GameDocument;
        const rawPlayers = Array.isArray(gameData.players) ? gameData.players : [];
        const normalizedPlayers = Array.from(
          new Set(rawPlayers.filter((id): id is string => typeof id === 'string' && id.length > 0))
        );
        const nextGameData =
          normalizedPlayers.length === rawPlayers.length ? gameData : { ...gameData, players: normalizedPlayers };

        if (normalizedPlayers.length !== rawPlayers.length) {
          try {
            await updateDoc(gameRef, { players: normalizedPlayers });
          } catch (error) {
            console.error('Failed to normalize lobby roster', error);
          }
        }

        const passProtected = (nextGameData.hasPasscode ?? false) && Boolean(nextGameData.passcodeHash);
        const cachedMatch = Boolean(
          passProtected && nextGameData.passcodeHash && cachedAccessHash && cachedAccessHash === nextGameData.passcodeHash
        );

        setGame(nextGameData);

        const players = nextGameData.players ?? [];
        const isPlayer = Boolean(userId && players.includes(userId));

        if (passProtected && !isPlayer && !cachedMatch) {
          setLoading(false);
          return;
        }

        if (!userId) {
          setLoading(false);
          return;
        }

        if (!isPlayer && nextGameData.status === 'waiting' && players.length < 2) {
          try {
            const nowIso = new Date().toISOString();
            const nextCount = players.includes(userId) ? players.length : players.length + 1;
            await updateDoc(gameRef, {
              players: arrayUnion(userId),
              activePlayers: arrayUnion(userId),
              lastActivityAt: nowIso,
              lobbyClosesAt: null,
              inactivityClosesAt:
                nextCount < 2 ? addMinutesIso(nowIso, WAITING_FOR_PLAYER_MINUTES) : null,
            });
            if (user && nextGameData.creatorId && nextGameData.creatorId !== userId) {
              void user
                .getIdToken()
                .then((token) => notifyLobbyJoinedAction(gameId, token))
                .catch(() => undefined);
            }
          } catch (error) {
            console.error('Failed to auto-join lobby', error);
          }
        }

        const activePlayersCount = (nextGameData.activePlayers ?? []).filter((id) => Boolean(id)).length;
        const readyPlayers = players.filter((id): id is string => Boolean(id));
        const sortedReadyPlayers = [...readyPlayers].sort();
        const startCoordinatorId =
          (nextGameData.creatorId && readyPlayers.includes(nextGameData.creatorId)
            ? nextGameData.creatorId
            : sortedReadyPlayers[0]) ?? null;
        const canStartMatch = Boolean(userId && startCoordinatorId && userId === startCoordinatorId);

        if (canStartMatch && nextGameData.status === 'waiting' && readyPlayers.length >= 2 && activePlayersCount >= 2) {
          try {
            await runWithFirestoreRetry(() =>
              runTransaction(db, async (transaction) => {
                const freshSnapshot = await transaction.get(gameRef);
                if (!freshSnapshot.exists()) return;
                const freshData = freshSnapshot.data() as GameDocument;
                if (freshData.status !== 'waiting') return;

                const roster = Array.from(
                  new Set((freshData.players ?? []).filter((id): id is string => Boolean(id)))
                );
                if (roster.length < 2) return;

                const baseOrder = (freshData.turnOrder ?? []).length
                  ? (freshData.turnOrder ?? []).filter((id): id is string => Boolean(id))
                  : roster;
                const existingTurnPlayer = freshData.currentTurnPlayerId && roster.includes(freshData.currentTurnPlayerId)
                  ? freshData.currentTurnPlayerId
                  : null;
                const chosenTurnPlayer = existingTurnPlayer ?? pickRandomPlayerId(roster);
                const rotatedOrder = !freshData.turnOrder?.length
                  ? rotateOrderToPlayer(baseOrder, chosenTurnPlayer)
                  : baseOrder;

                const roundMinutes = freshData.roundTimeLimit;
                // const roundDeadline = roundMinutes ? addMinutesIso(new Date().toISOString(), roundMinutes) : null; // Paused
                const nowIso = new Date().toISOString();

                // Initialize Chess Timers for ALL players
                const chessSeconds = freshData.chessTimeLimit || null;
                const initialPlayerTimers: Record<string, number | null> = {};
                if (chessSeconds && roster.length) {
                  roster.forEach(pid => {
                    initialPlayerTimers[pid] = chessSeconds;
                  });
                }

                const updatePayload: Partial<GameDocument> & Record<string, unknown> = {
                  status: 'in_progress',
                  inactivityClosesAt: null,
                  matchHardStopAt:
                    freshData.matchHardStopAt ?? addMinutesIso(nowIso, MATCH_HARD_STOP_MINUTES),
                  roundDeadline: null,
                  turnStartedAt: null,
                  playerTimers: initialPlayerTimers,
                };

                if (!freshData.turnOrder?.length && rotatedOrder.length) {
                  updatePayload.turnOrder = rotatedOrder;
                }
                if (chosenTurnPlayer) {
                  updatePayload.currentTurnPlayerId = chosenTurnPlayer;
                }

                transaction.update(gameRef, updatePayload);
              })
            );
            toast({ title: 'Players ready', description: 'Launching the board…' });
            playSound('ready');
          } catch (error) {
            console.error('Failed to start match from lobby', error);
          }
        }

        if (nextGameData.status === 'in_progress' && isPlayer) {
          router.push(`/game/${gameId}`);
        }

        setLoading(false);
      },
      (error) => {
        console.error('Failed to load lobby', error);
        toast({ variant: 'destructive', title: 'Lobby unavailable', description: 'The lobby page failed to load.' });
        router.push('/');
      }
    );

    return () => unsubscribe();
  }, [cachedAccessHash, db, gameId, router, toast, userId]);

  useEffect(() => {
    if (!db || !game?.lobbyClosesAt) {
      lobbyCloseAlertedRef.current = false;
      return;
    }
    if (lobbyCloseAlertedRef.current) return;
    const deadline = new Date(game.lobbyClosesAt).getTime();
    if (Number.isNaN(deadline)) return;
    if (deadline <= now) {
      lobbyCloseAlertedRef.current = true;
      void (async () => {
        try {
          const gameRef = doc(db, 'games', gameId);
          if (game.status === 'waiting') {
            await deleteDoc(gameRef);
            toast({
              variant: 'destructive',
              title: 'Lobby deleted',
              description: 'It sat empty for too long.',
            });
          } else {
            await updateDoc(gameRef, {
              status: 'completed',
              completedAt: new Date().toISOString(),
              completionMessage: 'Match ended after both players disconnected.',
            });
            toast({ variant: 'destructive', title: 'Match closed', description: 'Nobody rejoined in time.' });
          }
        } catch (error) {
          console.error('Failed to close lobby', error);
        } finally {
          router.push('/');
        }
      })();
    }
  }, [db, game?.lobbyClosesAt, game?.status, gameId, now, router, toast]);

  useEffect(() => {
    if (!db || !game?.inactivityClosesAt) {
      inactivityAlertedRef.current = false;
      return;
    }
    if (inactivityAlertedRef.current) return;
    const deadline = new Date(game.inactivityClosesAt).getTime();
    if (Number.isNaN(deadline)) return;
    if (deadline <= now) {
      inactivityAlertedRef.current = true;
      void (async () => {
        try {
          await deleteDoc(doc(db, 'games', gameId));
          toast({
            variant: 'destructive',
            title: 'Lobby expired',
            description: 'No opponent joined in time.',
          });
        } catch (error) {
          console.error('Failed to delete idle lobby', error);
        } finally {
          router.push('/');
        }
      })();
    }
  }, [db, game?.inactivityClosesAt, gameId, now, router, toast]);

  const copyToClipboard = useCallback(async () => {
    if (!inviteLink) return;
    if (typeof navigator === 'undefined' || !navigator.clipboard) {
      toast({ variant: 'destructive', title: 'Clipboard unavailable', description: 'Copy the link manually instead.' });
      return;
    }
    try {
      await navigator.clipboard.writeText(inviteLink);
      playSound('pop_tap');
      toast({ title: 'Link copied', description: 'Share it with a friend.' });
    } catch (error) {
      console.error('Failed to copy invite link', error);
      toast({ variant: 'destructive', title: 'Copy failed', description: 'Try copying manually.' });
    }
  }, [inviteLink, playSound, toast]);

  const handleReturnHome = useCallback(async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setIsLeaving(true);
    playSound('quick_pop');
    forgetActiveGame(gameId);

    if (db && game && userId && game.status === 'waiting' && (game.players ?? []).includes(userId)) {
      const gameRef = doc(db, 'games', gameId);
      const others = (game.players ?? []).filter((p) => p !== userId);
      try {
        if (others.length === 0) {
          await deleteDoc(gameRef);
        } else {
          await updateDoc(gameRef, {
            players: arrayRemove(userId),
            activePlayers: arrayRemove(userId),
          });
        }
      } catch (error) {
        console.error('Failed to leave lobby cleanly', error);
      }
    }

    router.push('/');
  }, [db, game, gameId, playSound, router, userId]);

  const dockGame = useMemo(
    () =>
      game
        ? {
            title: modeOf(game).label,
            rules: [
              `Find the ${game.wordLength ?? 5}-letter word in 6 tries.`,
              game.multiplayerMode === 'co-op'
                ? 'Take turns on one shared board once both players arrive.'
                : 'Take turns head-to-head once both players arrive.',
              'Share the invite link or code so your friend can sit down.',
            ],
            leaveLabel: 'Leave lobby',
            helpId: 'multiplayer' as const,
            onLeave: () => void handleReturnHome(),
          }
        : null,
    [game, handleReturnHome]
  );
  useGameDock(dockGame);

  const searchParams = useSearchParams();
  const urlPasscode = searchParams?.get('passcode');

  const verifyPasscode = useCallback(async (code: string) => {
    if (!game?.passcodeHash) return false;

    setIsVerifyingPasscode(true);
    setPasscodeError(null);
    try {
      const trimmedPasscode = code.trim();
      const hashed = await hashToHex(trimmedPasscode);
      if (hashed !== game.passcodeHash) {
        setPasscodeError('That passcode does not match.');
        return false;
      }
      rememberLobbyAccess(gameId, hashed);
      setCachedAccessHash(hashed);
      rememberLobbyPasscode(gameId, trimmedPasscode);
      setRememberedPasscode(trimmedPasscode);
      setPasscodeInput('');
      playSound('ready');
      // Clear the query param from URL without reloading
      const newUrl = window.location.pathname;
      window.history.replaceState({}, '', newUrl);
      return true;
    } catch (error) {
      console.error('Failed to verify lobby passcode', error);
      setPasscodeError('Unable to verify passcode. Try again.');
      return false;
    } finally {
      setIsVerifyingPasscode(false);
    }
  }, [game?.passcodeHash, gameId]);

  const handleVerifyPasscode = useCallback(async () => {
    if (!game?.passcodeHash) {
      setPasscodeError('This lobby no longer accepts new players.');
      return;
    }
    if (!passcodeInput.trim()) {
      setPasscodeError('Enter the passcode first.');
      return;
    }
    await verifyPasscode(passcodeInput);
  }, [game?.passcodeHash, passcodeInput, verifyPasscode]);

  // Auto-verify passcode from URL
  useEffect(() => {
    if (urlPasscode && game?.passcodeHash && !cachedAccessHash) {
      void verifyPasscode(urlPasscode);
    }
  }, [urlPasscode, game?.passcodeHash, cachedAccessHash, verifyPasscode]);

  // Warn the player (audio + toast + background Notification) when the lobby is under 60s from closing.
  useEffect(() => {
    if (!game || !isLobbyPlayer || game.status !== 'waiting' || (game.players?.length ?? 0) >= 2) {
      closingSoonWarnedRef.current = false;
      return;
    }
    const targets = [game.inactivityClosesAt, game.lobbyClosesAt]
      .filter((x): x is string => Boolean(x))
      .map((x) => new Date(x).getTime())
      .filter((t) => Number.isFinite(t));
    if (!targets.length) return;
    const earliest = Math.min(...targets);
    const remaining = earliest - now;
    if (remaining > 0 && remaining <= 60_000 && !closingSoonWarnedRef.current) {
      closingSoonWarnedRef.current = true;
      playCue({ kind: 'clockWarn' });
      toast({
        title: 'Lobby closing soon!',
        description: 'Your lobby will close in under 1 minute if nobody joins.',
      });
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden' &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification('WordMates lobby closing soon', {
            body: 'Your lobby closes in under 1 minute if nobody joins.',
          });
        } catch {
          /* ignore */
        }
      }
    } else if (remaining > 65_000) {
      closingSoonWarnedRef.current = false;
    }
  }, [game, isLobbyPlayer, now, playCue, toast]);

  const trackedPlayerIds = game?.players ?? [];
  const { getPlayerName } = usePlayerNames({ db, playerIds: trackedPlayerIds });

  const isPrivateLobby = (game?.visibility ?? 'public') === 'private';
  const passcodeDisplayValue = isPrivateLobby ? (rememberedPasscode ?? game?.passcode ?? null) : null;
  const hasPassRequirement = isPrivateLobby && (game?.hasPasscode ?? false) && Boolean(game?.passcodeHash);
  const cachedPasscodeMatch = Boolean(hasPassRequirement && game?.passcodeHash && cachedAccessHash === game?.passcodeHash);
  const showPasscodeGate = Boolean(hasPassRequirement && !isLobbyPlayer && !cachedPasscodeMatch);

  if (loading || !game) {
    return <LoadingState />;
  }

  const playersList = trackedPlayerIds;
  const activePlayersList = game.activePlayers ?? [];
  const totalPlayers = playersList.length;
  const activePlayersCount = realtimePlayers.length > 0 ? realtimePlayers.filter(p => p.online).length : (game.activePlayers ?? []).length;
  const waitingForPlayers = game.status === 'waiting';
  const lobbyCountdown = formatDuration(game.lobbyClosesAt ?? null, now);
  const inactivityCountdown = formatDuration(game.inactivityClosesAt ?? null, now);
  const matchCountdown = formatDuration(game.matchDeadline ?? null, now);
  const turnCountdown = formatDuration(game.turnDeadline ?? null, now);
  const noActivePlayers = waitingForPlayers && totalPlayers > 0 && activePlayersCount === 0;

  const statusText = (() => {
    if (noActivePlayers && lobbyCountdown) {
      return `Everyone left. Closing in ${lobbyCountdown}`;
    }
    if (totalPlayers < 2) {
      return 'Waiting for a player';
    }
    if (activePlayersCount < totalPlayers) {
      return 'Reconnecting…';
    }
    if (game.status === 'in_progress') {
      return 'Starting…';
    }
    return 'Ready';
  })();

  const resolvePlayerName = (playerId?: string | null, fallback = 'Player') => {
    if (!playerId) return fallback;
    const alias = game.playerAliases?.[playerId]?.trim();
    if (playerId === userId) {
      return profile?.username ?? alias ?? getPlayerName(playerId) ?? 'You';
    }
    if (alias) return alias;
    const resolved = getPlayerName(playerId);
    if (resolved) return resolved;
    return fallback;
  };

  const currentUserDisplayName = resolvePlayerName(userId) ?? profile?.username ?? 'You';
  const chatParticipants = (game?.players ?? [])
    .filter((playerId): playerId is string => Boolean(playerId))
    .slice(0, 2)
    .map((playerId) => ({
      id: playerId,
      displayName: resolvePlayerName(playerId),
      photoURL: playerId === userId ? profile?.photoURL ?? null : null,
      isSelf: playerId === userId,
    }));
  const matchDisplayValue = matchCountdown ?? formatMatchSettingLabel(game.matchTime);
  const turnDisplayValue = turnCountdown ?? formatTurnSettingLabel(game.turnTime);

  const mode = modeOf(game);
  const seats = Math.max(2, totalPlayers);
  const rules: { label: string; value: string }[] = [
    { label: 'Letters', value: String(game.wordLength ?? 5) },
    ...(game.gameType === 'multiplayer' && game.multiplayerMode !== 'co-op'
      ? [{ label: 'Rounds', value: String(game.roundsSetting ?? 1) }]
      : []),
    { label: 'Round clock', value: matchDisplayValue },
    { label: 'Per turn', value: turnDisplayValue },
  ];

  const shareInvite = async () => {
    const text = 'Join my WordMates table';
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        playSound('pop_tap');
        await navigator.share({ title: 'WordMates', text, url: inviteLink });
        return;
      } catch {
        // Dismissed share sheet: fall through to copying.
      }
    }
    await copyToClipboard();
  };

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip pb-safe">
      {showPasscodeGate && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 px-4">
          <form
            className="sheet animate-press-in w-full max-w-sm space-y-4 p-5"
            onSubmit={(event) => {
              event.preventDefault();
              void handleVerifyPasscode();
            }}
          >
            <span className="stamp text-lg text-tomato">
              <Lock className="h-4 w-4" /> Private
            </span>
            <h2 className="font-display text-2xl font-extrabold leading-tight">This table needs a passcode</h2>
            <p className="text-sm text-ink-soft">Psst. What’s the password?</p>
            <Input
              value={passcodeInput}
              onChange={(event) => setPasscodeInput(event.target.value)}
              placeholder="Lobby code"
              name="wm-lobby-code"
              enterKeyHint="go"
              {...NO_AUTOFILL}
              autoFocus
              disabled={isVerifyingPasscode}
              className="h-12"
            />
            {passcodeError && <p className="text-sm font-medium text-tomato">{passcodeError}</p>}
            <div className="flex gap-3">
              <Button type="button" variant="outline" onClick={handleReturnHome} className="flex-1">
                Back
              </Button>
              <Button type="submit" disabled={isVerifyingPasscode} className="flex-1">
                {isVerifyingPasscode ? 'Checking…' : 'Take a seat'}
              </Button>
            </div>
          </form>
        </div>
      )}

      <div className="mx-auto w-full max-w-3xl px-4">
        <PageBar title="The Lobby" onBack={handleReturnHome} backLabel="Leave the lobby" alwaysShowTitle className="bg-paper/90 backdrop-blur-md" />
        <div className="rule-double" />
        <MatchStatusBar connected={presenceConnected} className="mt-2" />

        <section className="mt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('stamp text-base', game.ranked ? 'fight-stamp' : game.multiplayerMode === 'co-op' ? 'text-kelly' : 'text-cobalt')}>
              <mode.Icon className="h-4 w-4" /> {mode.label}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-md border-2 border-ink px-2 py-0.5 text-sm font-semibold">
              {isPrivateLobby ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
              {isPrivateLobby ? 'Invite only' : 'Open to anyone'}
            </span>
          </div>
          <h1 className="mt-2.5 font-display text-[clamp(1.75rem,7vw,2.65rem)] font-extrabold leading-[1.05]">{statusText}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Signed in as <span className="font-semibold text-ink">{currentUserDisplayName}</span>
          </p>
        </section>

        {waitingForPlayers && totalPlayers < 2 && (() => {
          const targets = [game.inactivityClosesAt, game.lobbyClosesAt]
            .filter((x): x is string => Boolean(x))
            .map((x) => new Date(x).getTime())
            .filter((t) => Number.isFinite(t));
          const earliest = targets.length ? Math.min(...targets) : null;
          const remaining = earliest ? earliest - now : null;
          if (remaining !== null && remaining > 0 && remaining <= 60_000) {
            const label = formatDuration(new Date(earliest!).toISOString(), now) ?? 'soon';
            return (
              <div role="alert" className="sheet-flat mt-3 flex animate-pulse items-center gap-2.5 border-2 border-tomato bg-tomato/15 px-3.5 py-2 text-xs font-extrabold text-tomato">
                <WifiOff className="h-4 w-4 shrink-0" />
                <span>Lobby closes in {label} if nobody joins!</span>
              </div>
            );
          }
          return null;
        })()}

        {lobbyCountdown && noActivePlayers && (
          <div className="sheet-flat mt-3 flex items-center gap-3 border-sun bg-sun/20 px-4 py-2 text-sm">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>Everyone left. Closing in {lobbyCountdown}.</span>
          </div>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-[1.1fr_1fr] md:gap-6">
          <section aria-labelledby="seats-heading" className="min-w-0">
            <div className="flex min-w-0 items-baseline justify-between gap-2">
              <h2 id="seats-heading" className="min-w-0 truncate font-display text-xl font-bold italic">
                At the table
              </h2>
              <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-ink-soft">
                <span className="live-dot" aria-hidden /> {activePlayersCount} here
              </span>
            </div>
            <ul className="mt-3 space-y-3">
              {Array.from({ length: seats }, (_, i) => {
                const playerId = playersList[i];
                if (!playerId) {
                  return (
                    <li key={`open-${i}`}>
                      <button
                        type="button"
                        onClick={() => void shareInvite()}
                        className="flex w-full items-center gap-3 rounded-md border-2 border-dashed border-ink/40 p-3 text-left transition-colors hover:border-pink hover:bg-pink/5"
                      >
                        <span className="grid h-12 w-12 place-items-center rounded-md border-2 border-dashed border-ink/40 font-display text-2xl text-ink-soft">
                          ?
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-lg font-bold">Seat open</span>
                          <span className="block text-sm text-ink-soft">Somebody sit here</span>
                        </span>
                      </button>
                    </li>
                  );
                }
                const name = resolvePlayerName(playerId);
                const rt = realtimePlayers.find((p) => p.userId === playerId);
                const connected = playerId === userId ? true : rt ? rt.online : activePlayersList.includes(playerId);
                const focused = playerId === userId ? true : rt ? rt.focused : connected;
                const host = playerId === game.creatorId;
                return (
                  <li key={playerId} className="sheet animate-press-in flex items-center gap-3 p-3">
                    <ProfileFrame uid={playerId} name={name} size={48} tone={i === 0 ? 'pink' : 'cobalt'} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-lg font-bold">
                        {name}
                        {playerId === userId && <span className="font-body text-sm font-medium text-ink-soft"> (you)</span>}
                      </span>
                      <span className="flex items-center gap-1.5 text-sm text-ink-soft">
                        {connected ? (
                          focused ? (
                            <>
                              <span className="live-dot" aria-hidden /> Ready
                            </>
                          ) : (
                            <>
                              <span className="h-2 w-2 rounded-full bg-sun" aria-hidden /> Tabbed out
                            </>
                          )
                        ) : (
                          <>
                            <span className="h-2 w-2 rounded-full border border-ink/50 bg-transparent" aria-hidden /> Offline
                          </>
                        )}
                      </span>
                    </span>
                    {host && <span className="stamp shrink-0 text-xs text-pink">Host</span>}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="min-w-0 space-y-3">
            <LobbyInviteBar
              code={passcodeDisplayValue || gameId}
              url={inviteLink}
              isPrivate={isPrivateLobby}
              canToggleVisibility={game.creatorId === userId && waitingForPlayers}
              initialInvitedUids={[]}
              onToggleVisibility={
                game.creatorId === userId && waitingForPlayers && db
                  ? async (nextPublic: boolean) => {
                      const gameRef = doc(db, 'games', gameId);
                      if (nextPublic) {
                        await updateDoc(gameRef, {
                          visibility: 'public',
                          hasPasscode: false,
                          passcodeHash: null,
                        });
                      } else {
                        const code =
                          rememberedPasscode ||
                          Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
                        const hashed = await hashToHex(code);
                        rememberLobbyPasscode(gameId, code);
                        setRememberedPasscode(code);
                        await updateDoc(gameRef, {
                          visibility: 'private',
                          hasPasscode: true,
                          passcodeHash: hashed,
                        });
                      }
                    }
                  : undefined
              }
              inviteTarget={{
                kind: 'classic',
                lobbyId: gameId,
                passcode: passcodeDisplayValue,
                url: inviteLink,
              }}
            />

            <div>
              <h2 className="font-display text-lg font-bold italic">Rules</h2>
              <dl className="mt-1.5 divide-y divide-ink/15 border-y-2 border-ink">
                {rules.map((r) => (
                  <div key={r.label} className="flex min-w-0 items-baseline justify-between gap-3 py-1.5">
                    <dt className="min-w-0 truncate text-sm text-ink-soft">{r.label}</dt>
                    <dd className="numeral shrink-0 text-base font-bold">{r.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                {inactivityCountdown ? `Closes in ${inactivityCountdown} if nobody joins.` : `Closes after ${WAITING_FOR_PLAYER_MINUTES} idle minutes.`}
              </p>
            </div>

            <button
              type="button"
              disabled={isLeaving}
              onClick={() => void handleReturnHome()}
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-ink/25 bg-card text-sm font-bold text-ink-soft transition-colors hover:border-tomato hover:text-tomato disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {isLeaving ? 'Leaving…' : 'Leave lobby'}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
