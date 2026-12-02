'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { BarChart3, Compass, Home, Store, Trophy } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

/**
 * Phone-only bottom bar for the places you go between games, so they're under
 * your thumb instead of at the bottom of a long page. Hidden in games and on
 * screens wider than a phone (those show the links on the page itself).
 */
const TABS = [
  { href: '/', label: 'Play', Icon: Home },
  { href: '/lobbies', label: 'Lobbies', Icon: Compass },
  { href: '/leaderboard', label: 'Standings', Icon: Trophy },
  { href: '/market', label: 'Market', Icon: Store },
  { href: '/statistics', label: 'Stats', Icon: BarChart3 },
] as const;

const SHOWN_ON = new Set(['/', '/lobbies', '/leaderboard', '/market', '/statistics', '/settings']);

export function MobileTabBar() {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { playSound } = useSound();
  const shown = SHOWN_ON.has(pathname);

  // Reserve room at the bottom of the page so nothing hides under the bar.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('wm-tabbar', shown);
    return () => root.classList.remove('wm-tabbar');
  }, [shown]);

  if (!shown) return null;

  return (
    <nav
      aria-label="Sections"
      className="tabbar fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-paper/95 px-1.5 pt-1 backdrop-blur-md sm:hidden"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.35rem)' }}
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {TABS.map(({ href, label, Icon }) => {
          const on = pathname === href;
          return (
            <li key={href}>
              <button
                type="button"
                onClick={() => {
                  if (on) {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    return;
                  }
                  playSound('click_pallo');
                  router.push(href);
                }}
                aria-current={on ? 'page' : undefined}
                className="group flex h-[3.4rem] w-full flex-col items-center justify-center gap-0.5 rounded-lg active:bg-ink/[0.06]"
              >
                <span
                  className={cn(
                    'grid h-8 w-12 place-items-center rounded-full transition-[background-color,transform] duration-200 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)]',
                    on ? 'scale-105 bg-pink text-on-pink' : 'text-ink-soft group-active:scale-90'
                  )}
                >
                  <Icon className="h-[1.15rem] w-[1.15rem]" strokeWidth={on ? 2.5 : 2} />
                </span>
                <span className={cn('text-[0.68rem] leading-none', on ? 'font-bold text-ink' : 'font-medium text-ink-soft')}>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
