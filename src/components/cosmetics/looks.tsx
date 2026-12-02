'use client';

import type { ReactNode } from 'react';

import { titleName } from '@/lib/rewards/catalog';
import { cn } from '@/lib/utils';

/**
 * How a player looks to others: name colour, title and banner. All three are
 * drawn from the current theme's inks (see globals.css), so any combination
 * stays readable and in palette on every theme, light or dark.
 */

export function NameInk({ ink, children, className }: { ink?: string | null; children: ReactNode; className?: string }) {
  return <span className={cn(ink && ink !== 'plain' && `name-ink name-ink-${ink}`, className)}>{children}</span>;
}

export function TitleLine({ title, className }: { title?: string | null; className?: string }) {
  const t = titleName(title);
  if (!t) return null;
  return <span className={cn('block text-[0.72rem] font-semibold italic leading-tight text-ink-soft', className)}>{t}</span>;
}

export function Banner({ banner, className, children }: { banner?: string | null; className?: string; children?: ReactNode }) {
  return <div className={cn('banner', `banner-${banner && banner !== 'none' ? banner : 'plain'}`, className)}>{children}</div>;
}
