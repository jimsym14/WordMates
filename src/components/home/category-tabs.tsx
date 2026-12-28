'use client';

import type { CSSProperties } from 'react';
import {
  Gamepad2,
  Globe2,
  Grid3X3,
  LayoutGrid,
  PartyPopper,
  type LucideIcon,
} from 'lucide-react';

import type { CatalogAccent, CatalogCategory, CatalogCategoryMeta } from '@/lib/play/catalog';
import { cn } from '@/lib/utils';

export type CategoryTabId = CatalogCategory | 'all';

export const CATEGORY_ICONS: Record<CategoryTabId, LucideIcon> = {
  arcade: Gamepad2,
  party: PartyPopper,
  world: Globe2,
  wordle: Grid3X3,
  all: LayoutGrid,
};

const ACTIVE_SURFACE: Record<CatalogAccent | 'ink', string> = {
  cobalt: 'bg-cobalt text-on-cobalt',
  pink: 'bg-pink text-on-pink',
  sun: 'bg-sun text-on-sun',
  kelly: 'bg-kelly text-on-kelly',
  tomato: 'bg-tomato text-on-tomato',
  ink: 'bg-ink text-paper',
};

const ICON_CHIP: Record<CatalogAccent | 'ink', string> = {
  cobalt: 'bg-cobalt text-on-cobalt',
  pink: 'bg-pink text-on-pink',
  sun: 'bg-sun text-on-sun',
  kelly: 'bg-kelly text-on-kelly',
  tomato: 'bg-tomato text-on-tomato',
  ink: 'bg-ink text-paper',
};

const TOP_STRIPE: Record<CatalogAccent | 'ink', string> = {
  cobalt: 'bg-cobalt',
  pink: 'bg-pink',
  sun: 'bg-sun',
  kelly: 'bg-kelly',
  tomato: 'bg-tomato',
  ink: 'bg-ink',
};

export interface CategoryTabItem {
  id: CategoryTabId;
  label: string;
  shortLabel: string;
  subtitle: string;
  count: number;
  accent: CatalogAccent | 'ink';
}

export function buildCategoryTabs(
  categories: readonly CatalogCategoryMeta[],
  counts: Record<CatalogCategory, number>,
  totalCount?: number
): CategoryTabItem[] {
  const list: CategoryTabItem[] = categories.map((cat) => ({
    id: cat.id,
    label: cat.label,
    shortLabel: cat.shortLabel,
    subtitle: cat.subtitle,
    count: counts[cat.id],
    accent: cat.accent,
  }));

  if (totalCount !== undefined) {
    list.push({
      id: 'all',
      label: 'All Games',
      shortLabel: 'All',
      subtitle: 'Full floor',
      count: totalCount,
      accent: 'ink',
    });
  }
  return list;
}

/**
 * Stylized chunky print-press category buttons designed for both mobile and desktop.
 * - `arcade-floor`: 2x2 grid on phones + full-width "All Games" strip underneath; 5 equal bold cards on md+.
 * - `front-deck`: 3 equal bold cards across all viewports (Arcade, Party, Quizzes).
 */
export function CategoryTabGrid({
  items,
  activeId,
  onSelect,
  variant = 'arcade-floor',
  ariaLabel = 'Game categories',
  className,
}: {
  items: readonly CategoryTabItem[];
  activeId: CategoryTabId | null;
  onSelect: (id: CategoryTabId) => void;
  variant?: 'arcade-floor' | 'front-deck';
  ariaLabel?: string;
  className?: string;
}) {
  const isFloor = variant === 'arcade-floor';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'grid gap-2 sm:gap-2.5',
        isFloor ? 'grid-cols-2 md:grid-cols-5' : 'grid-cols-3',
        className
      )}
    >
      {items.map((item, idx) => {
        const Icon = CATEGORY_ICONS[item.id];
        const active = activeId === item.id;
        const isAllTile = isFloor && item.id === 'all';
        const tilt = idx % 2 === 0 ? -4 : 4;

        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(item.id)}
            style={{ '--tilt': `${tilt}deg` } as CSSProperties}
            className={cn(
              'group relative flex min-w-0 overflow-hidden rounded-2xl border-2 border-ink text-left transition-[transform,box-shadow,background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt focus-visible:ring-offset-2 focus-visible:ring-offset-paper',
              isAllTile
                ? 'col-span-2 flex-row items-center justify-between gap-3 px-3.5 py-2.5 md:col-span-1 md:flex-col md:items-start md:justify-between md:gap-2.5 md:p-3.5'
                : isFloor
                  ? 'flex-col justify-between gap-2.5 p-3 sm:p-3.5'
                  : 'flex-col justify-between gap-2 p-2.5 sm:p-3',
              active
                ? cn(
                    ACTIVE_SURFACE[item.accent],
                    '-translate-y-0.5 shadow-[4px_4px_0_var(--shadow-ink)]'
                  )
                : 'bg-paper text-ink shadow-[2px_2px_0_var(--shadow-ink)] hover:-translate-y-0.5 hover:bg-card hover:shadow-[4px_4px_0_var(--shadow-ink)] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none'
            )}
          >
            {/* Top color ribbon when inactive */}
            {!active && (
              <span
                aria-hidden
                className={cn('pointer-events-none absolute inset-x-0 top-0 h-1.5', TOP_STRIPE[item.accent])}
              />
            )}

            {/* Subtle halftone print texture on active tile */}
            {active && (
              <span
                aria-hidden
                className="halftone pointer-events-none absolute -right-5 -top-5 h-24 w-24 rounded-full opacity-25"
              />
            )}

            {/* Top row: Icon medallion + Count stamp */}
            <div
              className={cn(
                'relative z-10 flex items-center justify-between gap-2',
                isAllTile ? 'md:w-full' : 'w-full',
                !active && 'pt-0.5'
              )}
            >
              <span
                className={cn(
                  'grid shrink-0 place-items-center rounded-xl border-2 border-ink shadow-[2px_2px_0_var(--shadow-ink)] transition-transform duration-200 group-hover:rotate-[var(--tilt)] group-hover:scale-105',
                  isFloor ? 'h-9 w-9 sm:h-10 sm:w-10' : 'h-8 w-8 sm:h-10 sm:w-10',
                  active
                    ? 'bg-paper text-ink -rotate-3'
                    : ICON_CHIP[item.accent]
                )}
              >
                <Icon className={cn(isFloor ? 'h-[1.15rem] w-[1.15rem] sm:h-5 sm:w-5' : 'h-4 w-4 sm:h-5 sm:w-5')} strokeWidth={2.4} />
              </span>

              {!isAllTile && (
                <span
                  className={cn(
                    'numeral inline-flex h-6 min-w-6 items-center justify-center rounded-lg border-[1.5px] border-ink px-1.5 text-xs font-black leading-none',
                    active
                      ? 'bg-paper/95 text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                      : 'bg-card text-ink'
                  )}
                >
                  {item.count}
                </span>
              )}
            </div>

            {/* Label & subtitle */}
            <div className={cn('relative z-10 min-w-0', isAllTile && 'flex-1 md:w-full md:flex-none')}>
              <span
                className={cn(
                  'block truncate font-display font-black leading-tight tracking-tight',
                  isFloor ? 'text-[0.98rem] sm:text-[1.06rem]' : 'text-[0.86rem] sm:text-[1.02rem]'
                )}
              >
                <span className={cn(!isFloor && 'hidden sm:inline')}>{item.label}</span>
                {!isFloor && <span className="sm:hidden">{item.shortLabel}</span>}
              </span>
              <span
                className={cn(
                  'mt-0.5 block truncate text-[0.7rem] font-bold leading-tight',
                  !isFloor && 'hidden sm:block',
                  active ? 'opacity-90' : 'text-ink-soft'
                )}
              >
                {item.subtitle}
              </span>
            </div>

            {/* Mobile right-side count badge for the full-width "All Games" bar */}
            {isAllTile && (
              <span
                className={cn(
                  'numeral relative z-10 inline-flex h-7 min-w-8 shrink-0 items-center justify-center rounded-lg border-2 border-ink px-2 text-xs font-black leading-none md:absolute md:right-3.5 md:top-3.5 md:h-6 md:min-w-6 md:border-[1.5px] md:px-1.5',
                  active
                    ? 'bg-paper text-ink shadow-[1.5px_1.5px_0_var(--shadow-ink)]'
                    : 'bg-card text-ink'
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
