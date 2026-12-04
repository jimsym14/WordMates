'use client';

import type { ReactNode } from 'react';

import { BannerArt } from '@/components/cosmetics/banner-art';
import { titleName } from '@/lib/rewards/catalog';
import { resolvePatternColors, type PatternColors } from '@/lib/rewards/palettes';
import { cn } from '@/lib/utils';

/**
 * How a player looks to others: name colour, title and banner. Name ink and
 * title draw from the active theme; banners render their crisp pattern in the
 * player's chosen two-ink colours (or theme defaults when uncustomised).
 */

export function NameInk({ ink, children, className }: { ink?: string | null; children: ReactNode; className?: string }) {
  return <span className={cn(ink && ink !== 'plain' && `name-ink name-ink-${ink}`, className)}>{children}</span>;
}

export function TitleLine({ title, className }: { title?: string | null; className?: string }) {
  const t = titleName(title);
  if (!t) return null;
  return <span className={cn('block text-[0.72rem] font-semibold italic leading-tight text-ink-soft', className)}>{t}</span>;
}

export function Banner({
  banner,
  colors,
  className,
  children,
}: {
  banner?: string | null;
  /** Custom two-ink palette for this banner; omit for theme-aware defaults. */
  colors?: PatternColors | null;
  className?: string;
  children?: ReactNode;
}) {
  const pattern = banner && banner !== 'none' ? banner : 'plain';
  const { c1, c2, c3, c4, c5, c6 } = resolvePatternColors('banner', pattern, colors);
  return (
    <div className={cn('banner', className)}>
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
        <BannerArt pattern={pattern} c1={c1} c2={c2} c3={c3} c4={c4} c5={c5} c6={c6} />
      </span>
      {children}
    </div>
  );
}
