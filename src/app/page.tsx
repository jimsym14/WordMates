'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { WordsTitle } from '@/components/words-title';
import { useRouter } from 'next/navigation';
import { ArrowRight, Compass, HelpCircle, Puzzle, Route, Shuffle, Store, Swords, Trophy, User, Zap } from 'lucide-react';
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
import { cn } from '@/lib/utils';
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
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        {/* Top bar: reader, social, theme */}
        <div className="flex items-center gap-2 pt-safe">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 py-3">
            <UserMenu variant="icon" className="h-10 w-10 shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="truncate font-semibold">{name}</p>
              {rewards.state && (
                <p className="text-xs text-ink-soft">
                  Level {levelForXp(rewards.state.xp)} · {rewards.state.coins} ¢
                </p>
              )}
            </div>
          </div>
          {/* Friends, sound and settings live in the corner dock (every page). */}
          <span className="w-[8.5rem] shrink-0" aria-hidden />
        </div>

        {/* Masthead */}
        <header className="pt-2 text-center">
          <div className="rule-thick" />
          <div className="flex items-center justify-between gap-3 py-1.5 text-[0.78rem] text-ink-soft">
            <span className="font-display italic">No. {edition}</span>
            <span className="hidden sm:inline">{dateline}</span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="live-dot" aria-hidden />
              {readers != null ? `${readers.toLocaleString()} online` : 'Live'}
            </span>
          </div>
          <h1 className="masthead py-1 text-[clamp(3.1rem,15vw,6.2rem)]">WordMates</h1>
          <div className="rule-double mt-2" />
          <p className="py-2 text-[0.8rem] text-ink-soft sm:hidden">{dateline}</p>
        </header>

        <main className="mt-5 grid gap-8 lg:mt-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-x-10 lg:gap-y-6">
          {/* Daily Word: first on phones, top-right on desktop */}
          <section className="min-w-0 lg:col-start-2 lg:row-start-1" aria-labelledby="daily-heading">
            <button
              type="button"
              onClick={openDaily}
              className="sheet group relative block w-full overflow-hidden p-5 text-left transition-transform duration-200 hover:-rotate-[0.6deg] sm:p-6"
            >
              <span className="halftone pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-70" aria-hidden />
              <span className="relative flex items-baseline justify-between gap-3">
                <span className="kicker text-base">{lead.kicker}</span>
                {today && (
                  <span
                    className={cn(
                      'stamp text-xs',
                      today.result === 'won' ? 'text-kelly' : 'text-tomato'
                    )}
                  >
                    {today.result === 'won' ? 'Solved' : 'Missed'}
                  </span>
                )}
              </span>
              <h2
                id="daily-heading"
                className="relative mt-1 font-display text-[clamp(1.9rem,6vw,2.6rem)] font-extrabold leading-[1.02] tracking-[-0.01em] [font-variation-settings:'SOFT'_50,'opsz'_144]"
              >
                {lead.headline}
              </h2>
              {lead.body && <p className="relative mt-1.5 font-display text-[1.02rem] text-ink-soft">{lead.body}</p>}
              <span className="btn-press relative mt-5 h-12 w-full bg-pink px-5 text-on-pink [--press:4px]">
                {lead.cta}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </button>
          </section>

          {/* Play: the WORDS row is the section title */}
          <section className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1" aria-label="Play">
            <div className="rule-thick" />
            <WordsTitle
              className="mx-auto max-w-[26rem] py-4 lg:mx-0 lg:max-w-[30rem]"
              tileClassName="text-[clamp(1.7rem,8vw,2.9rem)]"
            />
            <div className="rule" />

            {/* Classic: the guessing grid */}
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              <ModeCard icon={<User className="h-6 w-6" />} title="Solo" body="4, 5 or 6 letters" accent="pink" onClick={() => openMode('solo')} tilt={-0.8} />
              <ModeCard icon={<Swords className="h-6 w-6" />} title="Multiplayer" body="Invite, or open a lobby" accent="cobalt" onClick={() => openMode('multiplayer')} tilt={0.6} />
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
                wideOnPhone
              />
            </ul>

            {/* Word games: solo, against the bot, a friend, or together */}
            <h3 className="mt-7 flex items-baseline justify-between border-b border-ink/25 pb-1.5">
              <span className="font-display text-xl font-bold italic">More games</span>
              <span className="text-xs text-ink-soft">Solo, bot, versus or co-op</span>
            </h3>
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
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
                  compact
                />
              ))}
            </ul>

            <ul className="mt-6 grid divide-y divide-ink/15 border-y border-ink/20 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <SectionRow
                icon={<Compass className="h-5 w-5" />}
                title="Open lobbies"
                body={readers ? `${readers.toLocaleString()} online` : 'Join a public game'}
                onClick={() => {
                  playSound('pop_tap');
                  router.push('/lobbies');
                }}
                accent="kelly"
              />
              <SectionRow
                icon={<Trophy className="h-5 w-5" />}
                title="Standings"
                body={rewards.state?.rating ? `Rating ${rewards.state.rating.elo}` : 'Ratings and levels'}
                onClick={() => {
                  playSound('pop_tap');
                  router.push('/leaderboard');
                }}
                accent="sun"
              />
              <SectionRow
                icon={<Store className="h-5 w-5" />}
                title="Market"
                body={rewards.state ? `${rewards.state.coins} coins` : 'Themes, frames, tiles'}
                onClick={() => {
                  playSound('pop_tap');
                  router.push('/market');
                }}
                accent="pink"
              />
            </ul>
          </section>

          {/* Record and today's leaders */}
          <aside className="min-w-0 space-y-6 lg:col-start-2 lg:row-start-2">
            <section className="sheet-flat p-4 sm:p-5">
              <div className="flex items-baseline justify-between">
                <p className="kicker">Record</p>
                {!guest && user && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound('pop_tap');
                      router.push('/statistics');
                    }}
                    className="text-sm font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-pink"
                  >
                    Statistics
                  </button>
                )}
              </div>
              <dl className="mt-3 grid grid-cols-3 divide-x divide-ink/20 text-center">
                <Stat label="Streak" value={streak} />
                <Stat label="Best" value={maxStreak} />
                <Stat label="Solved" value={solvedTotal} />
              </dl>
            </section>

            <section>
              <div className="rule-thick" />
              <h3 className="py-2 font-display text-xl font-bold italic">Today</h3>
              <div className="rule" />
              <dl className="divide-y divide-ink/15">
                <Leader label="Most words" name={stats?.mostWordsToday?.displayName} count={stats?.mostWordsToday?.count} />
                <Leader label="Top this month" name={stats?.monthlyLegend?.displayName} count={stats?.monthlyLegend?.count} />
                <div className="flex items-baseline justify-between gap-3 py-3">
                  <dt className="text-sm text-ink-soft">Words solved</dt>
                  <dd className="numeral text-2xl font-bold">
                    {stats?.wordsSolvedToday != null ? stats.wordsSolvedToday.toLocaleString() : '—'}
                  </dd>
                </div>
              </dl>
            </section>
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
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  onClick: () => void;
  accent: keyof typeof ACCENTS;
  tilt: number;
  compact?: boolean;
  wideOnPhone?: boolean;
}) {
  return (
    <li className={cn(wideOnPhone && 'col-span-2 sm:col-span-1')}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'group sheet relative flex h-full w-full flex-col items-stretch text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none',
          compact ? 'gap-3 p-3.5 sm:p-4' : 'gap-4 p-4 sm:gap-5 sm:p-5',
          wideOnPhone && 'max-sm:flex-row max-sm:items-center'
        )}
        style={{ '--tilt': `${tilt}deg` } as CSSProperties}
      >
        <span className="flex items-start justify-between">
          <span
            className={cn(
              'grid shrink-0 place-items-center rounded-md border-2 border-ink shadow-print-sm transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[var(--tilt)] group-hover:scale-110',
              compact ? 'h-10 w-10' : 'h-12 w-12 sm:h-14 sm:w-14',
              ACCENTS[accent]
            )}
          >
            {icon}
          </span>
          <ArrowRight className={cn('mt-1 h-5 w-5 shrink-0 transition-transform duration-150 group-hover:translate-x-1', wideOnPhone && 'max-sm:hidden')} />
        </span>
        <span className="min-w-0 flex-1">
          <span
            className={cn(
              'block font-display font-extrabold leading-[1.05] break-words hyphens-auto',
              compact ? 'text-[1.2rem] sm:text-[1.25rem]' : 'text-[1.25rem] sm:text-[1.3rem] xl:text-[1.45rem]'
            )}
          >
            {title}
          </span>
          <span className={cn('mt-1 block leading-snug text-ink-soft', compact ? 'text-[0.84rem]' : 'text-[0.9rem]')}>{body}</span>
        </span>
        {wideOnPhone && <ArrowRight className="h-5 w-5 shrink-0 sm:hidden" />}
      </button>
    </li>
  );
}

function SectionRow({
  icon,
  title,
  body,
  onClick,
  accent,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  onClick: () => void;
  accent: keyof typeof ACCENTS;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="group flex h-full w-full items-center gap-3 px-1 py-3.5 text-left transition-colors active:bg-ink/[0.04] sm:px-4"
      >
        <span
          className={cn(
            'grid h-10 w-10 shrink-0 place-items-center rounded-md border-2 border-ink shadow-print-sm transition-transform duration-150 group-hover:-rotate-3 group-active:translate-x-[2px] group-active:translate-y-[2px] group-active:shadow-none',
            ACCENTS[accent]
          )}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block whitespace-nowrap font-display text-[1.15rem] font-bold leading-tight">{title}</span>
          <span className="block text-[0.92rem] leading-snug text-ink-soft">{body}</span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1 sm:hidden" />
      </button>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-1">
      <dd className="numeral text-[2.4rem] font-extrabold leading-none">{value}</dd>
      <dt className="mt-1 text-[0.8rem] text-ink-soft">{label}</dt>
    </div>
  );
}

function Leader({ label, name, count }: { label: string; name?: string | null; count?: number | null }) {
  const has = name && name !== '-' && (count ?? 0) > 0;
  return (
    <div className="flex items-baseline justify-between gap-3 py-3">
      <dt className="min-w-0">
        <span className="block text-sm text-ink-soft">{label}</span>
        <span className="block truncate font-display text-lg font-bold">{has ? name : '—'}</span>
      </dt>
      {has && <dd className="numeral shrink-0 text-2xl font-bold">{count}</dd>}
    </div>
  );
}
