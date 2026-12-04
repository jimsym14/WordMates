'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { ArrowLeft, Drama, Handshake, Lock, Plus, RefreshCw, Search, Swords, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ProfileFrame } from '@/components/profile-frame';
import { SettingsModal } from '@/components/settings-modal';
import { Input } from '@/components/ui/input';
import { useFirebase } from '@/components/firebase-provider';
import { useSound } from '@/components/sound-provider';
import { PageBar } from '@/components/page-bar';
import { cn, NO_AUTOFILL } from '@/lib/utils';
import { usePlayerNames } from '@/hooks/use-player-names';
import type { GameDocument } from '@/types/game';
import { hashToHex } from '@/lib/hash-client';
import { readLobbyAccess, rememberLobbyAccess } from '@/lib/lobby-access';
import { socialGet, socialPost } from '@/lib/social-client';
import { usePlayLauncher } from '@/components/play/play-launcher';
import type { ImposterLobbySummary } from '@/lib/play/server';

type VisibilityFilter = 'all' | 'public' | 'private';
type ModeFilter = 'multiplayer' | 'pvp' | 'co-op' | 'all';
type SectionTab = 'all' | 'imposter' | 'classic';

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
  const { db, user } = useFirebase();
  const { playSound } = useSound();
  const launcher = usePlayLauncher();

  const [section, setSection] = useState<SectionTab>('all');
  const [lobbies, setLobbies] = useState<LobbyWithId[]>([]);
  const [loading, setLoading] = useState(true);
  const [impLobbies, setImpLobbies] = useState<ImposterLobbySummary[]>([]);
  const [impLoading, setImpLoading] = useState(true);
  const [impExpandedId, setImpExpandedId] = useState<string | null>(null);
  const [impPasscodes, setImpPasscodes] = useState<Record<string, string>>({});
  const [impErrors, setImpErrors] = useState<Record<string, string | null>>({});
  const [impJoiningId, setImpJoiningId] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('multiplayer');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedPrivateId, setExpandedPrivateId] = useState<string | null>(null);
  const [passcodeDrafts, setPasscodeDrafts] = useState<Record<string, string>>({});
  const [passcodeErrors, setPasscodeErrors] = useState<Record<string, string | null>>({});
  const [unlockingLobbyId, setUnlockingLobbyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [creating, setCreating] = useState(false);

  // Read optional ?section=imposter query param on client mount.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const s = sp.get('section');
    if (s === 'imposter' || s === 'classic') setSection(s);
  }, []);

  const loadImposterLobbies = useCallback(async () => {
    if (!user) return;
    try {
      const res = await socialGet<{ lobbies: ImposterLobbySummary[] }>('/api/play/imposter/lobbies');
      setImpLobbies(Array.isArray(res?.lobbies) ? res.lobbies : []);
    } catch {
      // ignore transient errors
    } finally {
      setImpLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void loadImposterLobbies();
    const t = window.setInterval(() => {
      if (!document.hidden) void loadImposterLobbies();
    }, 8000);
    return () => window.clearInterval(t);
  }, [user, loadImposterLobbies]);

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

  const filteredImposter = useMemo(() => {
    return impLobbies.filter((t) => {
      if (visibilityFilter === 'public' && t.hasPasscode) return false;
      if (visibilityFilter === 'private' && !t.hasPasscode) return false;
      if (normalizedSearch) {
        const hay = `${t.hostName} ${t.category} ${t.id}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });
  }, [impLobbies, visibilityFilter, normalizedSearch]);

  const handleImposterClick = (table: ImposterLobbySummary) => {
    playSound('quick_pop');
    if (table.hasPasscode) {
      setImpExpandedId((cur) => (cur === table.id ? null : table.id));
      setImpErrors((prev) => ({ ...prev, [table.id]: null }));
      return;
    }
    router.push(`/play/${table.id}`);
  };

  const submitImposterPasscode = async (table: ImposterLobbySummary) => {
    const code = (impPasscodes[table.id] ?? '').trim();
    if (!code) {
      setImpErrors((prev) => ({ ...prev, [table.id]: 'Enter the passcode.' }));
      return;
    }
    setImpJoiningId(table.id);
    setImpErrors((prev) => ({ ...prev, [table.id]: null }));
    try {
      await socialPost(`/api/play/${encodeURIComponent(table.id)}`, { action: 'join', passcode: code });
      playSound('ready');
      router.push(`/play/${table.id}`);
    } catch (e) {
      playSound('cancel');
      setImpErrors((prev) => ({ ...prev, [table.id]: e instanceof Error ? e.message : 'Wrong passcode.' }));
    } finally {
      setImpJoiningId(null);
    }
  };

  const joinByCode = () => {
    const clean = roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (clean.length < 4) return;
    playSound('ready');
    router.push(`/play/${clean}`);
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
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <PageBar title="Lobbies" />

        <header className="text-center">
          <div className="rule-thick" />
          <h1 className="masthead py-2 text-[clamp(2.6rem,11vw,4.6rem)]">Lobbies</h1>
          <div className="rule-double" />
        </header>

        {/* Section switch: All / Imposter / Classic */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full border-2 border-ink bg-card p-1 shadow-print-sm" role="tablist" aria-label="Lobby sections">
            {(
              [
                { id: 'all', label: 'All', count: impLobbies.length + totalWaiting },
                { id: 'imposter', label: 'Imposter', count: impLobbies.length },
                { id: 'classic', label: 'Classic', count: totalWaiting },
              ] as const
            ).map((tab) => {
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (active) return;
                    playSound('click_pallo');
                    setSection(tab.id);
                  }}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-extrabold transition-colors',
                    active
                      ? tab.id === 'imposter'
                        ? 'bg-tomato text-on-tomato'
                        : 'bg-ink text-paper'
                      : 'text-ink-soft hover:text-ink'
                  )}
                >
                  {tab.id === 'imposter' && <Drama className="h-3.5 w-3.5" />}
                  {tab.label}
                  <span className={cn('numeral text-xs', active ? 'opacity-90' : 'text-ink-soft')}>{tab.count}</span>
                </button>
              );
            })}
          </div>

          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              joinByCode();
            }}
          >
            <Input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 8))}
              placeholder="Table code"
              {...NO_AUTOFILL}
              className="h-9 w-32 font-display text-sm font-bold uppercase tracking-wider"
              aria-label="Join by table code"
            />
            <button
              type="submit"
              disabled={roomCode.trim().length < 4}
              className="btn-press h-9 bg-card px-3 text-xs [--press:2px]"
            >
              Join
            </button>
          </form>
        </div>

        {/* ── IMPOSTER SECTION ──────────────────────────────────────────── */}
        {section !== 'classic' && (
          <section id="imposter" className="mt-6" aria-labelledby="imposter-lobbies-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 -rotate-3 place-items-center rounded-lg border-2 border-ink bg-tomato text-on-tomato shadow-print-sm">
                  <Drama className="h-6 w-6" />
                </span>
                <div>
                  <p className="kicker">Party tables · 3–10 players</p>
                  <h2 id="imposter-lobbies-heading" className="font-display text-[1.75rem] font-extrabold leading-none">
                    Imposter <span className="numeral text-tomato">{impLobbies.length}</span>
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    void loadImposterLobbies();
                  }}
                  className="grid h-11 w-11 place-items-center rounded-lg border-2 border-ink bg-card shadow-print-sm hover:bg-ink/[0.04]"
                  aria-label="Refresh Imposter tables"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound('pop_tap');
                    launcher.openImposter();
                  }}
                  className="btn-press h-11 bg-tomato px-4 text-on-tomato [--press:3px]"
                >
                  <Plus className="h-4 w-4" /> Host a table
                </button>
              </div>
            </div>

            <div className="mt-4">
              {impLoading && impLobbies.length === 0 ? (
                <ul className="grid gap-4 sm:grid-cols-2">
                  {[0, 1].map((i) => (
                    <li key={i} className="h-32 animate-pulse rounded-md border-2 border-dashed border-ink/20 bg-ink/[0.04]" />
                  ))}
                </ul>
              ) : filteredImposter.length === 0 ? (
                <div className="sheet-flat flex flex-col items-center justify-between gap-4 border-2 border-dashed border-ink/35 bg-card/70 px-5 py-6 text-center sm:flex-row sm:text-left">
                  <div className="flex flex-col items-center gap-3 sm:flex-row">
                    <div className="flex gap-1" aria-hidden>
                      {'spy?'.split('').map((ch, i) => (
                        <span
                          key={i}
                          className="tile w-9 text-base"
                          data-state={ch === '?' ? 'present' : 'absent'}
                          data-reveal="true"
                          style={{ '--d': `${i * 90}ms` } as React.CSSProperties}
                        >
                          {ch}
                        </span>
                      ))}
                    </div>
                    <div>
                      <p className="font-display text-xl font-extrabold leading-tight">No Imposter tables open</p>
                      <p className="mt-0.5 text-sm text-ink-soft">
                        {searchTerm || visibilityFilter !== 'all'
                          ? 'Loosen those filters to see more tables.'
                          : 'Someone’s gotta start the paranoia.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('pop_tap');
                      launcher.openImposter();
                    }}
                    className="btn-press h-10 shrink-0 bg-tomato px-4 text-sm text-on-tomato [--press:3px]"
                  >
                    Host a table
                  </button>
                </div>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2">
                  {filteredImposter.map((table, index) => {
                    const isExpanded = impExpandedId === table.id;
                    const full = table.playersCount >= table.maxPlayers;
                    const pips = Math.min(table.maxPlayers, 8);
                    return (
                      <li
                        key={table.id}
                        className="animate-press-in"
                        style={{ '--d': `${Math.min(index, 8) * 55}ms`, '--tilt': `${index % 2 ? 0.35 : -0.35}deg` } as React.CSSProperties}
                      >
                        <div className="sheet relative overflow-hidden">
                          <span className="absolute inset-y-0 left-0 w-1.5 bg-tomato" aria-hidden />
                          <button
                            type="button"
                            disabled={full}
                            onClick={() => handleImposterClick(table)}
                            aria-expanded={table.hasPasscode ? isExpanded : undefined}
                            className="group flex w-full items-start gap-3 p-4 pl-5 text-left disabled:opacity-60"
                          >
                            <ProfileFrame uid={table.hostId} name={table.hostName} size={44} tone="pink" />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2">
                                <span className="truncate font-display text-lg font-bold leading-tight">{table.hostName}</span>
                                {table.round > 0 && (
                                  <span className="numeral shrink-0 rounded bg-sun px-1.5 py-0.5 text-[0.62rem] font-black text-on-sun">
                                    R{table.round + 1} next
                                  </span>
                                )}
                              </span>
                              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
                                <span className="font-bold text-tomato">{table.category}</span>
                                <span>{table.clueRounds} {table.clueRounds === 1 ? 'lap' : 'laps'}</span>
                                {table.hasPasscode && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-ink">
                                    <Lock className="h-3.5 w-3.5" /> Passcode
                                  </span>
                                )}
                              </span>
                              {/* Seat pips */}
                              <span className="mt-3 flex items-center gap-1" aria-label={`${table.playersCount} of ${table.maxPlayers} seated`}>
                                {Array.from({ length: pips }, (_, i) => (
                                  <span
                                    key={i}
                                    className={cn(
                                      'h-4 w-4 rounded-[3px] border-[1.5px] border-ink transition-colors',
                                      i < table.playersCount ? 'bg-tomato' : 'bg-paper-sunk'
                                    )}
                                  />
                                ))}
                                <span className="ml-1.5 inline-flex items-center gap-1 text-xs font-bold text-ink-soft">
                                  <Users className="h-3 w-3" /> {table.playersCount}/{table.maxPlayers}
                                </span>
                              </span>
                            </span>
                            <span className="stamp mt-1 shrink-0 text-sm text-tomato transition-transform duration-200 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:-rotate-6 group-hover:scale-110">
                              {full ? 'Full' : 'Sit down'}
                            </span>
                          </button>

                          {table.hasPasscode && isExpanded && (
                            <form
                              className="animate-press-in space-y-2 border-t border-dashed border-ink/30 px-4 pb-4 pl-5 pt-3"
                              onSubmit={(e) => {
                                e.preventDefault();
                                void submitImposterPasscode(table);
                              }}
                            >
                              <div className="flex gap-2">
                                <Input
                                  autoFocus
                                  {...NO_AUTOFILL}
                                  name="wm-imp-code"
                                  value={impPasscodes[table.id] ?? ''}
                                  onChange={(e) => {
                                    setImpPasscodes((p) => ({ ...p, [table.id]: e.target.value }));
                                    setImpErrors((p) => ({ ...p, [table.id]: null }));
                                  }}
                                  placeholder="Table passcode"
                                  disabled={impJoiningId === table.id}
                                  className="h-11 flex-1"
                                />
                                <Button type="submit" disabled={impJoiningId === table.id}>
                                  {impJoiningId === table.id ? 'Checking…' : 'Sit down'}
                                </Button>
                              </div>
                              {impErrors[table.id] && <p className="text-sm font-medium text-tomato">{impErrors[table.id]}</p>}
                            </form>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        )}

        {section === 'all' && <div className="rule-double my-8" />}

        {/* ── CLASSIC LOBBIES SECTION ───────────────────────────────────── */}
        {section !== 'imposter' && (
        <section aria-labelledby="classic-lobbies-heading">
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <p id="classic-lobbies-heading" className="font-display text-[1.9rem] font-extrabold leading-none">
            Classic · <span className="numeral">{totalWaiting}</span> waiting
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
              placeholder="Search hosts"
              {...NO_AUTOFILL}
              className="h-10 pl-9"
              type="search"
              aria-label="Search by host"
            />
          </div>
          <div className="-mx-4 flex flex-1 touch-pan-x gap-1 overflow-x-auto overflow-y-hidden px-4 scrollbar-none sm:mx-0 sm:justify-end sm:px-0">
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
              <p className="mt-1 text-ink-soft">{searchTerm || modeFilter !== 'multiplayer' || visibilityFilter !== 'all' ? 'Loosen those filters.' : 'Be the brave one.'}</p>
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
                        <ProfileFrame uid={lobby.creatorId} name={hostName} size={44} tone={coop ? 'cobalt' : 'pink'} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-display text-lg font-bold leading-tight">{hostName}</span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
                            {coop ? <Handshake className="h-3.5 w-3.5" /> : <Swords className="h-3.5 w-3.5" />}
                            <span className={cn(lobby.ranked && 'font-bold text-[hsl(var(--sun-text))]')}>{coop ? 'Co-op' : lobby.ranked ? 'Ranked' : 'Versus'}</span>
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
                              {...NO_AUTOFILL}
                              name="wm-lobby-code"
                              enterKeyHint="go"
                              value={passcodeDrafts[lobby.id] ?? ''}
                              onChange={(event) => handlePasscodeChange(lobby.id, event.target.value)}
                              placeholder="Lobby code"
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
        </section>
        )}
        <div className="h-10" />
      </div>

      <SettingsModal isOpen={creating} gameType={creating ? 'multiplayer' : null} onClose={() => setCreating(false)} />
    </div>
  );
}
