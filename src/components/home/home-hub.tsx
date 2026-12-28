'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Gamepad2,
  HelpCircle,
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
import { CategoryTabGrid, buildCategoryTabs } from '@/components/home/category-tabs';
import { GameBadge } from '@/components/home/game-badge';
import { GameVisual } from '@/components/home/game-visual';
import { GameHelpModal } from '@/components/play/game-help-modal';
import { catalogIdToHelpId } from '@/components/play/help-visualizers';
import type { HowToId } from '@/components/play/how-to';
import { cn } from '@/lib/utils';
import { Banner, NameInk } from '@/components/cosmetics/looks';
import { InlineDock } from '@/components/dock/corner-dock';
import {
  ARCADE_AND_PARTY_IDS,
  CATALOG_BY_ID,
  CATALOG_CATEGORIES,
  GAME_CATALOG,
  recordRecentGame,
  type CatalogAccent,
  type CatalogCategory,
  type CatalogGameEntry,
  type CatalogGameId,
} from '@/lib/play/catalog';
import type { GameType } from '@/types/game';

type HubView = 'front' | 'arcade';
type FrontCategoryId = Exclude<CatalogCategory, 'wordle'>;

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
  const [helpId, setHelpId] = useState<HowToId | null>(null);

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
                    onHelp={() => {
                      playSound('pop_tap');
                      setHelpId('solo');
                    }}
                  />
                  <CoreModeCard
                    entry={multiEntry}
                    icon={<Swords className="h-6 w-6" />}
                    tilt={1}
                    idle={1}
                    onClick={() => openMode('multiplayer')}
                    onHelp={() => {
                      playSound('pop_tap');
                      setHelpId('multiplayer');
                    }}
                  />
                  <CoreModeCard
                    entry={speedEntry}
                    icon={<Zap className="h-6 w-6" />}
                    tilt={-0.9}
                    idle={2}
                    onClick={() => launchGame('speed')}
                    onHelp={() => {
                      playSound('pop_tap');
                      setHelpId('speed');
                    }}
                  />
                </ul>

                {/* Curated 1-at-a-time Arcade & Party Spotlight Deck */}
                <ArcadeSpotlightDeck
                  className="mt-5 flex-1"
                  onLaunch={launchGame}
                  onHelp={(id) => {
                    playSound('pop_tap');
                    setHelpId(catalogIdToHelpId(id));
                  }}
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
      <GameHelpModal
        open={helpId !== null}
        onClose={() => setHelpId(null)}
        id={helpId ?? 'solo'}
        fixed
      />
    </div>
  );
}

/**
 * Front Page Category Deck: 1 page per category (Party · 6, Arcade · 5, World & Quiz · 3)
 * showing all games in that category as animated showcase cards with instant prev/next category flipping.
 */
function ArcadeSpotlightDeck({
  onLaunch,
  onHelp,
  onExploreAll,
  className,
}: {
  onLaunch: (id: CatalogGameId) => void;
  onHelp: (id: CatalogGameId) => void;
  onExploreAll: () => void;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const { playSound } = useSound();
  const categories = useMemo(
    () => CATALOG_CATEGORIES.filter((c): c is (typeof CATALOG_CATEGORIES)[number] & { id: FrontCategoryId } => c.id !== 'wordle'),
    []
  );
  const [catIdx, setCatIdx] = useState(0);
  const [slideDir, setSlideDir] = useState(1);

  const activeCat = categories[catIdx] ?? categories[0];
  const prevCat = categories[(catIdx - 1 + categories.length) % categories.length];
  const nextCat = categories[(catIdx + 1) % categories.length];

  const gamesByCat = useMemo(() => {
    const map: Record<FrontCategoryId, CatalogGameEntry[]> = { arcade: [], party: [], world: [] };
    for (const id of ARCADE_AND_PARTY_IDS) {
      const entry = CATALOG_BY_ID.get(id);
      if (entry && entry.category !== 'wordle') map[entry.category].push(entry);
    }
    return map;
  }, []);

  const tabItems = useMemo(
    () =>
      buildCategoryTabs(categories, {
        arcade: gamesByCat.arcade.length,
        party: gamesByCat.party.length,
        world: gamesByCat.world.length,
        wordle: 0,
      }),
    [categories, gamesByCat]
  );

  const games = gamesByCat[activeCat.id] ?? [];

  const selectCat = (nextIdx: number) => {
    const wrapped = (nextIdx + categories.length) % categories.length;
    if (wrapped === catIdx) return;
    playSound('click_pallo');
    setSlideDir(nextIdx > catIdx ? 1 : -1);
    setCatIdx(wrapped);
  };

  return (
    <div
      data-no-swipe="true"
      className={cn(
        'sheet board-paper relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border-2 border-ink p-4 shadow-print sm:p-5',
        className
      )}
    >
      {/* Header: Stylized Category Tile Buttons + Explore all */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="kicker text-[0.7rem]">Pick a Floor</p>
          <button
            type="button"
            onClick={onExploreAll}
            className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-card px-2.5 py-1 text-xs font-extrabold text-ink shadow-[2px_2px_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5"
          >
            All {GAME_CATALOG.length} games
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <CategoryTabGrid
          items={tabItems}
          activeId={activeCat.id}
          onSelect={(id) => {
            const idx = categories.findIndex((c) => c.id === id);
            if (idx >= 0) selectCat(idx);
          }}
          variant="front-deck"
          ariaLabel="More games by category"
        />
      </div>

      {/* Active Category Blurb */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-dashed border-ink/15 pb-2.5">
        <div>
          <h3 className="font-display text-xl font-black leading-none sm:text-2xl">{activeCat.label}</h3>
          <p className="mt-1 text-xs font-semibold text-ink-soft">{activeCat.blurb}</p>
        </div>
        <span className="numeral text-xs font-black text-ink-soft">
          Page {catIdx + 1} / {categories.length}
        </span>
      </div>

      {/* Category Games Grid: all games in this category at once! */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.ul
          key={activeCat.id}
          initial={reduced ? { opacity: 1 } : { opacity: 0, x: slideDir * 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: slideDir * -20 }}
          transition={{ duration: reduced ? 0.05 : 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {games.map((game, idx) => {
            const Icon = CATALOG_ICONS[game.id];
            const tilt = idx % 2 ? 1 : -1;
            return (
              <li key={game.id} className="relative">
                <button
                  type="button"
                  onClick={() => onLaunch(game.id)}
                  className="group relative flex h-full w-full flex-col justify-between gap-2.5 overflow-hidden rounded-xl border-2 border-ink bg-card p-3.5 text-left shadow-print-sm transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_var(--shadow-ink)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                  style={{ '--tilt': `${tilt}deg` } as CSSProperties}
                >
                  <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-1.5', BAR_ACCENTS[game.accent])} />

                  <div className="flex items-start justify-between gap-2 pr-8 pt-0.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={cn(
                          'home-mode-icon gv-icon-alive grid h-11 w-11 shrink-0 place-items-center rounded-lg border-2 border-ink shadow-print-sm transition-transform duration-300 group-hover:rotate-[var(--tilt)] group-hover:scale-110',
                          ACCENTS[game.accent]
                        )}
                        style={{ '--d': `${idx * 550}ms` } as CSSProperties}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-lg font-black leading-none tracking-tight">
                            {game.title}
                          </span>
                          {game.badge && <GameBadge label={game.badge} delay={idx * 120} />}
                        </div>
                        <span className="mt-1 block truncate text-[0.72rem] font-extrabold text-ink-soft">
                          {game.hook}
                        </span>
                      </div>
                    </div>
                  </div>

                  <GameVisual id={game.id} accent={game.accent} size="compact" />

                  <div className="flex items-center justify-between text-[0.7rem] font-extrabold text-ink-soft">
                    <span>{game.players} · {game.pace}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink transition-transform duration-150 group-hover:translate-x-0.5" />
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onHelp(game.id)}
                  aria-label={`How to play ${game.title}`}
                  title={`How to play ${game.title}`}
                  className="absolute right-2.5 top-3.5 z-20 grid h-7 w-7 place-items-center rounded-full border-[1.5px] border-ink bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5 hover:bg-sun hover:text-on-sun active:translate-x-px active:translate-y-px active:shadow-none"
                >
                  <HelpCircle className="h-3.5 w-3.5" strokeWidth={2.6} />
                </button>
              </li>
            );
          })}
        </motion.ul>
      </AnimatePresence>

      {/* Bottom Category Page Flipper */}
      <div className="flex items-center justify-between gap-2 border-t-2 border-dashed border-ink/15 pt-3">
        <button
          type="button"
          onClick={() => selectCat(catIdx - 1)}
          className="btn-press h-9 gap-1.5 bg-card px-3 text-xs font-black text-ink [--press:3px]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {prevCat.shortLabel}
        </button>

        <div className="flex items-center gap-1.5" aria-hidden>
          {categories.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => selectCat(idx)}
              aria-label={`Show ${c.label}`}
              className={cn(
                'h-2.5 rounded-full border border-ink transition-all',
                idx === catIdx ? 'w-7 bg-ink' : 'w-2.5 bg-paper hover:bg-ink/30'
              )}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => selectCat(catIdx + 1)}
          className="btn-press h-9 gap-1.5 bg-ink px-3 text-xs font-black text-paper [--press:3px]"
        >
          {nextCat.shortLabel}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function CoreModeCard({
  entry,
  icon,
  onClick,
  onHelp,
  tilt,
  idle,
}: {
  entry: CatalogGameEntry;
  icon: React.ReactNode;
  onClick: () => void;
  onHelp: () => void;
  tilt: number;
  idle?: number;
}) {
  return (
    <li className="relative">
      <button
        type="button"
        onClick={onClick}
        className="group sheet board-paper home-mode-card relative flex h-full w-full flex-col items-stretch justify-between gap-3 overflow-hidden rounded-xl p-4 text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none"
        style={{ '--tilt': `${tilt}deg` } as CSSProperties}
      >
        <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-1.5', BAR_ACCENTS[entry.accent])} />

        {/* Icon + Title + Hook */}
        <div className="relative z-10 flex items-start justify-between gap-2.5 pr-8 pt-0.5">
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
        </div>

        {/* Always-visible compact board visualization (mobile + desktop) */}
        <GameVisual id={entry.id} accent={entry.accent} size="compact" />

        {/* Concise metadata line */}
        <div className="relative z-10 flex items-center justify-between gap-2 text-[0.72rem] font-extrabold text-ink-soft">
          <span>{entry.players} · {entry.pace}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink transition-transform duration-150 group-hover:translate-x-1" />
        </div>
      </button>

      <button
        type="button"
        onClick={onHelp}
        aria-label={`How to play ${entry.title}`}
        title={`How to play ${entry.title}`}
        className="absolute right-3 top-4 z-20 grid h-7 w-7 place-items-center rounded-full border-[1.5px] border-ink bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5 hover:bg-sun hover:text-on-sun active:translate-x-px active:translate-y-px active:shadow-none"
      >
        <HelpCircle className="h-3.5 w-3.5" strokeWidth={2.6} />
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
