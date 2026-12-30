'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { Compass, Home, MessageCircle, Palette, Trophy } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { useFriendsModal } from '@/components/friends-modal-provider';
import { ACTIVE_GAME_EVENT, readActiveGame } from '@/lib/active-game';
import { cn } from '@/lib/utils';

/**
 * Phone-only bottom bar for the places you go between games, so they're under
 * your thumb instead of at the bottom of a long page. Hidden in games, while the
 * keyboard is up, and on screens wider than a phone.
 * Ranks holds both standings and your own stats; Styles holds your locker and the market.
 */
const TABS = [
  { href: '/', label: 'Play', Icon: Home, match: ['/', '/games'] },
  { href: '/lobbies', label: 'Lobbies', Icon: Compass, match: ['/lobbies'] },
  { href: '/chat', label: 'Chat', Icon: MessageCircle, match: ['/chat'] },
  { href: '/leaderboard', label: 'Ranks', Icon: Trophy, match: ['/leaderboard', '/statistics'] },
  { href: '/styles', label: 'Styles', Icon: Palette, match: ['/styles', '/market'] },
] as const;

const SHOWN_ON = new Set(['/', '/games', '/lobbies', '/chat', '/leaderboard', '/statistics', '/styles', '/market', '/settings']);

export function MobileTabBar() {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { playSound } = useSound();
  const { unreadChatCount, pendingRequestCount } = useFriendsModal();
  const [hasActiveGame, setHasActiveGame] = useState(false);
  const [mounted, setMounted] = useState(false);
  const shown = SHOWN_ON.has(pathname);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Clear any stale wm-keyboard class on route changes when no input is focused.
  useEffect(() => {
    const active = document.activeElement;
    const isEditable =
      active instanceof HTMLTextAreaElement ||
      (active instanceof HTMLInputElement && !['checkbox', 'radio', 'range', 'button', 'submit'].includes(active.type)) ||
      Boolean((active as HTMLElement | null)?.isContentEditable);
    if (!isEditable) {
      document.documentElement.classList.remove('wm-keyboard');
    }
  }, [pathname]);

  useEffect(() => {
    const sync = () => setHasActiveGame(Boolean(readActiveGame()));
    sync();
    window.addEventListener(ACTIVE_GAME_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(ACTIVE_GAME_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [pathname]);

  // Reserve room at the bottom of the page so nothing hides under the bar.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('wm-tabbar', shown);
    return () => root.classList.remove('wm-tabbar');
  }, [shown]);

  if (!shown || !mounted) return null;
  const chatBadge = unreadChatCount + pendingRequestCount;

  return createPortal(
    <nav
      aria-label="Sections"
      className="tabbar fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-paper px-1.5 pt-1 sm:hidden"
      style={{
        paddingBottom: 'max(env(safe-area-inset-bottom), 0.35rem)',
        transform: 'translate3d(0, 0, 0)',
      }}
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {TABS.map(({ href, label, Icon, match }) => {
          const on = (match as readonly string[]).includes(pathname);
          const badge = href === '/chat' ? chatBadge : 0;
          return (
            <li key={href}>
              <button
                type="button"
                onClick={() => {
                  if (pathname === href) {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    return;
                  }
                  playSound('click_pallo');
                  router.push(href);
                }}
                aria-current={on ? 'page' : undefined}
                aria-label={badge ? `${label}, ${badge} new` : label}
                className="group flex h-[3.4rem] w-full flex-col items-center justify-center gap-0.5 rounded-lg active:bg-ink/[0.06]"
              >
                <span
                  className={cn(
                    'relative grid h-8 w-12 place-items-center rounded-full transition-[background-color,transform] duration-200 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)]',
                    on ? 'scale-105 bg-pink text-on-pink' : 'text-ink-soft group-active:scale-90'
                  )}
                >
                  <Icon className="h-[1.15rem] w-[1.15rem]" strokeWidth={on ? 2.5 : 2} />
                  {href === '/' && hasActiveGame && (
                    <span
                      className="absolute right-1.5 top-0.5 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-paper bg-kelly"
                      aria-label="Match in progress"
                    />
                  )}
                  {badge > 0 && (
                    <span className="absolute -top-1 right-1 grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded-full border-2 border-paper bg-tomato px-1 text-[0.6rem] font-black leading-none text-[hsl(0_0%_100%)]">
                      {badge > 9 ? '9+' : badge}
                    </span>
                  )}
                </span>
                <span className={cn('text-[0.68rem] leading-none', on ? 'font-bold text-ink' : 'font-medium text-ink-soft')}>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>,
    document.body
  );
}
