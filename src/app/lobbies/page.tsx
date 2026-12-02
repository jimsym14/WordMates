'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { ArrowLeft, Handshake, Lock, Plus, Search, Swords } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ProfileFrame } from '@/components/profile-frame';
import { SettingsModal } from '@/components/settings-modal';
import { Input } from '@/components/ui/input';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';
import { usePlayerNames } from '@/hooks/use-player-names';
import type { GameDocument } from '@/types/game';
import { hashToHex } from '@/lib/hash-client';
import { readLobbyAccess, rememberLobbyAccess } from '@/lib/lobby-access';

type VisibilityFilter = 'all' | 'public' | 'private';
type ModeFilter = 'multiplayer' | 'pvp' | 'co-op' | 'all';

type LobbyMode = 'pvp' | 'co-op';

interface LobbyWithId extends GameDocument {
  id: string;
}

const STALE_THRESHOLD_MS = 10 * 60 * 1000;
const ACTIVE_QUERY_WINDOW_MS = STALE_THRESHOLD_MS * 6; // ~1 hour of history

const parseIsoToMs = (value?: string | null) => {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
};

const isLobbyFresh = (lobby: LobbyWithId, cutoffMs: number) => {
  const lastActivity = parseIsoToMs(lobby.lastActivityAt);
  return typeof lastActivity === 'number' && lastActivity >= cutoffMs;
};

const countIds = (ids?: string[] | null) =>
  Array.isArray(ids) ? ids.filter((id): id is string => Boolean(id)).length : 0;

const hasWaitingOccupants = (lobby: LobbyWithId) => {
  const activeCount = countIds(lobby.activePlayers);
  const rosterCount = countIds(lobby.players);
  return activeCount > 0 || rosterCount > 0;
};

const fallbackHostLabel = (creatorId?: string | null) => {
  if (!creatorId) return 'Unknown player';
  if (/^guest/i.test(creatorId)) {
    return creatorId.replace(/^guest[-_:]*/i, 'Guest ');
  }
  if (creatorId.length > 12) {
    return `Player ${creatorId.slice(0, 6)}`;
  }
  return creatorId;
};

const deriveLobbyMode = (lobby: GameDocument): LobbyMode => (lobby.multiplayerMode === 'co-op' ? 'co-op' : 'pvp');


export default function LobbyBrowserPage() {
  const router = useRouter();
  const { db } = useFirebase();
  const { playSound } = useSound();

  const [lobbies, setLobbies] = useState<LobbyWithId[]>([]);
  const [loading, setLoading] = useState(true);
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('multiplayer');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedPrivateId, setExpandedPrivateId] = useState<string | null>(null);
  const [passcodeDrafts, setPasscodeDrafts] = useState<Record<string, string>>({});
  const [passcodeErrors, setPasscodeErrors] = useState<Record<string, string | null>>({});
  const [unlockingLobbyId, setUnlockingLobbyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!db) return;
    const recentCutoffIso = new Date(Date.now() - ACTIVE_QUERY_WINDOW_MS).toISOString();
    const lobbyQuery = query(
      collection(db, 'games'),
      where('lastActivityAt', '>=', recentCutoffIso),
      orderBy('lastActivityAt', 'desc'),
      limit(200)
    );
    const unsubscribe = onSnapshot(lobbyQuery, (snapshot) => {
      const nextLobbies = snapshot.docs
        .map((doc) => ({ id: doc.id, ...(doc.data() as GameDocument) }))
        .filter((game) => typeof game.lastActivityAt === 'string' && game.lastActivityAt.length > 0);
      setLobbies(nextLobbies);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsubscribe();
  }, [db]);

  const activityCutoff = nowMs - STALE_THRESHOLD_MS;

  const waitingLobbies = useMemo(
    () => lobbies.filter((lobby) => lobby.status === 'waiting'),
    [lobbies]
  );

  const visibleWaitingLobbies = useMemo(
    () => waitingLobbies.filter(hasWaitingOccupants),
    [waitingLobbies]
  );

  const staleLobbyIds = useMemo(() => {
    return new Set(
      visibleWaitingLobbies.filter((lobby) => !isLobbyFresh(lobby, activityCutoff)).map((lobby) => lobby.id)
    );
  }, [visibleWaitingLobbies, activityCutoff]);

  const creatorIds = useMemo(() => visibleWaitingLobbies.map((lobby) => lobby.creatorId), [visibleWaitingLobbies]);
  const { playerNames, getPlayerName } = usePlayerNames({ db, playerIds: creatorIds });

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const prioritizedLobbies = useMemo(() => {
    return [...visibleWaitingLobbies].sort((a, b) => {
      const aMs = parseIsoToMs(a.lastActivityAt) ?? 0;
      const bMs = parseIsoToMs(b.lastActivityAt) ?? 0;
      return bMs - aMs;
    });
  }, [visibleWaitingLobbies]);

  const resolveHostSearchName = useCallback(
    (lobby: LobbyWithId) => {
      const candidates = [
        lobby.creatorDisplayName,
        lobby.playerAliases?.[lobby.creatorId],
        playerNames[lobby.creatorId],
        lobby.creatorId,
      ];
      for (const value of candidates) {
        if (typeof value === 'string' && value.trim().length) {
          return value.toLowerCase();
        }
      }
      return '';
    },
    [playerNames]
  );

  const filteredLobbies = useMemo(() => {
    return prioritizedLobbies.filter((lobby) => {
      const visibility = lobby.visibility ?? 'public';
      if (visibilityFilter !== 'all' && visibility !== visibilityFilter) {
        return false;
      }
      const lobbyMode = deriveLobbyMode(lobby);
      if (modeFilter === 'multiplayer' && lobby.gameType !== 'multiplayer') {
        return false;
      }
      if (modeFilter !== 'all' && modeFilter !== 'multiplayer' && lobbyMode !== modeFilter) {
        return false;
      }
      if (normalizedSearch) {
        const hostName = resolveHostSearchName(lobby);
        if (!hostName.includes(normalizedSearch)) {
          return false;
        }
      }
      return true;
    });
  }, [prioritizedLobbies, visibilityFilter, modeFilter, normalizedSearch, resolveHostSearchName]);

  const hasCachedAccess = (lobby: LobbyWithId) => {
    if (!lobby.passcodeHash) return false;
    const cachedHash = readLobbyAccess(lobby.id);
    return Boolean(cachedHash && cachedHash === lobby.passcodeHash);
  };

  const handleLobbyClick = (lobby: LobbyWithId) => {
    const visibility = lobby.visibility ?? 'public';
    playSound('quick_pop');
    if (visibility === 'private') {
      if (hasCachedAccess(lobby)) {
        router.push(`/lobby/${lobby.id}`);
        return;
      }
      setExpandedPrivateId((current) => (current === lobby.id ? null : lobby.id));
      setPasscodeErrors((prev) => ({ ...prev, [lobby.id]: null }));
      return;
    }
    router.push(`/lobby/${lobby.id}`);
  };

  const handlePasscodeChange = (lobbyId: string, value: string) => {
    setPasscodeDrafts((prev) => ({ ...prev, [lobbyId]: value }));
    setPasscodeErrors((prev) => ({ ...prev, [lobbyId]: null }));
  };

  const submitPrivatePasscode = async (lobby: LobbyWithId) => {
    const rawPasscode = passcodeDrafts[lobby.id]?.trim() ?? '';
    if (!rawPasscode) {
      setPasscodeErrors((prev) => ({ ...prev, [lobby.id]: 'Enter the passcode.' }));
      return;
    }
    if (!lobby.passcodeHash) {
      setPasscodeErrors((prev) => ({ ...prev, [lobby.id]: 'This lobby no longer accepts a passcode.' }));
      return;
    }

    setUnlockingLobbyId(lobby.id);
    try {
      const hashed = await hashToHex(rawPasscode);
      if (hashed !== lobby.passcodeHash) {
        setPasscodeErrors((prev) => ({ ...prev, [lobby.id]: 'Incorrect passcode.' }));
        return;
      }
      rememberLobbyAccess(lobby.id, hashed);
      setPasscodeDrafts((prev) => ({ ...prev, [lobby.id]: '' }));
      setPasscodeErrors((prev) => ({ ...prev, [lobby.id]: null }));
      setExpandedPrivateId(null);
      playSound('ready');
      router.push(`/lobby/${lobby.id}`);
    } catch (error) {
      console.error('Failed to unlock lobby', error);
      setPasscodeErrors((prev) => ({ ...prev, [lobby.id]: 'Couldn’t check the passcode. Try again.' }));
    } finally {
      setUnlockingLobbyId(null);
    }
  };

  const totalWaiting = visibleWaitingLobbies.length;
  const showLoadingState = loading && !lobbies.length;

  const chip = <V extends string>(label: string, value: V, active: V, onSelect: (v: V) => void) => (
    <button
      key={label}
      type="button"
      aria-pressed={value === active}
      onClick={() => {
        if (value === active) return;
        onSelect(value);
        playSound('click_pallo');
      }}
      className={cn(
        'relative h-9 shrink-0 px-3 text-sm font-semibold transition-colors',
        value === active ? 'text-ink' : 'text-ink-soft hover:text-ink'
      )}
    >
      {label}
      <span
        className={cn(
          'absolute inset-x-2 bottom-0.5 h-[3px] origin-left rounded-full bg-pink transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.5,.5,1)]',
          value === active ? 'scale-x-100' : 'scale-x-0'
        )}
      />
    </button>
  );

  return (
    <div className="min-h-[100dvh] pb-safe">
      <div className="mx-auto w-full max-w-5xl px-4 pt-safe sm:px-6">
        <div className="flex items-center gap-2 pb-2 pt-1">
          <button
            type="button"
            onClick={() => {
              playSound('quick_pop');
              router.push('/');
            }}
            className="grid h-10 w-10 place-items-center rounded-md hover:bg-ink/[0.06]"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        </div>

        <header className="text-center">
          <div className="rule-thick" />
          <h1 className="masthead py-2 text-[clamp(2.6rem,11vw,4.6rem)]">Lobbies</h1>
          <div className="rule-double" />
        </header>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <p className="font-display text-[1.9rem] font-extrabold leading-none">
            <span className="numeral">{totalWaiting}</span> waiting
          </p>
          <button
            type="button"
            onClick={() => {
              playSound('pop_tap');
              setCreating(true);
            }}
            className="btn-press h-11 bg-pink px-4 text-on-pink [--press:3px]"
          >
            <Plus className="h-4 w-4" /> New lobby
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-y-2 border-ink py-2 sm:flex-row sm:items-center">
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <Input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Host name"
              className="h-10 pl-9"
              type="search"
              aria-label="Search by host"
            />
          </div>
          <div className="-mx-4 flex flex-1 gap-1 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:justify-end sm:px-0">
            {chip('All', 'multiplayer' as typeof modeFilter, modeFilter, setModeFilter)}
            {chip('Versus', 'pvp' as typeof modeFilter, modeFilter, setModeFilter)}
            {chip('Co-op', 'co-op' as typeof modeFilter, modeFilter, setModeFilter)}
            <span className="mx-1 my-2 w-px shrink-0 bg-ink/25" />
            {chip('Any', 'all' as typeof visibilityFilter, visibilityFilter, setVisibilityFilter)}
            {chip('Open', 'public' as typeof visibilityFilter, visibilityFilter, setVisibilityFilter)}
            {chip('Passcode', 'private' as typeof visibilityFilter, visibilityFilter, setVisibilityFilter)}
          </div>
        </div>

        <div className="mt-6">
          {showLoadingState ? (
            <ul className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <li key={index} className="h-36 animate-pulse rounded-md border-2 border-dashed border-ink/20 bg-ink/[0.04]" />
              ))}
            </ul>
          ) : filteredLobbies.length === 0 ? (
            <div className="mx-auto max-w-sm py-14 text-center">
              <div className="mx-auto flex w-fit gap-1.5" aria-hidden>
                {'none'.split('').map((ch, i) => (
                  <span key={i} className="tile w-11 text-xl" data-state="absent" data-reveal="true" style={{ '--d': `${i * 120}ms` } as React.CSSProperties}>
                    {ch}
                  </span>
                ))}
              </div>
              <p className="mt-5 font-display text-2xl font-bold">No open lobbies</p>
              <p className="mt-1 text-ink-soft">{searchTerm || modeFilter !== 'multiplayer' || visibilityFilter !== 'all' ? 'Clear the filters or start one.' : 'Start one and it shows up here.'}</p>
              <Button
                className="mt-5"
                onClick={() => {
                  playSound('pop_tap');
                  setCreating(true);
                }}
              >
                New lobby
              </Button>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {filteredLobbies.map((lobby, index) => {
                const isPrivateLobby = (lobby.visibility ?? 'public') === 'private';
                const lobbyMode = deriveLobbyMode(lobby);
                const hostName =
                  lobby.creatorDisplayName?.trim() ||
                  lobby.playerAliases?.[lobby.creatorId]?.trim() ||
                  getPlayerName(lobby.creatorId) ||
                  fallbackHostLabel(lobby.creatorId);
                const playersCount = lobby.players?.length ?? 0;
                const seats = Math.max(2, playersCount);
                const activeCount = lobby.activePlayers?.length ?? 0;
                const isExpanded = expandedPrivateId === lobby.id;
                const isStale = staleLobbyIds.has(lobby.id);
                const coop = lobbyMode === 'co-op';

                return (
                  <li
                    key={lobby.id}
                    className={cn('animate-press-in', isStale && 'opacity-60')}
                    style={{ '--d': `${Math.min(index, 10) * 60}ms`, '--tilt': `${index % 2 ? 0.4 : -0.4}deg` } as React.CSSProperties}
                  >
                    <div className={cn('sheet relative overflow-hidden', coop ? 'sheet-cobalt' : 'sheet-pop')}>
                      <span className={cn('absolute inset-y-0 left-0 w-1.5', coop ? 'bg-cobalt' : 'bg-pink')} aria-hidden />
                      <button
                        type="button"
                        className="group flex w-full items-start gap-3 p-4 pl-5 text-left"
                        onClick={() => handleLobbyClick(lobby)}
                        aria-expanded={isPrivateLobby ? isExpanded : undefined}
                      >
                        <ProfileFrame name={hostName} size={44} tone={coop ? 'cobalt' : 'pink'} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-display text-lg font-bold leading-tight">{hostName}</span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
                            {coop ? <Handshake className="h-3.5 w-3.5" /> : <Swords className="h-3.5 w-3.5" />}
                            <span>{coop ? 'Co-op' : 'Versus'}</span>
                            <span>{lobby.wordLength ?? 5} letters</span>
                            {isPrivateLobby && (
                              <span className="inline-flex items-center gap-1 font-semibold text-ink">
                                <Lock className="h-3.5 w-3.5" /> Passcode
                              </span>
                            )}
                          </span>
                          {/* Seats as tiles */}
                          <span className="mt-3 flex items-center gap-1.5" aria-label={`${playersCount} of ${seats} seats taken`}>
                            {Array.from({ length: seats }, (_, i) => (
                              <span key={i} className="tile w-7 text-[0.7rem]" data-filled={i < playersCount ? 'true' : undefined} data-state={i < playersCount ? (coop ? 'correct' : 'present') : undefined}
                              />
                            ))}
                            <span className="ml-1.5 text-xs text-ink-soft">
                              {isStale ? 'Quiet for 10m' : `${activeCount} here`}
                            </span>
                          </span>
                        </span>
                        <span className="stamp mt-1 shrink-0 text-sm text-ink transition-transform duration-200 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:-rotate-6 group-hover:scale-110">
                          Join
                        </span>
                      </button>

                      {isPrivateLobby && isExpanded && (
                        <form
                          className="animate-press-in space-y-2 border-t border-dashed border-ink/30 px-4 pb-4 pl-5 pt-3"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void submitPrivatePasscode(lobby);
                          }}
                        >
                          <div className="flex gap-2">
                            <Input
                              autoFocus
                              autoCapitalize="none"
                              value={passcodeDrafts[lobby.id] ?? ''}
                              onChange={(event) => handlePasscodeChange(lobby.id, event.target.value)}
                              placeholder="Passcode"
                              disabled={unlockingLobbyId === lobby.id}
                              className="h-11 flex-1"
                            />
                            <Button type="submit" disabled={unlockingLobbyId === lobby.id}>
                              {unlockingLobbyId === lobby.id ? 'Checking…' : 'Join'}
                            </Button>
                          </div>
                          {passcodeErrors[lobby.id] && <p className="text-sm font-medium text-tomato">{passcodeErrors[lobby.id]}</p>}
                        </form>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="h-10" />
      </div>

      <SettingsModal isOpen={creating} gameType={creating ? 'multiplayer' : null} onClose={() => setCreating(false)} />
    </div>
  );
}
