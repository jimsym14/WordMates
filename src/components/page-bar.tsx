'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { InlineDock } from '@/components/dock/corner-dock';
import { cn } from '@/lib/utils';

const NAV_PILLS = [
  { href: '/', label: 'Play', match: ['/'] },
  { href: '/games', label: 'Arcade', match: ['/games'] },
  { href: '/lobbies', label: 'Lobbies', match: ['/lobbies'] },
  { href: '/chat', label: 'Chat', match: ['/chat'] },
  { href: '/leaderboard', label: 'Ranks', match: ['/leaderboard', '/statistics'] },
  { href: '/styles', label: 'Styles', match: ['/styles', '/market'] },
] as const;

/**
 * The top bar of every inner page. It stays pinned while the page scrolls, so
 * Back is always one tap away, and once the big masthead has scrolled off it
 * shows the page name so you can still see where you are.
 * Sound, friends and settings sit at its right end.
 */
export function PageBar({
  title,
  onBack,
  backLabel = 'Back to front page',
  extra,
  centerSlot,
  rightSlot,
  dockSettingsOnly = false,
  alwaysShowTitle = false,
  className,
}: {
  title: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  /** Small controls after the back button (e.g. refresh). */
  extra?: ReactNode;
  /** Optional center element rendered in place of the scrolled title text. */
  centerSlot?: ReactNode;
  /** Controls placed on the right side right before the dock. */
  rightSlot?: ReactNode;
  /** Hide sound and friends buttons in the dock, keeping only settings. */
  dockSettingsOnly?: boolean;
  /** Show the title from the start (pages without a big masthead). */
  alwaysShowTitle?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const { playSound } = useSound();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 72);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const showTitle = alwaysShowTitle || scrolled;

  return (
    <div
      className={cn(
        'sticky top-0 z-30 -mx-4 px-4 pb-1.5 pt-[max(env(safe-area-inset-top),0.6rem)] transition-[background-color,box-shadow] duration-200 sm:-mx-6 sm:px-6',
        scrolled ? 'bg-paper/90 shadow-[0_1px_0_hsl(var(--line)/0.5)] backdrop-blur-md' : 'bg-transparent',
        className
      )}
    >
      <div className="flex h-10 items-center gap-1">
        <button
          type="button"
          onClick={() => {
            playSound('quick_pop');
            if (onBack) onBack();
            else router.push('/');
          }}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-md hover:bg-ink/[0.06] active:bg-ink/10"
          aria-label={backLabel}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        {extra}
        {centerSlot ? (
          <div className="flex min-w-0 flex-1 items-center justify-center px-1">{centerSlot}</div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2 pl-1">
            <p
              className={cn(
                'masthead min-w-0 truncate text-[1.6rem] leading-none transition-[opacity,transform] duration-200 md:flex-none',
                showTitle ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'
              )}
              aria-hidden={!showTitle}
            >
              {title}
            </p>
            <nav aria-label="Primary sections" className="ml-auto hidden items-center gap-1 md:flex">
              {NAV_PILLS.map((item) => {
                const active = (item.match as readonly string[]).includes(pathname);
                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      router.push(item.href);
                    }}
                    className={cn(
                      'rounded-full border-[1.5px] px-2.5 py-0.5 text-xs font-extrabold transition-colors',
                      active
                        ? 'border-ink bg-ink text-paper'
                        : 'border-transparent text-ink-soft hover:border-ink/25 hover:bg-card hover:text-ink'
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        )}
        {rightSlot}
        <InlineDock className="shrink-0" settingsOnly={dockSettingsOnly} />
      </div>
    </div>
  );
}
