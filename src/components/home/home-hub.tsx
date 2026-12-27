'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Ban,
  Compass,
  Drama,
  Flag,
  Flame,
  Gamepad2,
  Globe2,
  Grid2x2,
  HelpCircle,
  KeyRound,
  LayoutGrid,
  MessageCircle,
  Newspaper,
  Palette,
  Puzzle,
  Radio,
  Route,
  Shuffle,
  Sparkles,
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
import { ArcadeFloor } from '@/components/home/arcade-floor';
import { cn } from '@/lib/utils';
import { Banner, NameInk } from '@/components/cosmetics/looks';
import { InlineDock } from '@/components/dock/corner-dock';
import { ModeArt } from '@/components/play/mode-meta';
import { GAME_CATALOG, recordRecentGame, type CatalogGameId } from '@/lib/play/catalog';
import type { GameType } from '@/types/game';

type HubView = 'front' | 'arcade';

type ModalState = {
  isOpen: boolean;
  gameType: GameType | null;
  inviteFriendId?: string;
  inviteFriendUsername?: string;
  prefilledPasscode?: string;
};

const ACCENTS = {
  pink: 'bg-pink text-on-pink',
  cobalt: 'bg-cobalt text-on-cobalt',
  kelly: 'bg-kelly text-on-kelly',
  sun: 'bg-sun text-on-sun',
  tomato: 'bg-tomato text-on-tomato',
} as const;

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

  // Horizontal touch swipe between Front Page ⇄ Arcade & Party (64px threshold, ignores horizontal scrollers & inputs).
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

              {/* Core Wordle 3-pack + Arcade & Party Portal showcase */}
              <section className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex lg:flex-col" aria-label="Play">
                <div className="rule-thick" />
                <WordsTitle
                  className="mx-auto w-full max-w-[26rem] py-3.5 lg:max-w-none lg:gap-3 lg:py-4 short:py-3"
                  tileClassName="text-[clamp(1.7rem,8vw,2.9rem)] lg:text-[clamp(3.6rem,6.2vw,5rem)]"
                />
                <div className="rule" />

                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:mt-5 short:mt-3">
                  <CoreModeCard
                    icon={<User className="h-6 w-6" />}
                    title="Solo"
                    body="You vs. yourself"
                    meta="1 player · Chill"
                    accent="pink"
                    tilt={-0.8}
                    idle={0}
                    art={<ModeArt mode="classic" className="origin-left scale-90" />}
                    onClick={() => openMode('solo')}
                  />
                  <CoreModeCard
                    icon={<Swords className="h-6 w-6" />}
                    title="Multiplayer"
                    body="PvP, co-op, ranked"
                    meta="2 players · Turns"
                    accent="cobalt"
                    tilt={0.6}
                    idle={1}
                    art={<ModeArt mode="classic" className="origin-left scale-90" />}
                    onClick={() => openMode('multiplayer')}
                  />
                  <CoreModeCard
                    icon={<Zap className="h-6 w-6" />}
                    title="Speed"
                    body="Panic, but fun"
                    meta="1–2 · Timed"
                    accent="tomato"
                    tilt={-0.5}
                    idle={2}
                    wideOnPhone
                    art={<ModeArt mode="speed" className="origin-left scale-90" />}
                    onClick={() => launchGame('speed')}
                  />
                </ul>

                {/* Arcade & Party Floor showcase portal */}
                <div className="mt-5 flex-1 lg:mt-5">
                  <div className="sheet board-paper home-mode-card relative flex h-full flex-col justify-between gap-4 overflow-hidden rounded-xl border-2 border-ink p-4 shadow-print sm:p-5">
                    <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="kicker text-xs">14 more ways to play</p>
                        <h3 className="mt-0.5 font-display text-2xl font-black leading-tight sm:text-[1.65rem]">
                          Arcade &amp; Party Floor
                        </h3>
                        <p className="home-mode-body mt-1 text-sm text-ink-soft">
                          Crosswords, anagrams, trails, splice, 21Q, Imposter, Redacted, Flags, Outlines, Pop Press, Hot Type, Headlines, Dial In &amp; Press Desk.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchView('arcade')}
                        className="btn-press h-10 shrink-0 gap-1.5 bg-tomato px-4 text-sm text-on-tomato [--press:3px]"
                      >
                        Explore all
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>

                    {/* All 14 arcade/party icon chips (exact 2×7 grid on desktop!) */}
                    <div className="relative z-10 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                      {(
                        [
                          { id: 'crossword' as const, label: 'Crossword', Icon: Grid2x2, accent: 'cobalt' as const },
                          { id: 'rack' as const, label: 'Rack', Icon: Shuffle, accent: 'sun' as const },
                          { id: 'trail' as const, label: 'Trail', Icon: Route, accent: 'kelly' as const },
                          { id: 'splice' as const, label: 'Splice', Icon: Puzzle, accent: 'cobalt' as const },
                          { id: 'asks' as const, label: '21Q', Icon: HelpCircle, accent: 'pink' as const },
                          { id: 'imposter' as const, label: 'Imposter', Icon: Drama, accent: 'tomato' as const },
                          { id: 'taboo' as const, label: 'Redacted', Icon: Ban, accent: 'sun' as const },
                          { id: 'flags' as const, label: 'Flags', Icon: Flag, accent: 'cobalt' as const },
                          { id: 'outline' as const, label: 'Borderline', Icon: Globe2, accent: 'kelly' as const },
                          { id: 'quiz' as const, label: 'Pop Press', Icon: Sparkles, accent: 'pink' as const },
                          { id: 'bomb' as const, label: 'Hot Type', Icon: Flame, accent: 'tomato' as const },
                          { id: 'connections' as const, label: 'Headlines', Icon: LayoutGrid, accent: 'cobalt' as const },
                          { id: 'wavelength' as const, label: 'Dial In', Icon: Radio, accent: 'sun' as const },
                          { id: 'spymaster' as const, label: 'Press Desk', Icon: KeyRound, accent: 'kelly' as const },
                        ]
                      ).map(({ id, label, Icon, accent }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => launchGame(id)}
                          className="group flex flex-col items-center gap-1.5 rounded-lg border-2 border-ink bg-paper/90 p-2 text-center shadow-print-sm transition-transform hover:-translate-y-0.5 active:translate-y-0"
                        >
                          <span className={cn('grid h-9 w-9 place-items-center rounded-md border-[1.5px] border-ink transition-transform group-hover:scale-110', ACCENTS[accent])}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="truncate text-[0.7rem] font-extrabold leading-none text-ink">{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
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

function CoreModeCard({
  icon,
  title,
  body,
  meta,
  onClick,
  accent,
  tilt,
  wideOnPhone,
  idle,
  art,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  meta: string;
  onClick: () => void;
  accent: keyof typeof ACCENTS;
  tilt: number;
  wideOnPhone?: boolean;
  idle?: number;
  art?: React.ReactNode;
}) {
  return (
    <li className={cn(wideOnPhone && 'col-span-2 sm:col-span-1')}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'group sheet board-paper home-mode-card relative flex h-full w-full flex-col items-stretch justify-between gap-3.5 overflow-hidden p-4 text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none sm:gap-4 sm:p-5 lg:gap-3 lg:p-4',
          wideOnPhone && 'max-sm:flex-row max-sm:items-center'
        )}
        style={{ '--tilt': `${tilt}deg` } as CSSProperties}
      >
        <span className="relative z-10 flex items-start justify-between">
          <span
            className={cn(
              'home-mode-icon grid h-12 w-12 shrink-0 place-items-center rounded-md border-2 border-ink shadow-print-sm transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[var(--tilt)] group-hover:scale-110 sm:h-13 sm:w-13 lg:h-11 lg:w-11',
              ACCENTS[accent]
            )}
          >
            <span className="idle-nudge grid place-items-center" style={idle != null ? ({ '--d': `${idle * 2.6 + 3}s` } as CSSProperties) : undefined}>
              {icon}
            </span>
          </span>
          <ArrowRight className={cn('mt-1 h-5 w-5 shrink-0 transition-transform duration-150 group-hover:translate-x-1', wideOnPhone && 'max-sm:hidden')} />
        </span>
        {art && <span className="relative z-10 hidden min-h-0 items-center lg:flex">{art}</span>}
        <span className={cn('relative z-10 min-w-0', wideOnPhone && 'max-sm:flex-1')}>
          <span className="block font-display text-[1.25rem] font-extrabold leading-[1.05] sm:text-[1.3rem] xl:text-[1.4rem]">
            {title}
          </span>
          <span className="home-mode-body mt-1 block truncate text-[0.86rem] leading-snug text-ink-soft">{body}</span>
          <span className="mt-2 inline-block rounded border border-ink/25 bg-paper/90 px-1.5 py-0.5 text-[0.65rem] font-bold text-ink">
            {meta}
          </span>
        </span>
        {wideOnPhone && <ArrowRight className="relative z-10 h-5 w-5 shrink-0 sm:hidden" />}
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
  accent: keyof typeof ACCENTS;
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
