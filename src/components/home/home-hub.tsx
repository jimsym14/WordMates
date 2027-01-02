'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  Gamepad2,
  Globe2,
  HelpCircle,
  LayoutGrid,
  MessageCircle,
  Newspaper,
  Palette,
  PartyPopper,
  Puzzle,
  Route,
  Shuffle,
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
import { CategoryTabGrid, buildCategoryTabs, type CategoryTabId } from '@/components/home/category-tabs';
import { GameBadge } from '@/components/home/game-badge';
import { GameVisual } from '@/components/home/game-visual';
import { GameHelpModal } from '@/components/play/game-help-modal';
import { catalogIdToHelpId } from '@/components/play/help-visualizers';
import type { HowToId } from '@/components/play/how-to';
import { cn } from '@/lib/utils';
import { Banner, NameInk } from '@/components/cosmetics/looks';
import { InlineDock } from '@/components/dock/corner-dock';
import {
  CATALOG_BY_ID,
  CATALOG_CATEGORIES,
  FRONT_PAGE_GAME_IDS,
  GAME_CATALOG,
  RECENT_GAMES_EVENT,
  catalogGameBadge,
  readRecentGames,
  recordRecentGame,
  utcDayStartMs,
  type CatalogAccent,
  type CatalogCategory,
  type CatalogGameEntry,
  type CatalogGameId,
} from '@/lib/play/catalog';
import type { GameType } from '@/types/game';

export type HubView = 'front' | 'arcade' | 'party' | 'world' | 'all';

type ModalState = {
  isOpen: boolean;
  gameType: GameType | null;
  inviteFriendId?: string;
  inviteFriendUsername?: string;
  prefilledPasscode?: string;
};

const EDITION_ORDER: readonly HubView[] = ['front', 'arcade', 'party', 'world', 'all'] as const;

const EDITION_META: Record<
  HubView,
  {
    masthead: string;
    label: string;
    mobileLabel: string;
    Icon: LucideIcon;
    activePill: string;
    activeText: string;
  }
> = {
  front: {
    masthead: 'WordMates',
    label: 'Front Page',
    mobileLabel: 'Home',
    Icon: Newspaper,
    activePill: 'bg-ink',
    activeText: 'text-paper',
  },
  arcade: {
    masthead: 'Word Arcade',
    label: 'Arcade',
    mobileLabel: 'Arcade',
    Icon: Gamepad2,
    activePill: 'bg-cobalt',
    activeText: 'text-on-cobalt',
  },
  party: {
    masthead: 'Party Table',
    label: 'Party',
    mobileLabel: 'Party',
    Icon: PartyPopper,
    activePill: 'bg-pink',
    activeText: 'text-on-pink',
  },
  world: {
    masthead: 'Knowledge & Quizzes',
    label: 'Knowledge',
    mobileLabel: 'Knowledge',
    Icon: Globe2,
    activePill: 'bg-sun',
    activeText: 'text-on-sun',
  },
  all: {
    masthead: 'All Games',
    label: `All (${GAME_CATALOG.length})`,
    mobileLabel: 'All',
    Icon: LayoutGrid,
    activePill: 'bg-ink',
    activeText: 'text-paper',
  },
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

function isHubView(v: string | null): v is HubView {
  return v === 'front' || v === 'arcade' || v === 'party' || v === 'world' || v === 'all';
}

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
  const [slideDir, setSlideDir] = useState(1);
  const [paperOpen, setPaperOpen] = useState(false);
  const launcher = usePlayLauncher();
  const [modal, setModal] = useState<ModalState>({ isOpen: false, gameType: null });
  const [helpId, setHelpId] = useState<HowToId | null>(null);
  const [recentIds, setRecentIds] = useState<CatalogGameId[]>([]);
  const [todayMs, setTodayMs] = useState(() => utcDayStartMs());

  useEffect(() => {
    const syncDay = () => setTodayMs(utcDayStartMs());
    const timer = window.setInterval(syncDay, 3_600_000);
    document.addEventListener('visibilitychange', syncDay);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncDay);
    };
  }, []);

  useEffect(() => {
    // Allow deep-linking via `/games?tab=party|world|arcade|all` or `/?tab=...` without SSR hydration mismatch.
    let target: HubView = initialView;
    try {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (isHubView(tab)) target = tab;
    } catch {
      /* ignore */
    }
    const id = window.requestAnimationFrame(() => setView(target));
    return () => window.cancelAnimationFrame(id);
  }, [initialView]);

  useEffect(() => {
    const sync = () => setRecentIds(readRecentGames());
    sync();
    window.addEventListener(RECENT_GAMES_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(RECENT_GAMES_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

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
      } else if (id === 'atlas') {
        playSound('pop_tap');
        launcher.openAtlas();
      } else if (id === 'etymology') {
        playSound('pop_tap');
        launcher.openEtymology();
      } else if (id === 'language') {
        playSound('pop_tap');
        launcher.openLanguage();
      } else if (id === 'greek') {
        playSound('pop_tap');
        launcher.openGreek();
      } else if (id === 'spanish') {
        playSound('pop_tap');
        launcher.openSpanish();
      } else if (id === 'wordsearch') {
        playSound('pop_tap');
        launcher.openWordSearch();
      } else {
        playSound('pop_tap');
        launcher.openWordGame(id);
      }
    },
    [openMode, playSound, launcher]
  );

  const switchView = useCallback(
    (next: HubView, scrollTop = false) => {
      if (next === view) {
        if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      playSound('click_pallo');
      setSlideDir(EDITION_ORDER.indexOf(next) > EDITION_ORDER.indexOf(view) ? 1 : -1);
      setView(next);
      if (scrollTop) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [view, playSound]
  );

  const openDaily = () => {
    playSound('pop_tap');
    if (today) setPaperOpen(true);
    else router.push('/daily');
  };

  // Horizontal touch swipe between editions (64px threshold, ignores horizontal scrollers & inputs).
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
    const curIdx = EDITION_ORDER.indexOf(view);
    if (dx < 0 && curIdx < EDITION_ORDER.length - 1) switchView(EDITION_ORDER[curIdx + 1]);
    else if (dx > 0 && curIdx > 0) switchView(EDITION_ORDER[curIdx - 1]);
  };

  const soloEntry = CATALOG_BY_ID.get('solo')!;
  const multiEntry = CATALOG_BY_ID.get('multiplayer')!;
  const speedEntry = CATALOG_BY_ID.get('speed')!;
  const rackEntry = CATALOG_BY_ID.get('rack')!;
  const trailEntry = CATALOG_BY_ID.get('trail')!;
  const spliceEntry = CATALOG_BY_ID.get('splice')!;

  // Smart quick-jump: only shows games played recently that live in the other editions.
  const recentOtherEditionGames = useMemo(
    () =>
      recentIds
        .filter((id) => !FRONT_PAGE_GAME_IDS.has(id))
        .map((id) => CATALOG_BY_ID.get(id))
        .filter((g): g is CatalogGameEntry => Boolean(g))
        .slice(0, 3),
    [recentIds]
  );

  // Stylized doorway cards for the 3 other editions on the Front Page.
  const doorwayTabs = useMemo(() => {
    const counts: Record<CatalogCategory, number> = { arcade: 0, party: 0, world: 0, wordle: 0 };
    for (const g of GAME_CATALOG) counts[g.category] += 1;
    const cats = CATALOG_CATEGORIES.filter((c) => c.id !== 'wordle');
    return buildCategoryTabs(cats, counts);
  }, []);

  const handleDoorwaySelect = (id: CategoryTabId) => {
    if (id === 'wordle') switchView('front', true);
    else switchView(id, true);
  };

  const handleFloorTabChange = (next: CategoryTabId) => {
    if (next === 'wordle') switchView('front', true);
    else switchView(next);
  };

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

        {/* Masthead — flips cleanly with the active newspaper edition */}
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
          <h1 className="masthead py-1 text-[clamp(2.85rem,13vw,5.4rem)] lg:py-0 lg:text-[4.5rem] short:text-[3.8rem]">
            {EDITION_META[view].masthead}
          </h1>
          <div className="rule-double mt-2 lg:mt-1" />
          <p className="py-1.5 text-[0.78rem] text-ink-soft sm:hidden">{dateline}</p>
        </header>

        {/* Active match resume strip */}
        <ActiveGameStrip className="mt-3" />

        {/* Single Unified Newspaper Edition Bar: 1 tap to Front Page, Arcade, Party, Quizzes, or All */}
        <div className="mt-3.5 flex items-center justify-center sm:mt-4">
          <div
            role="tablist"
            aria-label="WordMates editions"
            className="relative grid w-full max-w-2xl grid-cols-5 rounded-2xl border-2 border-ink bg-card p-1 shadow-print-sm"
          >
            {EDITION_ORDER.map((id) => {
              const meta = EDITION_META[id];
              const Icon = meta.Icon;
              const active = view === id;
              return (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => switchView(id)}
                  className={cn(
                    'relative z-10 flex h-10 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[0.62rem] font-black leading-none tracking-tight transition-colors sm:h-9 sm:flex-row sm:gap-1.5 sm:px-3 sm:text-[0.8rem] sm:tracking-normal',
                    active ? meta.activeText : 'text-ink hover:text-ink/75'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="home-hub-pill"
                      transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 34 }}
                      className={cn(
                        'absolute inset-0 -z-10 rounded-xl border-[1.5px] border-ink shadow-[2px_2px_0_var(--shadow-ink)]',
                        meta.activePill
                      )}
                    />
                  )}
                  <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.4} />
                  <span className="truncate sm:hidden">{meta.mobileLabel}</span>
                  <span className="hidden truncate sm:inline">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated sliding edition pages */}
        <AnimatePresence mode="wait" initial={false}>
          {view === 'front' ? (
            <motion.main
              key="front"
              initial={reduced ? { opacity: 1 } : { opacity: 0, x: slideDir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: slideDir * -24 }}
              transition={{ duration: reduced ? 0.05 : 0.18, ease: [0.22, 1, 0.36, 1] }}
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

              {/* Pure WordMates Front Page: Classic Wordle + Rack/Trail/Splice + Stylized Edition Doorways */}
              <section className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col" aria-label="Word games">
                <div className="rule-thick" />
                <WordsTitle
                  className="mx-auto w-full max-w-[26rem] py-3.5 lg:max-w-none lg:gap-3 lg:py-4 short:py-3"
                  tileClassName="text-[clamp(1.7rem,8vw,2.9rem)] lg:text-[clamp(3.6rem,6.2vw,5rem)]"
                />
                <div className="rule" />

                {/* Classic Wordle 3-pack */}
                <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-3.5 lg:mt-4 short:mt-3">
                  <CoreModeCard
                    entry={soloEntry}
                    icon={<User className="h-5 w-5 sm:h-6 sm:w-6" />}
                    tilt={-1.2}
                    idle={0}
                    todayMs={todayMs}
                    onClick={() => openMode('solo')}
                    onHelp={() => {
                      playSound('pop_tap');
                      setHelpId('solo');
                    }}
                  />
                  <CoreModeCard
                    entry={multiEntry}
                    icon={<Swords className="h-5 w-5 sm:h-6 sm:w-6" />}
                    tilt={1}
                    idle={1}
                    todayMs={todayMs}
                    onClick={() => openMode('multiplayer')}
                    onHelp={() => {
                      playSound('pop_tap');
                      setHelpId('multiplayer');
                    }}
                  />
                  <CoreModeCard
                    entry={speedEntry}
                    icon={<Zap className="h-5 w-5 sm:h-6 sm:w-6" />}
                    tilt={-0.9}
                    idle={2}
                    todayMs={todayMs}
                    onClick={() => launchGame('speed')}
                    onHelp={() => {
                      playSound('pop_tap');
                      setHelpId('speed');
                    }}
                  />
                </ul>

                {/* Word Sprints: Rack, Trail & Splice right on the Front Page */}
                <div className="mt-5">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="kicker text-[0.72rem]">Word Sprints</span>
                      <span className="hidden text-xs font-semibold text-ink-soft sm:inline">
                        · Quick solo, bot &amp; 1v1 rounds
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchView('arcade', true)}
                      className="inline-flex items-center gap-1 text-xs font-extrabold text-ink underline decoration-ink/40 underline-offset-4 transition-colors hover:text-cobalt hover:decoration-cobalt"
                    >
                      Word Search &amp; Headlines
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-3.5">
                    <CoreModeCard
                      entry={rackEntry}
                      icon={<Shuffle className="h-5 w-5 sm:h-6 sm:w-6" />}
                      tilt={1.1}
                      idle={0}
                      todayMs={todayMs}
                      onClick={() => launchGame('rack')}
                      onHelp={() => {
                        playSound('pop_tap');
                        setHelpId(catalogIdToHelpId('rack'));
                      }}
                    />
                    <CoreModeCard
                      entry={trailEntry}
                      icon={<Route className="h-5 w-5 sm:h-6 sm:w-6" />}
                      tilt={-1}
                      idle={1}
                      todayMs={todayMs}
                      onClick={() => launchGame('trail')}
                      onHelp={() => {
                        playSound('pop_tap');
                        setHelpId(catalogIdToHelpId('trail'));
                      }}
                    />
                    <CoreModeCard
                      entry={spliceEntry}
                      icon={<Puzzle className="h-5 w-5 sm:h-6 sm:w-6" />}
                      tilt={0.9}
                      idle={2}
                      todayMs={todayMs}
                      onClick={() => launchGame('splice')}
                      onHelp={() => {
                        playSound('pop_tap');
                        setHelpId(catalogIdToHelpId('splice'));
                      }}
                    />
                  </ul>
                </div>

                {/* Smart personal shortcut: only surfaces recently played games from other editions */}
                {recentOtherEditionGames.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <span className="kicker text-[0.68rem]">Jump back in</span>
                    <div className="scrollbar-none -my-1 flex gap-2 overflow-x-auto px-0.5 py-1.5">
                      {recentOtherEditionGames.map((g) => {
                        const Icon = CATALOG_ICONS[g.id];
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => launchGame(g.id)}
                            className="sheet-flat board-paper inline-flex shrink-0 items-center gap-2 rounded-xl border-2 border-ink px-2.5 py-1.5 text-left transition-transform hover:-translate-y-0.5"
                          >
                            <span className={cn('grid h-6 w-6 place-items-center rounded-md border-[1.5px] border-ink', ACCENTS[g.accent])}>
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="font-display text-xs font-extrabold leading-none">{g.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* More Editions: Stylized Print-Press Doorways to Arcade, Party, Quizzes & All Games */}
                <div className="sheet board-paper mt-5 flex flex-col gap-3 rounded-2xl border-2 border-ink p-4 shadow-print sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="kicker text-[0.7rem]">More Editions</p>
                      <h2 className="mt-0.5 font-display text-xl font-black leading-tight sm:text-2xl">
                        Explore the rest of the paper
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchView('all', true)}
                      className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-card px-3 py-1 text-xs font-extrabold text-ink shadow-[2px_2px_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5"
                    >
                      All {GAME_CATALOG.length} games
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <CategoryTabGrid
                    items={doorwayTabs}
                    activeId={null}
                    onSelect={handleDoorwaySelect}
                    variant="doorway"
                    ariaLabel="More game editions"
                  />
                </div>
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
              key={view}
              initial={reduced ? { opacity: 1 } : { opacity: 0, x: slideDir * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: slideDir * -24 }}
              transition={{ duration: reduced ? 0.05 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="mt-4 sm:mt-5"
            >
              <ArcadeFloor
                activeTab={view}
                onTabChange={handleFloorTabChange}
                onBackToFront={() => switchView('front', true)}
                showCategoryGrid={false}
                onLaunch={launchGame}
              />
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

function CoreModeCard({
  entry,
  icon,
  onClick,
  onHelp,
  tilt,
  idle,
  todayMs,
}: {
  entry: CatalogGameEntry;
  icon: React.ReactNode;
  onClick: () => void;
  onHelp: () => void;
  tilt: number;
  idle?: number;
  todayMs?: number;
}) {
  const badge = catalogGameBadge(entry, todayMs);
  return (
    <li className="relative">
      <button
        type="button"
        onClick={onClick}
        className="group sheet board-paper home-mode-card relative flex h-full w-full flex-col items-stretch justify-between gap-2.5 overflow-hidden rounded-xl p-3.5 text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none sm:gap-3 sm:p-4"
        style={{ '--tilt': `${tilt}deg` } as CSSProperties}
      >
        <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-1.5', BAR_ACCENTS[entry.accent])} />

        {/* Icon + Title + Hook */}
        <div className="relative z-10 flex flex-col gap-1.5 pt-0.5">
          <div className="flex items-center gap-2.5 pr-9">
            <span
              className={cn(
                'home-mode-icon grid h-10 w-10 shrink-0 place-items-center rounded-lg border-2 border-ink shadow-print-sm transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[var(--tilt)] group-hover:scale-110',
                ACCENTS[entry.accent]
              )}
            >
              <span className="idle-nudge grid place-items-center" style={idle != null ? ({ '--d': `${idle * 2.6 + 3}s` } as CSSProperties) : undefined}>
                {icon}
              </span>
            </span>
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="truncate font-display text-base font-black leading-tight tracking-tight sm:text-[1.02rem] xl:text-lg">
                {entry.title}
              </span>
              {badge && <GameBadge label={badge} />}
            </div>
          </div>
          <span className="block line-clamp-1 text-[0.74rem] font-extrabold text-ink-soft">
            {entry.hook}
          </span>
        </div>

        {/* Always-visible compact board visualization (mobile + desktop) */}
        <GameVisual id={entry.id} accent={entry.accent} size="compact" />

        {/* Concise metadata line */}
        <div className="relative z-10 flex items-center justify-between gap-2 text-[0.7rem] font-extrabold text-ink-soft sm:text-[0.72rem]">
          <span>{entry.players} · {entry.pace}</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-ink transition-transform duration-150 group-hover:translate-x-1" />
        </div>
      </button>

      <button
        type="button"
        onClick={onHelp}
        aria-label={`How to play ${entry.title}`}
        title={`How to play ${entry.title}`}
        className="absolute right-2.5 top-3.5 z-20 grid h-7 w-7 place-items-center rounded-full border-[1.5px] border-ink bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5 hover:bg-sun hover:text-on-sun active:translate-x-px active:translate-y-px active:shadow-none sm:right-3 sm:top-4"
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
