'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { WordsTitle } from '@/components/words-title';
import { useRouter } from 'next/navigation';
import { ArrowRight, Compass, HelpCircle, Puzzle, Route, Shuffle, Store, Swords, Trophy, User, Zap , type LucideIcon } from 'lucide-react';
import { WORD_GAMES, type WordGameId } from '@/lib/play/modes';
import { usePlayLauncher } from '@/components/play/play-launcher';
import { useRewards } from '@/components/rewards-provider';
import { levelForXp } from '@/lib/rewards/catalog';

import { SettingsModal } from '@/components/settings-modal';
import { UserMenu } from '@/components/user-menu';
import { useFirebase } from '@/components/firebase-provider';
import { useOnlinePlayers } from '@/hooks/use-online-players';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { useSound } from '@/components/sound-provider';
import { useOverviewStats } from '@/hooks/use-overview-stats';
import { DailyNewspaperModal } from '@/components/daily/daily-newspaper-modal';
import { useDailyStats } from '@/hooks/use-daily-stats';
import { getDailyEditionNumber } from '@/lib/daily-word';
import { isGuestProfile } from '@/types/user';
import { StreakLine, TopPlayers, WeekStrip } from '@/components/home/podium';
import { cn } from '@/lib/utils';
import { Banner, NameInk } from '@/components/cosmetics/looks';
import { InlineDock } from '@/components/dock/corner-dock';
import type { GameType } from '@/types/game';

type ModalState = {
  isOpen: boolean;
  gameType: GameType | null;
  inviteFriendId?: string;
  inviteFriendUsername?: string;
  prefilledPasscode?: string;
};


export default function FrontPage() {
  const router = useRouter();
  const { profile, user } = useFirebase();
  const { playSound } = useSound();
  const rewards = useRewards();
  const { count: liveCount, live } = useOnlinePlayers();
  const { openFriendsModal, pendingRequestCount, unreadChatCount, setOnOpenInviteSettings } = useFriendsModal();
  const { stats } = useOverviewStats(user?.uid ?? null);
  const { streak, maxStreak, history, dailyDate } = useDailyStats(profile);

  const [paperOpen, setPaperOpen] = useState(false);
  const launcher = usePlayLauncher();
  const [modal, setModal] = useState<ModalState>({ isOpen: false, gameType: null });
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
  const unread = pendingRequestCount + unreadChatCount;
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

  const lead = today
    ? today.result === 'won'
      ? {
          kicker: `No. ${edition}`,
          headline: `Solved in ${today.guesses}`,
          body: `${streak}-day streak`,
          cta: 'See results',
        }
      : {
          kicker: `No. ${edition}`,
          headline: 'Missed today',
          body: 'Streak reset',
          cta: 'See the answer',
        }
    : {
        kicker: `No. ${edition}`,
        headline: 'The Daily Word',
        body: streak > 0 ? `${streak}-day streak on the line` : '',
        cta: 'Play',
      };

  const openMode = (type: GameType) => {
    playSound('pop_tap');
    setModal({ isOpen: true, gameType: type });
  };

  const openDaily = () => {
    playSound('pop_tap');
    if (today) setPaperOpen(true);
    else router.push('/daily');
  };

  return (
    <div className="relative min-h-[100dvh] pb-safe">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 xl:max-w-[76rem] lg:pb-6 short:pb-3">
        {/* Top bar: reader, social, theme */}
        <div className="flex items-center gap-2 pt-safe">
          <div className="flex min-w-0 flex-1 py-3 lg:py-2 short:py-1.5">
            <Banner
              banner={rewards.equipped?.banner}
              className="flex w-full min-w-0 items-center gap-2.5 !overflow-visible rounded-lg border-2 border-ink py-1.5 pl-1.5 pr-1.5 shadow-print-sm"
            >
              <UserMenu variant="icon" className="relative h-10 w-10 shrink-0" />
              <div className="relative min-w-0 rounded-md border-[1.5px] border-ink bg-paper/95 px-2.5 py-1 leading-tight">
                <p className="truncate font-semibold">
                  <NameInk ink={rewards.equipped?.ink}>{name}</NameInk>
                </p>
                {rewards.state && (
                  <p className="text-xs text-ink-soft">
                    Level {levelForXp(rewards.state.xp)} · {rewards.state.coins} ¢
                  </p>
                )}
              </div>
              <InlineDock className="relative ml-auto shrink-0" />
            </Banner>
          </div>
        </div>

        {/* Masthead */}
        <header className="pt-2 text-center lg:pt-0">
          <div className="rule-thick" />
          <div className="flex items-center justify-between gap-3 py-1.5 text-[0.78rem] text-ink-soft">
            <span className="font-display italic">No. {edition}</span>
            <span className="hidden sm:inline">{dateline}</span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="live-dot" aria-hidden />
              {readers != null ? `${readers.toLocaleString()} online` : 'Live'}
            </span>
          </div>
          <h1 className="masthead py-1 text-[clamp(3.1rem,15vw,6.2rem)] lg:py-0 lg:text-[4.6rem] short:text-[3.8rem]">WordMates</h1>
          <div className="rule-double mt-2 lg:mt-1" />
          <p className="py-2 text-[0.8rem] text-ink-soft sm:hidden">{dateline}</p>
        </header>

        <main className="mt-5 grid gap-6 lg:mt-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-x-8 lg:gap-y-4 short:mt-3 short:gap-y-3">
          {/* Daily Word, with your week and streak: first on phones, top-right on desktop */}
          <section className="min-w-0 lg:col-start-2 lg:row-start-1" aria-labelledby="daily-heading">
            <div className="sheet relative overflow-hidden p-5 short:p-4">
              <span className="halftone idle-drift pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-70" aria-hidden />
              <span className="relative flex items-baseline justify-between gap-3">
                <span className="kicker text-base">{lead.kicker}</span>
                {today && (
                  <span className={cn('stamp text-xs', today.result === 'won' ? 'text-kelly' : 'text-tomato')}>
                    {today.result === 'won' ? 'Solved' : 'Missed'}
                  </span>
                )}
              </span>
              <h2
                id="daily-heading"
                className="relative mt-1 font-display text-[clamp(1.9rem,6vw,2.5rem)] font-extrabold leading-[1.02] tracking-[-0.01em] [font-variation-settings:'SOFT'_50,'opsz'_144] lg:text-[2.2rem] short:text-[1.9rem]"
              >
                {lead.headline}
              </h2>

              <WeekStrip history={history} todayKey={dailyDate} className="relative mt-4 short:mt-3" />
              <div className="relative mt-3">
                <StreakLine
                  streak={streak}
                  best={maxStreak}
                  solved={solvedTotal}
                  action={
                    !guest && user ? (
                      <button
                        type="button"
                        onClick={() => {
                          playSound('pop_tap');
                          router.push('/statistics');
                        }}
                        className="shrink-0 self-center text-sm font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-pink"
                      >
                        All stats
                      </button>
                    ) : null
                  }
                />
              </div>

              <button type="button" onClick={openDaily} className="btn-press group relative mt-4 h-12 w-full bg-pink px-5 text-on-pink [--press:4px] short:mt-3 short:h-11">
                {lead.cta}
                <span className={cn(!today && 'idle-lean')}>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            </div>
          </section>

          {/* Play: the WORDS row is the section title */}
          <section className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1" aria-label="Play">
            <div className="rule-thick" />
            <WordsTitle
              className="mx-auto max-w-[26rem] py-4 lg:max-w-[23rem] lg:py-2.5 short:max-w-[20rem] short:py-2"
              tileClassName="text-[clamp(1.7rem,8vw,2.9rem)] lg:text-[2.1rem] short:text-[1.8rem]"
            />
            <div className="rule" />

            {/* Classic: the guessing grid */}
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:mt-4 short:mt-3">
              <ModeCard icon={<User className="h-6 w-6" />} title="Solo" body="4, 5 or 6 letters" accent="pink" onClick={() => openMode('solo')} tilt={-0.8} idle={0} />
              <ModeCard icon={<Swords className="h-6 w-6" />} title="Multiplayer" body="Invite, or open a lobby" accent="cobalt" onClick={() => openMode('multiplayer')} tilt={0.6} idle={1} />
              <ModeCard
                icon={<Zap className="h-6 w-6" />}
                title="Speed"
                body="Two minutes, many words"
                accent="tomato"
                onClick={() => {
                  playSound('pop_tap');
                  router.push('/speed');
                }}
                tilt={-0.5}
                idle={2}
                wideOnPhone
              />
            </ul>

            {/* Word games: solo, against the bot, a friend, or together */}
            <h3 className="mt-7 flex items-baseline justify-between border-b border-ink/25 pb-1.5 lg:mt-5 short:mt-3">
              <span className="font-display text-xl font-bold italic">More games</span>
              <span className="text-xs text-ink-soft">Solo, bot, versus or co-op</span>
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 short:mt-2.5">
              {WORD_GAMES.map((g, i) => (
                <ModeCard
                  key={g.id}
                  icon={GAME_ICONS[g.id]}
                  title={g.name}
                  body={g.blurb}
                  accent={g.accent}
                  onClick={() => {
                    playSound('pop_tap');
                    launcher.openWordGame(g.id);
                  }}
                  tilt={i % 2 ? 0.7 : -0.7}
                  idle={3 + i}
                  compact
                />
              ))}
            </ul>

            {/* Phones get these in the bottom tab bar instead. */}
            <ul className="mt-7 hidden grid-cols-3 gap-4 sm:grid lg:mt-5 short:mt-3">
              <QuickLink
                icon={Compass}
                title="Open lobbies"
                body={readers ? `${readers.toLocaleString()} online now` : 'Jump into a public game'}
                live={Boolean(readers)}
                href="/lobbies"
                accent="kelly"
                tilt={-1}
              />
              <QuickLink
                icon={Trophy}
                title="Standings"
                body={rewards.state?.rating ? `Your rating ${rewards.state.rating.elo}` : 'Ratings and levels'}
                href="/leaderboard"
                accent="sun"
                tilt={0.8}
              />
              <QuickLink
                icon={Store}
                title="Market"
                body={rewards.state ? `${rewards.state.coins} coins to spend` : 'Themes, frames, tiles'}
                href="/market"
                accent="pink"
                tilt={-0.6}
              />
            </ul>
          </section>

          {/* Today's and this month's leaders */}
          <aside className="min-w-0 lg:col-start-2 lg:row-start-2 lg:flex lg:flex-col">
            <TopPlayers
              today={stats?.todayTop ?? []}
              month={stats?.monthTop ?? []}
              solvedToday={stats?.wordsSolvedToday ?? null}
              meId={user?.uid ?? null}
              className="lg:flex-1"
            />
          </aside>
        </main>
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

const ACCENTS = {
  pink: 'bg-pink text-on-pink',
  cobalt: 'bg-cobalt text-on-cobalt',
  kelly: 'bg-kelly text-on-kelly',
  sun: 'bg-sun text-on-sun',
  tomato: 'bg-tomato text-on-tomato',
} as const;

const GAME_ICONS: Record<WordGameId, React.ReactNode> = {
  rack: <Shuffle className="h-5 w-5" />,
  trail: <Route className="h-5 w-5" />,
  splice: <Puzzle className="h-5 w-5" />,
  asks: <HelpCircle className="h-5 w-5" />,
};

/** Equal-height play card: icon and arrow share the top line so the title always has the full width. */
function ModeCard({
  icon,
  title,
  body,
  onClick,
  accent,
  tilt,
  compact,
  wideOnPhone,
  idle,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  onClick: () => void;
  accent: keyof typeof ACCENTS;
  tilt: number;
  compact?: boolean;
  wideOnPhone?: boolean;
  /** Turn in the idle nudge, so the icons move one at a time. */
  idle?: number;
}) {
  return (
    <li className={cn(wideOnPhone && 'col-span-2 sm:col-span-1')}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'group sheet relative flex h-full w-full flex-col items-stretch text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none',
          compact ? 'gap-3 p-3.5 sm:p-4 short:gap-2 short:p-3' : 'gap-4 p-4 sm:gap-5 sm:p-5 lg:gap-3.5 lg:p-4 short:gap-2.5 short:p-3.5',
          wideOnPhone && 'max-sm:flex-row max-sm:items-center'
        )}
        style={{ '--tilt': `${tilt}deg` } as CSSProperties}
      >
        <span className="flex items-start justify-between">
          <span
            className={cn(
              'grid shrink-0 place-items-center rounded-md border-2 border-ink shadow-print-sm transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[var(--tilt)] group-hover:scale-110',
              compact ? 'h-10 w-10 short:h-9 short:w-9' : 'h-12 w-12 sm:h-14 sm:w-14 lg:h-12 lg:w-12 short:h-11 short:w-11',
              ACCENTS[accent]
            )}
          >
            <span className="idle-nudge grid place-items-center" style={idle != null ? ({ '--d': `${idle * 2.6 + 3}s` } as CSSProperties) : undefined}>
              {icon}
            </span>
          </span>
          <ArrowRight className={cn('mt-1 h-5 w-5 shrink-0 transition-transform duration-150 group-hover:translate-x-1', wideOnPhone && 'max-sm:hidden')} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block font-display font-extrabold leading-[1.05] break-words hyphens-auto',
              compact ? 'text-[1.2rem] sm:text-[1.25rem] lg:text-[1.12rem] xl:text-[1.25rem]' : 'text-[1.25rem] sm:text-[1.3rem] xl:text-[1.45rem]'
            )}
          >
            {title}
          </span>
          <span className={cn('mt-1 block leading-snug text-ink-soft lg:line-clamp-2', compact ? 'text-[0.84rem]' : 'text-[0.9rem]')}>{body}</span>
        </span>
        {wideOnPhone && <ArrowRight className="h-5 w-5 shrink-0 sm:hidden" />}
      </button>
    </li>
  );
}

/** Desktop shortcut card: a coloured print block with a big watermark icon. */
function QuickLink({
  icon: Icon,
  title,
  body,
  href,
  accent,
  tilt,
  live,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  href: string;
  accent: keyof typeof ACCENTS;
  tilt: number;
  live?: boolean;
}) {
  const router = useRouter();
  const { playSound } = useSound();
  return (
    <li>
      <button
        type="button"
        onClick={() => {
          playSound('pop_tap');
          router.push(href);
        }}
        className={cn(
          'group relative flex h-full min-h-[8.5rem] w-full flex-col justify-end lg:min-h-0 lg:flex-row lg:items-center lg:gap-3 lg:py-3.5 overflow-hidden rounded-lg border-2 border-ink p-4 text-left shadow-print transition-[transform,box-shadow] duration-150',
          'hover:-translate-y-1 hover:rotate-[var(--tilt)] hover:shadow-[6px_8px_0_var(--shadow-ink)] active:translate-y-0.5 active:shadow-none',
          ACCENTS[accent]
        )}
        style={{ '--tilt': `${tilt}deg` } as CSSProperties}
      >
        <span className="idle-drift pointer-events-none absolute -right-4 -top-4" style={{ '--d': `${tilt * -3}s` } as CSSProperties} aria-hidden>
          <Icon className="h-28 w-28 opacity-20 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110 lg:h-24 lg:w-24 lg:opacity-[0.14]" strokeWidth={1.5} />
        </span>
        <span className="halftone pointer-events-none absolute -bottom-8 -left-8 h-24 w-24 rounded-full opacity-25" aria-hidden />
        <span className="relative flex items-center gap-2 lg:contents">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md border-2 border-current bg-paper/15 lg:hidden xl:grid xl:h-10 xl:w-10">
            <Icon className="h-5 w-5" strokeWidth={2.25} />
          </span>
          <ArrowRight className="relative ml-auto h-5 w-5 shrink-0 transition-transform duration-150 group-hover:translate-x-1 lg:hidden" />
        </span>
        <span className="relative mt-3 block min-w-0 lg:mt-0">
          <span className="block font-display text-[1.35rem] font-extrabold leading-tight lg:whitespace-nowrap lg:text-[1.2rem]">{title}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold opacity-90 lg:truncate">
            {live && <span className="live-dot" aria-hidden />}
            {body}
          </span>
        </span>
      </button>
    </li>
  );
}
