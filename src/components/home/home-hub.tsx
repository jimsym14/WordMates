'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Gamepad2,
  MessageCircle,
  Newspaper,
  Palette,
  Swords,
  Trophy,
  User,
  Zap,
  type LucideIcon,
} from 'lucide-react';

import { WordsTitle } from '@/components/words-title';
import { usePlayLauncher } from '@/components/play/play-launcher';
import { useRewards } from '@/components/rewards-provider';
import { levelForXp } from '@/lib/rewards/catalog';
import { SettingsModal } from '@/components/settings-modal';
import { UserMenu } from '@/components/user-menu';
import { ProfileFrame } from '@/components/profile-frame';
import { useFirebase } from '@/components/firebase-provider';
import { useOnlinePlayers } from '@/hooks/use-online-players';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { useSound } from '@/components/sound-provider';
import { useOverviewStats } from '@/hooks/use-overview-stats';
import { DailyNewspaperModal } from '@/components/daily/daily-newspaper-modal';
import { useDailyStats } from '@/hooks/use-daily-stats';
import { getDailyEditionNumber } from '@/lib/daily-word';
import { isGuestProfile } from '@/types/user';
import { TopPlayers } from '@/components/home/podium';
import { FrontPageDeck } from '@/components/home/front-page-deck';
import { ActiveGameStrip } from '@/components/home/active-game-strip';
import { ArcadeFloor, CATALOG_ICONS } from '@/components/home/arcade-floor';
import { GameBadge } from '@/components/home/game-badge';
import { GameVisual } from '@/components/home/game-visual';
import { cn } from '@/lib/utils';
import { Banner, NameInk } from '@/components/cosmetics/looks';
import { InlineDock } from '@/components/dock/corner-dock';
import {
  ARCADE_AND_PARTY_IDS,
  CATALOG_BY_ID,
  GAME_CATALOG,
  recordRecentGame,
  type CatalogAccent,
  type CatalogGameEntry,
  type CatalogGameId,
} from '@/lib/play/catalog';
import type { GameType } from '@/types/game';

type HubView = 'front' | 'arcade';
type SpotlightFilter = 'all' | 'party' | 'arcade';

type ModalState = {
  isOpen: boolean;
  gameType: GameType | null;
  inviteFriendId?: string;
  inviteFriendUsername?: string;
  prefilledPasscode?: string;
};

const ACCENTS: Record<CatalogAccent, string> = {
  pink: 'bg-pink text-on-pink',
  cobalt: 'bg-cobalt text-on-cobalt',
  kelly: 'bg-kelly text-on-kelly',
  sun: 'bg-sun text-on-sun',
  tomato: 'bg-tomato text-on-tomato',
};

const BAR_ACCENTS: Record<CatalogAccent, string> = {
  pink: 'bg-pink',
  cobalt: 'bg-cobalt',
  kelly: 'bg-kelly',
  sun: 'bg-sun',
  tomato: 'bg-tomato',
};

export function HomeHub({ initialView = 'front' }: { initialView?: HubView }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const { profile, user } = useFirebase();
  const { playSound } = useSound();
  const rewards = useRewards();
  const { count: liveCount, live } = useOnlinePlayers();
  const { unreadChatCount, setOnOpenInviteSettings } = useFriendsModal();
  const { stats } = useOverviewStats(user?.uid ?? null);
  const { streak, maxStreak, history, dailyDate } = useDailyStats(profile);

  const [view, setView] = useState<HubView>(initialView);
  const [paperOpen, setPaperOpen] = useState(false);
  const launcher = usePlayLauncher();
  const [modal, setModal] = useState<ModalState>({ isOpen: false, gameType: null });

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  // A friend's invite can ask us to open the multiplayer setup pre-filled.
  useEffect(() => {
    setOnOpenInviteSettings((friendId: string, username: string, passcode: string) => {
      setModal({
        isOpen: true,
        gameType: 'multiplayer',
        inviteFriendId: friendId,
        inviteFriendUsername: username,
        prefilledPasscode: passcode,
      });
    });
  }, [setOnOpenInviteSettings]);

  const guest = profile ? isGuestProfile(profile) : false;
  const name = profile?.username ?? user?.displayName ?? 'Reader';
  const edition = getDailyEditionNumber();
  const today = history?.[dailyDate];
  const solvedTotal = history ? Object.values(history).filter((d) => d.result === 'won').length : 0;
  const readerCount = live && liveCount != null ? Math.max(liveCount, user ? 1 : 0) : stats?.playersOnline ?? 0;
  const readers = readerCount > 0 ? readerCount : null;

  const dateline = useMemo(
    () =>
      new Date(`${dailyDate}T12:00:00Z`).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    [dailyDate]
  );

  const openMode = useCallback(
    (type: GameType) => {
      playSound('pop_tap');
      recordRecentGame(type === 'solo' ? 'solo' : 'multiplayer');
      setModal({ isOpen: true, gameType: type });
    },
    [playSound]
  );

  const launchGame = useCallback(
    (id: CatalogGameId) => {
      recordRecentGame(id);
      if (id === 'solo') openMode('solo');
      else if (id === 'multiplayer') openMode('multiplayer');
      else if (id === 'speed') {
        playSound('pop_tap');
        launcher.openSpeed();
      } else if (id === 'imposter') {
        playSound('pop_tap');
        launcher.openImposter();
      } else if (id === 'taboo') {
        playSound('pop_tap');
        launcher.openTaboo();
      } else if (id === 'flags') {
        playSound('pop_tap');
        launcher.openFlags();
      } else if (id === 'outline') {
        playSound('pop_tap');
        launcher.openOutline();
      } else if (id === 'quiz') {
        playSound('pop_tap');
        launcher.openQuiz();
      } else if (id === 'bomb') {
        playSound('pop_tap');
        launcher.openBomb();
      } else if (id === 'connections') {
        playSound('pop_tap');
        launcher.openConnections();
      } else if (id === 'wavelength') {
        playSound('pop_tap');
        launcher.openWavelength();
      } else if (id === 'spymaster') {
        playSound('pop_tap');
        launcher.openSpymaster();
      } else {
        playSound('pop_tap');
        launcher.openWordGame(id);
      }
    },
    [openMode, playSound, launcher]
  );

  const switchView = useCallback(
    (next: HubView) => {
      if (next === view) return;
      playSound('click_pallo');
      setView(next);
    },
    [view, playSound]
  );

  const openDaily = () => {
    playSound('pop_tap');
    if (today) setPaperOpen(true);
    else router.push('/daily');
  };

  // Horizontal touch swipe between Front Page ⇄ Arcade & Party (64px threshold, ignores horizontal scrollers, spotlight deck & inputs).
  const touchRef = useRef<{ x: number; y: number; ignore: boolean } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    const el = e.target as HTMLElement | null;
    const ignore = Boolean(
      el?.closest('input, textarea, select, [data-no-swipe], .overflow-x-auto')
    );
    touchRef.current = { x: t.clientX, y: t.clientY, ignore };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start || start.ignore) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0 && view === 'front') switchView('arcade');
    else if (dx > 0 && view === 'arcade') switchView('front');
  };

  const soloEntry = CATALOG_BY_ID.get('solo')!;
  const multiEntry = CATALOG_BY_ID.get('multiplayer')!;
  const speedEntry = CATALOG_BY_ID.get('speed')!;
  const dir = view === 'arcade' ? 1 : -1;

  return (
    <div
      className="home-page relative min-h-[100dvh] overflow-x-clip pb-safe"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 lg:pb-6 xl:max-w-[76rem] short:pb-3">
        {/* Unified profile header: unobstructed showcase banner + overlapping avatar & thin board-styled bar */}
        <div className="pt-safe">
          <div className="pb-2 pt-3 lg:pb-1.5 lg:pt-2 short:pb-1 short:pt-1.5">
            <div className="sheet relative rounded-lg border-2 border-ink shadow-print-sm">
              <Banner
                banner={rewards.equipped?.banner}
                colors={rewards.bannerColors}
                className="home-banner h-[5.25rem] w-full rounded-t-[0.375rem] border-b-2 border-ink sm:h-[5.75rem] lg:h-[6.25rem] short:h-[4.5rem]"
              />

              <div className="board-paper home-profile-bar relative z-10 flex min-w-0 items-center justify-between gap-2 rounded-b-[0.375rem] px-2.5 py-2 sm:gap-3 sm:px-3.5 sm:py-2">
                {user ? (
                  <UserMenu variant="custom" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md sm:flex-initial">
                    <span className="-mt-8 shrink-0 rounded-full bg-paper p-0.5 shadow-print-sm transition-transform duration-150 group-hover:scale-105 sm:-mt-9">
                      <ProfileFrame
                        name={name}
                        src={profile?.photoURL}
                        frame={rewards.equipped?.frame}
                        colors={rewards.frameColors}
                        size={56}
                        tone="card"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[1rem] font-extrabold leading-tight tracking-[-0.01em] sm:text-[1.08rem]">
                        <NameInk ink={rewards.equipped?.ink}>{name}</NameInk>
                      </span>
                      {rewards.state && (
                        <span className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-md border-[1.5px] border-ink bg-paper/95 px-1.5 py-0.5 text-[0.68rem] font-extrabold leading-none text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]">
                            <span className="text-ink-soft">Level</span>
                            <span className="numeral">{levelForXp(rewards.state.xp)}</span>
                          </span>
                          <span className="inline-flex items-center gap-0.5 rounded-md border-[1.5px] border-ink bg-sun px-1.5 py-0.5 font-display text-[0.7rem] font-extrabold leading-none text-on-sun shadow-[1.5px_1.5px_0_var(--shadow-ink)]">
                            <span className="numeral">{rewards.state.coins.toLocaleString()}</span>
                            <span>¢</span>
                          </span>
                        </span>
                      )}
                    </span>
                  </UserMenu>
                ) : (
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="truncate font-display text-sm font-extrabold">Welcome, Reader</span>
                    <UserMenu variant="chip" className="h-9 shrink-0 px-2.5 text-xs" />
                  </div>
                )}

                <div className="relative z-10 flex shrink-0 items-center gap-1.5">
                  <nav aria-label="Around WordMates" className="hidden items-center gap-1.5 sm:flex">
                    <TopLink icon={Gamepad2} label="Arcade" href="/games" accent="tomato" />
                    <TopLink icon={Compass} label="Lobbies" href="/lobbies" accent="kelly" live={Boolean(readers)} />
                    <TopLink icon={MessageCircle} label="Chat" href="/chat" accent="cobalt" badge={unreadChatCount} />
                    <TopLink icon={Trophy} label="Ranks" href="/leaderboard" accent="sun" />
                    <TopLink icon={Palette} label="Styles" href="/styles" accent="pink" />
                  </nav>
                  <InlineDock compact className="shrink-0" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Masthead */}
        <header className="home-masthead pt-2 text-center lg:pt-0">
          <div className="rule-thick" />
          <div className="flex items-center justify-between gap-3 py-1.5 text-[0.78rem] text-ink-soft">
            <span className="font-display italic">No. {edition}</span>
            <span className="hidden sm:inline">{dateline}</span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="live-dot" aria-hidden />
              {readers != null ? `${readers.toLocaleString()} online` : 'Live'}
            </span>
          </div>
          <h1 className="masthead py-1 text-[clamp(3rem,14vw,5.6rem)] lg:py-0 lg:text-[4.6rem] short:text-[3.9rem]">
            {view === 'arcade' ? 'Arcade & Party' : 'WordMates'}
          </h1>
          <div className="rule-double mt-2 lg:mt-1" />
          <p className="py-1.5 text-[0.78rem] text-ink-soft sm:hidden">{dateline}</p>
        </header>

        {/* Active match resume strip */}
        <ActiveGameStrip className="mt-3" />

        {/* Sliding 2-view pill switcher: Front Page ⇄ Arcade & Party */}
        <div className="mt-3.5 flex items-center justify-center sm:mt-4">
          <div
            role="tablist"
            aria-label="Home sections"
            className="relative grid w-full max-w-sm grid-cols-2 rounded-full border-2 border-ink bg-card p-1 shadow-print-sm"
          >
            {(
              [
                { id: 'front' as const, label: 'Front Page', Icon: Newspaper },
                { id: 'arcade' as const, label: `Arcade & Party (${GAME_CATALOG.length})`, Icon: Gamepad2 },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => switchView(id)}
                  className={cn(
                    'relative z-10 inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-black transition-colors sm:text-[0.8rem]',
                    active ? 'text-paper' : 'text-ink hover:text-ink/80'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="home-hub-pill"
                      transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 34 }}
                      className="absolute inset-0 -z-10 rounded-full bg-ink"
                    />
                  )}
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated sliding views */}
        <AnimatePresence mode="wait" initial={false}>
          {view === 'front' ? (
            <motion.main
              key="front"
              initial={reduced ? { opacity: 1 } : { opacity: 0, x: dir * -28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: -28 }}
              transition={{ duration: reduced ? 0.05 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 grid gap-6 lg:mt-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-x-8 lg:gap-y-5 short:mt-3 short:gap-y-3"
            >
              {/* Daily Word & live Seasonal Event Gazette flipper */}
              <section className="min-w-0 lg:col-start-2 lg:row-start-1" aria-labelledby="daily-heading">
                <FrontPageDeck
                  edition={edition}
                  dailyDate={dailyDate}
                  history={history}
                  today={today}
                  streak={streak}
                  maxStreak={maxStreak}
                  solvedTotal={solvedTotal}
                  canViewStats={Boolean(!guest && user)}
                  onOpenDaily={openDaily}
                />
              </section>

              {/* Core Wordle 3-pack + Focused Arcade & Party Spotlight Deck */}
              <section className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col" aria-label="Play">
                <div className="rule-thick" />
                <WordsTitle
                  className="mx-auto w-full max-w-[26rem] py-3.5 lg:max-w-none lg:gap-3 lg:py-4 short:py-3"
                  tileClassName="text-[clamp(1.7rem,8vw,2.9rem)] lg:text-[clamp(3.6rem,6.2vw,5rem)]"
                />
                <div className="rule" />

                {/* Spacious 3-pack: 1 wide showcase card per row on mobile, 3 balanced visual cards on sm+ */}
                <ul className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:mt-5 short:mt-3">
                  <CoreModeCard
                    entry={soloEntry}
                    icon={<User className="h-6 w-6" />}
                    tilt={-1.2}
                    idle={0}
                    onClick={() => openMode('solo')}
                  />
                  <CoreModeCard
                    entry={multiEntry}
                    icon={<Swords className="h-6 w-6" />}
                    tilt={1}
                    idle={1}
                    onClick={() => openMode('multiplayer')}
                  />
                  <CoreModeCard
                    entry={speedEntry}
                    icon={<Zap className="h-6 w-6" />}
                    tilt={-0.9}
                    idle={2}
                    onClick={() => launchGame('speed')}
                  />
                </ul>

                {/* Curated 1-at-a-time Arcade & Party Spotlight Deck */}
                <ArcadeSpotlightDeck
                  className="mt-5 flex-1"
                  onLaunch={launchGame}
                  onExploreAll={() => switchView('arcade')}
                />
              </section>

              {/* Today's and this month's leaders */}
              <aside className="min-w-0 lg:col-start-2 lg:row-start-2 lg:flex lg:flex-col">
                <TopPlayers
                  className="home-top-players"
                  today={stats?.todayTop ?? []}
                  month={stats?.monthTop ?? []}
                  solvedToday={stats?.wordsSolvedToday ?? null}
                  meId={user?.uid ?? null}
                />
              </aside>
            </motion.main>
          ) : (
            <motion.main
              key="arcade"
              initial={reduced ? { opacity: 1 } : { opacity: 0, x: dir * 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: 28 }}
              transition={{ duration: reduced ? 0.05 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 sm:mt-5"
            >
              <ArcadeFloor onLaunch={launchGame} />
            </motion.main>
          )}
        </AnimatePresence>
      </div>

      <DailyNewspaperModal manualOpen={paperOpen} onClose={() => setPaperOpen(false)} />
      <SettingsModal
        isOpen={modal.isOpen}
        gameType={modal.gameType}
        onClose={() => setModal({ isOpen: false, gameType: null })}
        inviteFriendId={modal.inviteFriendId}
        inviteFriendUsername={modal.inviteFriendUsername}
        prefilledPasscode={modal.prefilledPasscode}
      />
    </div>
  );
}

/**
 * Curated Front Page Spotlight Deck: displays ONE Arcade or Party game at a time
 * with an oversized icon, big visual mini-board, clear explanation, and smooth deck flipping.
 */
function ArcadeSpotlightDeck({
  onLaunch,
  onExploreAll,
  className,
}: {
  onLaunch: (id: CatalogGameId) => void;
  onExploreAll: () => void;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const { playSound } = useSound();
  const [filter, setFilter] = useState<SpotlightFilter>('all');
  const [index, setIndex] = useState(0);
  const [slideDir, setSlideDir] = useState(1);

  const deck = useMemo<CatalogGameEntry[]>(() => {
    const all = ARCADE_AND_PARTY_IDS
      .map((id) => CATALOG_BY_ID.get(id))
      .filter((g): g is CatalogGameEntry => Boolean(g));
    if (filter === 'all') return all;
    return all.filter((g) => g.category === filter);
  }, [filter]);

  const safeIndex = deck.length > 0 ? ((index % deck.length) + deck.length) % deck.length : 0;
  const game = deck[safeIndex];
  const nextGame = deck.length > 1 ? deck[(safeIndex + 1) % deck.length] : null;

  const step = useCallback(
    (delta: number) => {
      if (deck.length <= 1) return;
      playSound('click_pallo');
      setSlideDir(delta > 0 ? 1 : -1);
      setIndex((cur) => (cur + delta + deck.length) % deck.length);
    },
    [deck.length, playSound]
  );

  // Local touch swipe inside the Spotlight Deck flips cards instead of changing the whole hub tab.
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const onDeckTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    swipeRef.current = { x: t.clientX, y: t.clientY };
  };
  const onDeckTouchEnd = (e: React.TouchEvent) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    step(dx < 0 ? 1 : -1);
  };

  if (!game) return null;
  const Icon = CATALOG_ICONS[game.id];

  return (
    <div
      data-no-swipe="true"
      onTouchStart={onDeckTouchStart}
      onTouchEnd={onDeckTouchEnd}
      className={cn(
        'sheet board-paper home-mode-card relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border-2 border-ink p-4 shadow-print sm:p-5',
        className
      )}
    >
      {/* Top accent strip reflecting the currently spotlighted game */}
      <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-2 transition-colors duration-200', BAR_ACCENTS[game.accent])} />

      {/* Header bar: filter pills + Explore all */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="kicker mr-1 text-[0.7rem]">Spotlight</span>
          {(
            [
              { id: 'all', label: `All (${ARCADE_AND_PARTY_IDS.length})` },
              { id: 'party', label: 'Party' },
              { id: 'arcade', label: 'Arcade' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  playSound('click_pallo');
                  setFilter(tab.id);
                  setIndex(0);
                }}
                className={cn(
                  'rounded-full border-[1.5px] border-ink px-2.5 py-0.5 text-[0.7rem] font-extrabold transition-colors',
                  active ? 'bg-ink text-paper' : 'bg-paper text-ink hover:bg-ink/[0.06]'
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onExploreAll}
          className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-1 text-xs font-extrabold text-ink shadow-print-sm transition-transform hover:-translate-y-0.5"
        >
          All {GAME_CATALOG.length} games
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Animated single-game hero card */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${filter}-${game.id}`}
          initial={reduced ? { opacity: 1 } : { opacity: 0, x: slideDir * 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: slideDir * -24 }}
          transition={{ duration: reduced ? 0.05 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex flex-1 flex-col justify-between gap-4"
        >
          {/* Title + Oversized Icon + Genre Hook */}
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                'home-mode-icon gv-icon-alive grid h-14 w-14 shrink-0 -rotate-2 place-items-center rounded-xl border-2 border-ink shadow-print-sm sm:h-16 sm:w-16',
                ACCENTS[game.accent]
              )}
            >
              <Icon className="h-7 w-7 sm:h-8 sm:w-8" />
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-2xl font-black leading-none tracking-tight sm:text-[1.85rem]">
                  {game.title}
                </h3>
                {game.badge && <GameBadge label={game.badge} />}
              </div>
              <p className="mt-1 font-display text-sm font-extrabold text-ink sm:text-[0.95rem]">
                {game.hook}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.7rem] font-bold">
                <span className="rounded-md border border-ink/30 bg-paper px-2 py-0.5 text-ink">
                  {game.players}
                </span>
                <span className="rounded-md border border-ink/30 bg-paper px-2 py-0.5 text-ink">
                  {game.pace}
                </span>
                <span className="rounded-md border border-ink/20 bg-paper/75 px-2 py-0.5 uppercase tracking-wide text-ink-soft">
                  {game.category === 'party' ? 'Party & Social' : 'Word Arcade'}
                </span>
              </div>
            </div>
          </div>

          {/* Clickable Big Visual Stage */}
          <button
            type="button"
            onClick={() => onLaunch(game.id)}
            aria-label={`Play ${game.title}`}
            className="group block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt rounded-xl"
          >
            <GameVisual id={game.id} accent={game.accent} size="hero" />
          </button>

          {/* Clear description */}
          <p className="home-mode-body text-sm leading-relaxed text-ink-soft sm:text-[0.92rem]">
            {game.tagline}
          </p>
        </motion.div>
      </AnimatePresence>

      {/* Bottom Deck Controls + Primary Play CTA */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-ink/20 pt-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous featured game"
            className="btn-press grid h-10 w-10 place-items-center bg-card text-ink [--press:3px]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next featured game"
            className="btn-press grid h-10 w-10 place-items-center bg-card text-ink [--press:3px]"
          >
            <ArrowRight className="h-4 w-4" />
          </button>
          <div className="ml-0.5 min-w-0">
            <p className="numeral text-xs font-black text-ink">
              {safeIndex + 1} / {deck.length}
            </p>
            {nextGame && (
              <p className="truncate text-[0.7rem] font-semibold text-ink-soft">
                Next: {nextGame.title}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onLaunch(game.id)}
          className={cn('btn-press h-11 shrink-0 gap-1.5 px-5 text-sm font-black [--press:3px]', ACCENTS[game.accent])}
        >
          Play {game.title}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function CoreModeCard({
  entry,
  icon,
  onClick,
  tilt,
  idle,
}: {
  entry: CatalogGameEntry;
  icon: React.ReactNode;
  onClick: () => void;
  tilt: number;
  idle?: number;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="group sheet board-paper home-mode-card relative flex h-full w-full flex-col items-stretch justify-between gap-3 overflow-hidden rounded-xl p-4 text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none"
        style={{ '--tilt': `${tilt}deg` } as CSSProperties}
      >
        <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-1.5', BAR_ACCENTS[entry.accent])} />

        {/* Icon + Title + Hook */}
        <div className="relative z-10 flex items-start justify-between gap-2.5 pt-0.5">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={cn(
                'home-mode-icon grid h-12 w-12 shrink-0 place-items-center rounded-lg border-2 border-ink shadow-print-sm transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[var(--tilt)] group-hover:scale-110',
                ACCENTS[entry.accent]
              )}
            >
              <span className="idle-nudge grid place-items-center" style={idle != null ? ({ '--d': `${idle * 2.6 + 3}s` } as CSSProperties) : undefined}>
                {icon}
              </span>
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display text-xl font-black leading-none tracking-tight">
                  {entry.title}
                </span>
                {entry.badge && <GameBadge label={entry.badge} />}
              </div>
              <span className="mt-1 block truncate text-[0.75rem] font-extrabold text-ink-soft">
                {entry.hook}
              </span>
            </div>
          </div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-ink transition-transform duration-150 group-hover:translate-x-1" />
        </div>

        {/* Always-visible compact board visualization (mobile + desktop) */}
        <GameVisual id={entry.id} accent={entry.accent} size="compact" />

        {/* Clear explanation + metadata */}
        <div className="relative z-10 space-y-2">
          <p className="home-mode-body line-clamp-2 text-[0.8rem] leading-snug text-ink-soft">
            {entry.tagline}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-[0.66rem] font-bold">
            <span className="rounded border border-ink/25 bg-paper/90 px-1.5 py-0.5 text-ink">
              {entry.players}
            </span>
            <span className="rounded border border-ink/25 bg-paper/90 px-1.5 py-0.5 text-ink">
              {entry.pace}
            </span>
          </div>
        </div>
      </button>
    </li>
  );
}

function TopLink({
  icon: Icon,
  label,
  href,
  accent,
  badge,
  live,
}: {
  icon: LucideIcon;
  label: string;
  href: string;
  accent: CatalogAccent;
  badge?: number;
  live?: boolean;
}) {
  const router = useRouter();
  const { playSound } = useSound();
  return (
    <button
      type="button"
      onClick={() => {
        playSound('pop_tap');
        router.push(href);
      }}
      aria-label={badge ? `${label}, ${badge} new` : label}
      className={cn('btn-press relative h-9 gap-1.5 px-2.5 text-sm [--press:3px] lg:px-3', ACCENTS[accent])}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="hidden md:inline">{label}</span>
      {live && <span className="live-dot hidden lg:inline-block" aria-hidden />}
      {badge ? (
        <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full border-2 border-ink bg-pink px-1 text-[0.65rem] font-black text-on-pink">
          {badge > 9 ? '9+' : badge}
        </span>
      ) : null}
    </button>
  );
}
