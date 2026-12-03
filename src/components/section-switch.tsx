'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { LucideIcon } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';

/**
 * Two (or three) pages that live under one tab: a printer's slug slides under
 * the page you're on. Switching replaces history, so Back still leaves the section.
 */
export function SectionSwitch({ pages, className, value, onChange }: { pages: { href: string; label: string; Icon: LucideIcon }[]; className?: string; value?: string; onChange?: (href: string) => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { playSound, triggerHaptic } = useSound();
  const current = value ?? pathname;
  const at = Math.max(0, pages.findIndex((p) => p.href === current));
  return (
    <nav aria-label="Section" className={cn('relative isolate mx-auto grid w-full max-w-sm rounded-full border-2 border-ink bg-card p-1', className)} style={{ gridTemplateColumns: `repeat(${pages.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 -z-10 rounded-full bg-ink transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.4,.5,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${pages.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {pages.map(({ href, label, Icon }, i) => {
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
            className={cn('flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-bold transition-colors', on ? 'text-paper' : 'text-ink-soft hover:text-ink')}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        );
      })}
    </nav>
  );
}
