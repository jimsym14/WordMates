'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

/**
 * Two (or three) pages that live under one tab: a printer's slug slides under
 * the page you're on. Switching replaces history, so Back still leaves the section.
 */
export interface SectionPage {
  href: string;
  label: string;
  Icon: LucideIcon;
  accent?: 'ink' | 'kelly' | 'pink' | 'cobalt';
  badge?: string;
}

const SLUG_ACCENT: Record<NonNullable<SectionPage['accent']>, string> = {
  ink: 'bg-ink',
  kelly: 'bg-kelly',
  pink: 'bg-pink',
  cobalt: 'bg-cobalt',
};

const TEXT_ACCENT: Record<NonNullable<SectionPage['accent']>, string> = {
  ink: 'text-paper',
  kelly: 'text-on-kelly',
  pink: 'text-on-pink',
  cobalt: 'text-on-cobalt',
};

export function SectionSwitch({
  pages,
  className,
  value,
  onChange,
}: {
  pages: SectionPage[];
  className?: string;
  value?: string;
  onChange?: (href: string) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();
  const current = value ?? pathname;
  const at = Math.max(0, pages.findIndex((p) => p.href === current));
  const activeAccent = pages[at]?.accent ?? 'ink';
  return (
    <nav
      aria-label="Section"
      className={cn(
        'relative isolate mx-auto grid w-full max-w-md rounded-full border-2 border-ink bg-card p-1 shadow-print-sm',
        className
      )}
      style={{ gridTemplateColumns: `repeat(${pages.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-1 left-1 -z-10 rounded-full transition-[transform,background-color] duration-300 [transition-timing-function:cubic-bezier(.3,1.4,.5,1)]',
          SLUG_ACCENT[activeAccent]
        )}
        style={{ width: `calc((100% - 0.5rem) / ${pages.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {pages.map(({ href, label, Icon, accent = 'ink', badge }, i) => {
        const on = i === at;
        return (
          <button
            key={href}
            type="button"
            aria-current={on ? 'page' : undefined}
            onClick={() => {
              if (on) return;
              playSound('click_pallo');
              triggerHaptic('light');
              if (onChange) onChange(href);
              else router.replace(href, { scroll: false });
            }}
            className={cn(
              'flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-extrabold transition-colors',
              on ? TEXT_ACCENT[accent] : 'text-ink-soft hover:text-ink'
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
            {badge && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[0.62rem] font-black uppercase leading-none tracking-wide',
                  on ? 'bg-paper/20 text-current' : 'bg-ink/10 text-ink-soft'
                )}
              >
                {badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
