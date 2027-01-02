'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  BookOpen,
  BookOpenText,
  Clock,
  Dices,
  Drama,
  Flag,
  Flame,
  Globe2,
  Grid2x2,
  HelpCircle,
  KeyRound,
  Languages,
  LayoutGrid,
  Newspaper,
  Puzzle,
  Radio,
  Route,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Swords,
  User,
  Users,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';

import { CATEGORY_ICONS, CategoryTabGrid, buildCategoryTabs, type CategoryTabId } from '@/components/home/category-tabs';
import { GameBadge } from '@/components/home/game-badge';
import { GameVisual } from '@/components/home/game-visual';
import { GameHelpModal } from '@/components/play/game-help-modal';
import { catalogIdToHelpId } from '@/components/play/help-visualizers';
import type { HowToId } from '@/components/play/how-to';
import { useSound } from '@/components/sound-provider';
import {
  CATALOG_BY_ID,
  CATALOG_CATEGORIES,
  GAME_CATALOG,
  RECENT_GAMES_EVENT,
  catalogGameBadge,
  readRecentGames,
  utcDayStartMs,
  type CatalogAccent,
  type CatalogCategory,
  type CatalogFilterMode,
  type CatalogGameEntry,
  type CatalogGameId,
} from '@/lib/play/catalog';
import { cn } from '@/lib/utils';

export const CATALOG_ICONS: Record<CatalogGameId, LucideIcon> = {
  solo: User,
  multiplayer: Swords,
  speed: Zap,
  crossword: Grid2x2,
  rack: Shuffle,
  trail: Route,
  splice: Puzzle,
  asks: HelpCircle,
  imposter: Drama,
  taboo: Ban,
  flags: Flag,
  outline: Globe2,
  quiz: Sparkles,
  bomb: Flame,
  connections: LayoutGrid,
  wavelength: Radio,
  spymaster: KeyRound,
  atlas: Globe2,
  etymology: BookOpen,
  language: Languages,
  greek: BookOpenText,
  spanish: BookOpenText,
  wordsearch: Search,
};

const ACCENT_CLS: Record<CatalogAccent, string> = {
  pink: 'bg-pink text-on-pink',
  cobalt: 'bg-cobalt text-on-cobalt',
  kelly: 'bg-kelly text-on-kelly',
  sun: 'bg-sun text-on-sun',
  tomato: 'bg-tomato text-on-tomato',
};

const BAR_CLS: Record<CatalogAccent, string> = {
  pink: 'bg-pink',
  cobalt: 'bg-cobalt',
  kelly: 'bg-kelly',
  sun: 'bg-sun',
  tomato: 'bg-tomato',
};

const QUICK_FILTERS: { id: CatalogFilterMode; label: string; Icon: LucideIcon }[] = [
  { id: 'solo', label: 'Solo', Icon: User },
  { id: '1v1', label: '1v1', Icon: Swords },
  { id: 'party', label: 'Party 3+', Icon: Users },
  { id: 'timed', label: 'Timed', Icon: Clock },
];

/** Display order for Word Arcade: Word Search & Headlines lead ahead of the Front Page sprints. */
const ARCADE_ORDER: Partial<Record<CatalogGameId, number>> = {
  wordsearch: 0,
  connections: 1,
  rack: 2,
  trail: 3,
  splice: 4,
};

/** Display order for Knowledge & Quizzes. */
const WORLD_ORDER: Partial<Record<CatalogGameId, number>> = {
  crossword: 0,
  greek: 1,
  spanish: 2,
  language: 3,
  etymology: 4,
  quiz: 5,
  flags: 6,
  outline: 7,
  atlas: 8,
};

const EDITION_CYCLE: readonly CategoryTabId[] = ['arcade', 'party', 'world', 'all'] as const;

type FloorTab = CategoryTabId;

export function ArcadeFloor({
  onLaunch,
  activeTab,
  onTabChange,
  onBackToFront,
  showCategoryGrid = true,
  className,
}: {
  onLaunch: (id: CatalogGameId) => void;
  /** When controlled by HomeHub's unified Edition Bar. */
  activeTab?: FloorTab;
  onTabChange?: (next: FloorTab) => void;
  onBackToFront?: () => void;
  /** Set false when the parent already renders a top Edition Switcher. */
  showCategoryGrid?: boolean;
  className?: string;
}) {
  const { playSound } = useSound();
  const topRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [internalTab, setInternalTab] = useState<FloorTab>(activeTab ?? 'arcade');
  const [modeFilter, setModeFilter] = useState<CatalogFilterMode | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [recent, setRecent] = useState<CatalogGameId[]>([]);
  const [helpId, setHelpId] = useState<HowToId | null>(null);
  const [todayMs, setTodayMs] = useState(() => utcDayStartMs());

  useEffect(() => {
    const syncDay = () => setTodayMs(utcDayStartMs());
    const timer = window.setInterval(syncDay, 3_600_000);
    document.addEventListener('visibilitychange', syncDay);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncDay);
    };
  }, []);

  const tab = activeTab ?? internalTab;

  useEffect(() => {
    const sync = () => setRecent(readRecentGames());
    sync();
    window.addEventListener(RECENT_GAMES_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(RECENT_GAMES_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const countsByCategory = useMemo(() => {
    const counts: Record<CatalogCategory, number> = { arcade: 0, party: 0, world: 0, wordle: 0 };
    for (const g of GAME_CATALOG) counts[g.category] += 1;
    return counts;
  }, []);

  const categoryTabs = useMemo(
    () => buildCategoryTabs(CATALOG_CATEGORIES, countsByCategory, GAME_CATALOG.length),
    [countsByCategory]
  );

  const isSearchingOrFiltered = query.trim().length > 0 || modeFilter !== null;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = GAME_CATALOG.filter((g) => {
      // Typing a search query searches across ALL 17 games so nothing gets missed.
      if (!q && tab !== 'all' && g.category !== tab) return false;
      if (modeFilter && !g.filterModes.includes(modeFilter)) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.hook.toLowerCase().includes(q) ||
        g.tagline.toLowerCase().includes(q) ||
        g.players.toLowerCase().includes(q) ||
        g.pace.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
    if (!q && tab === 'arcade') {
      return [...list].sort((a, b) => (ARCADE_ORDER[a.id] ?? 99) - (ARCADE_ORDER[b.id] ?? 99));
    }
    if (!q && tab === 'world') {
      return [...list].sort((a, b) => (WORLD_ORDER[a.id] ?? 99) - (WORLD_ORDER[b.id] ?? 99));
    }
    return list;
  }, [query, tab, modeFilter]);

  const groupedAll = useMemo(() => {
    if (tab !== 'all' || isSearchingOrFiltered) return null;
    const order: CatalogCategory[] = ['wordle', 'arcade', 'party', 'world'];
    return order.map((catId) => {
      const meta = CATALOG_CATEGORIES.find((c) => c.id === catId)!;
      const games = GAME_CATALOG.filter((g) => g.category === catId);
      const sorted =
        catId === 'arcade'
          ? [...games].sort((a, b) => (ARCADE_ORDER[a.id] ?? 99) - (ARCADE_ORDER[b.id] ?? 99))
          : catId === 'world'
            ? [...games].sort((a, b) => (WORLD_ORDER[a.id] ?? 99) - (WORLD_ORDER[b.id] ?? 99))
            : games;
      return { meta, games: sorted };
    });
  }, [tab, isSearchingOrFiltered]);

  const recentGames = useMemo(
    () => recent.map((id) => CATALOG_BY_ID.get(id)).filter((g): g is CatalogGameEntry => Boolean(g)).slice(0, 4),
    [recent]
  );

  const surpriseMe = () => {
    const pool = visible.length > 0 ? visible : GAME_CATALOG;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick) return;
    playSound('ready');
    onLaunch(pick.id);
  };

  const activeCatMeta = CATALOG_CATEGORIES.find((c) => c.id === tab) ?? null;
  const cycleIdx = EDITION_CYCLE.indexOf(tab);
  const prevTab = cycleIdx >= 0 ? EDITION_CYCLE[(cycleIdx - 1 + EDITION_CYCLE.length) % EDITION_CYCLE.length] : null;
  const nextTab = cycleIdx >= 0 ? EDITION_CYCLE[(cycleIdx + 1) % EDITION_CYCLE.length] : null;
  const labelForTab = (t: FloorTab) =>
    t === 'all' ? 'All Games' : (CATALOG_CATEGORIES.find((c) => c.id === t)?.shortLabel ?? t);

  const switchCategoryPage = (next: FloorTab, scrollTop = false) => {
    playSound('click_pallo');
    if (onTabChange) onTabChange(next);
    else setInternalTab(next);
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const renderGameCard = (g: CatalogGameEntry, idx: number) => {
    const Icon = CATALOG_ICONS[g.id];
    const tilt = idx % 2 ? 1.1 : -1.1;
    const badge = catalogGameBadge(g, todayMs);
    return (
      <li key={g.id} className="relative">
        <button
          type="button"
          onClick={() => {
            playSound('pop_tap');
            onLaunch(g.id);
          }}
          className="group sheet board-paper home-mode-card relative flex h-full w-full flex-col items-stretch justify-between gap-4 overflow-hidden rounded-2xl p-4 text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none sm:p-5"
          style={{ '--tilt': `${tilt}deg` } as CSSProperties}
        >
          {g.id === 'greek' ? (
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 grid h-2.5 grid-cols-9">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <span key={i} className={i % 2 === 0 ? 'bg-[#0D5EAF]' : 'bg-white'} />
              ))}
            </span>
          ) : g.id === 'spanish' ? (
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 grid h-2.5 grid-cols-[1fr_2fr_1fr]">
              <span className="bg-[#C60B1E]" />
              <span className="bg-[#F5C000]" />
              <span className="bg-[#C60B1E]" />
            </span>
          ) : (
            <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-2', BAR_CLS[g.accent])} />
          )}

          <div className="relative z-10 flex items-start justify-between gap-3 pr-10 pt-1">
            <div className="flex min-w-0 items-center gap-3.5">
              <span
                className={cn(
                  'home-mode-icon gv-icon-alive grid h-14 w-14 shrink-0 place-items-center rounded-xl border-2 border-ink shadow-print-sm transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[var(--tilt)] group-hover:scale-110',
                  g.id === 'greek'
                    ? 'bg-[#0D5EAF] text-white'
                    : g.id === 'spanish'
                      ? 'bg-[#C60B1E] text-[#F5C000]'
                      : ACCENT_CLS[g.accent]
                )}
                style={{ '--d': `${idx * 650}ms` } as CSSProperties}
              >
                <Icon className="h-7 w-7" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-2xl font-black leading-none tracking-tight">
                    {g.title}
                  </span>
                  {badge && <GameBadge label={badge} delay={idx * 140} />}
                </div>
                <span className="mt-1 block font-display text-sm font-extrabold text-ink">
                  {g.hook}
                </span>
              </div>
            </div>
          </div>

          <GameVisual id={g.id} accent={g.accent} size="card" />

          <p className="home-mode-body relative z-10 text-sm leading-relaxed text-ink-soft">
            {g.tagline}
          </p>

          <div className="relative z-10 flex items-center justify-between gap-2 border-t-2 border-dashed border-ink/15 pt-3">
            <span className="text-xs font-extrabold text-ink-soft">
              {g.players} · {g.pace}
            </span>

            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-lg border-2 border-ink px-3 py-1 font-display text-xs font-black shadow-[2px_2px_0_var(--shadow-ink)] transition-transform duration-150 group-hover:translate-x-0.5',
                g.id === 'greek'
                  ? 'bg-[#0D5EAF] text-white'
                  : g.id === 'spanish'
                    ? 'bg-[#C60B1E] text-white'
                    : ACCENT_CLS[g.accent]
              )}
            >
              Play
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </button>

        {/* Quick Visual Tutorial Help Button (sibling, never nested inside card button) */}
        <button
          type="button"
          onClick={() => {
            playSound('pop_tap');
            setHelpId(catalogIdToHelpId(g.id));
          }}
          aria-label={`How to play ${g.title}`}
          title={`How to play ${g.title}`}
          className="absolute right-3.5 top-5 z-20 grid h-8 w-8 place-items-center rounded-full border-2 border-ink bg-paper text-ink shadow-[2px_2px_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5 hover:bg-sun hover:text-on-sun active:translate-x-px active:translate-y-px active:shadow-none sm:right-4 sm:top-6"
        >
          <HelpCircle className="h-4 w-4" strokeWidth={2.6} />
        </button>
      </li>
    );
  };

  return (
    <section ref={topRef} className={cn('space-y-5 pb-10', className)} aria-label="Game editions">
      {/* Edition Header & Utility Bar */}
      <div className="sheet-flat flex flex-col gap-3 rounded-2xl border-2 border-ink bg-card p-3.5 shadow-print-sm sm:p-4">
        {showCategoryGrid && (
          <CategoryTabGrid
            items={categoryTabs}
            activeId={query.trim() ? null : tab}
            onSelect={(next) => switchCategoryPage(next)}
            variant="arcade-floor"
            ariaLabel="Game categories"
          />
        )}

        <div
          className={cn(
            'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
            showCategoryGrid && 'border-t-2 border-dashed border-ink/15 pt-3'
          )}
        >
          {/* Edition title + blurb */}
          <div className="flex min-w-0 items-center gap-3">
            {(() => {
              const Icon = CATEGORY_ICONS[tab];
              const accent = activeCatMeta?.accent;
              return (
                <span
                  className={cn(
                    'grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-ink shadow-[2px_2px_0_var(--shadow-ink)]',
                    accent ? ACCENT_CLS[accent] : 'bg-ink text-paper'
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={2.4} />
                </span>
              );
            })()}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-black leading-none sm:text-2xl">
                  {activeCatMeta ? activeCatMeta.label : 'All Games'}
                </h2>
                <span className="numeral inline-flex h-5 items-center rounded-md border-[1.5px] border-ink bg-paper px-1.5 text-[0.68rem] font-black text-ink">
                  {visible.length}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-ink-soft sm:text-sm">
                {activeCatMeta
                  ? activeCatMeta.blurb
                  : 'Every WordMates game across Wordle, Arcade, Party, and Quizzes.'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playSound('click_pallo');
                setFiltersOpen((o) => !o);
              }}
              aria-expanded={filtersOpen}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-xl border-2 border-ink px-3 text-xs font-extrabold transition-colors',
                filtersOpen || isSearchingOrFiltered
                  ? 'bg-cobalt text-on-cobalt shadow-print-sm'
                  : 'bg-paper text-ink hover:bg-ink/[0.06]'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filter</span>
              {isSearchingOrFiltered && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
            </button>

            <button
              type="button"
              onClick={surpriseMe}
              className="btn-press h-9 shrink-0 gap-1.5 bg-sun px-3.5 text-xs font-black text-on-sun [--press:3px]"
            >
              <Dices className="h-4 w-4" />
              Surprise me
            </button>
          </div>
        </div>

        {(filtersOpen || isSearchingOrFiltered || tab === 'all') && (
          <div className="flex flex-col gap-2.5 border-t border-dashed border-ink/20 pt-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search all ${GAME_CATALOG.length} games… (e.g. taboo, flags, crossword)`}
                aria-label="Search games"
                className="h-9 w-full rounded-lg border-2 border-ink bg-paper pl-9 pr-8 text-sm font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft focus-visible:border-cobalt"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-ink-soft hover:bg-ink/10 hover:text-ink"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_FILTERS.map(({ id, label, Icon }) => {
                const active = modeFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      playSound('click_pallo');
                      setModeFilter((cur) => (cur === id ? null : id));
                    }}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border-[1.5px] px-2.5 py-1 text-xs font-bold transition-colors',
                      active
                        ? 'border-ink bg-cobalt text-on-cobalt shadow-print-sm'
                        : 'border-ink/30 bg-paper text-ink-soft hover:border-ink hover:text-ink'
                    )}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Recently played quick-jump strip */}
      {recentGames.length > 0 && !isSearchingOrFiltered && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="kicker text-[0.7rem]">Jump back in</span>
          <div className="scrollbar-none -my-1 flex gap-2 overflow-x-auto px-0.5 py-1.5">
            {recentGames.map((g) => {
              const Icon = CATALOG_ICONS[g.id];
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    playSound('pop_tap');
                    onLaunch(g.id);
                  }}
                  className="sheet-flat board-paper inline-flex shrink-0 items-center gap-2 rounded-lg border-2 border-ink px-2.5 py-1.5 text-left transition-transform hover:-translate-y-0.5"
                >
                  <span className={cn('grid h-6 w-6 place-items-center rounded border-[1.5px] border-ink', ACCENT_CLS[g.accent])}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-display text-xs font-extrabold leading-none">{g.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Games Poster Grid */}
      {visible.length === 0 ? (
        <div className="sheet-flat rounded-2xl p-8 text-center">
          <p className="font-display text-xl font-black">No games match that filter</p>
          <p className="mt-1 text-sm text-ink-soft">Try clearing your search or switching editions.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setModeFilter(null);
              switchCategoryPage('all');
            }}
            className="btn-press mt-4 h-9 bg-card px-4 text-xs [--press:2px]"
          >
            Reset filters
          </button>
        </div>
      ) : groupedAll ? (
        <div className="space-y-8">
          {groupedAll.map(({ meta, games }) => {
            const CatIcon = CATEGORY_ICONS[meta.id];
            return (
              <div key={meta.id} className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'grid h-8 w-8 place-items-center rounded-lg border-2 border-ink shadow-[2px_2px_0_var(--shadow-ink)]',
                        ACCENT_CLS[meta.accent]
                      )}
                    >
                      <CatIcon className="h-4 w-4" strokeWidth={2.4} />
                    </span>
                    <div>
                      <h3 className="font-display text-xl font-black leading-none">{meta.label}</h3>
                      <p className="mt-0.5 text-xs font-semibold text-ink-soft">{meta.subtitle}</p>
                    </div>
                  </div>
                  {meta.id !== 'wordle' ? (
                    <button
                      type="button"
                      onClick={() => switchCategoryPage(meta.id, true)}
                      className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-1 text-xs font-extrabold text-ink hover:bg-paper"
                    >
                      Open section
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  ) : onBackToFront ? (
                    <button
                      type="button"
                      onClick={onBackToFront}
                      className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-ink bg-card px-2.5 py-1 text-xs font-extrabold text-ink hover:bg-paper"
                    >
                      Front Page
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  ) : null}
                </div>
                <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
                  {games.map((g, idx) => renderGameCard(g, idx))}
                </ul>
              </div>
            );
          })}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
          {visible.map((g, idx) => renderGameCard(g, idx))}
        </ul>
      )}

      {/* Edition Footer Navigator */}
      {!query.trim() && prevTab && nextTab && (
        <nav aria-label="Switch edition" className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-ink/20 pt-4">
          <button
            type="button"
            onClick={() => switchCategoryPage(prevTab, true)}
            className="btn-press h-10 gap-1.5 bg-card px-4 text-xs font-black text-ink [--press:3px]"
          >
            <ArrowLeft className="h-4 w-4" />
            {labelForTab(prevTab)}
          </button>

          {onBackToFront ? (
            <button
              type="button"
              onClick={onBackToFront}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border-2 border-ink bg-paper px-3.5 text-xs font-extrabold text-ink shadow-[2px_2px_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5"
            >
              <Newspaper className="h-3.5 w-3.5" />
              Front Page
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              {EDITION_CYCLE.map((t) => {
                const active = t === tab;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => switchCategoryPage(t, true)}
                    aria-current={active ? 'page' : undefined}
                    aria-label={labelForTab(t)}
                    className={cn(
                      'h-2.5 rounded-full border border-ink transition-all',
                      active ? 'w-8 bg-ink' : 'w-2.5 bg-card hover:bg-ink/30'
                    )}
                  />
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => switchCategoryPage(nextTab, true)}
            className="btn-press h-10 gap-1.5 bg-ink px-4 text-xs font-black text-paper [--press:3px]"
          >
            {labelForTab(nextTab)}
            <ArrowRight className="h-4 w-4" />
          </button>
        </nav>
      )}

      <GameHelpModal
        open={helpId !== null}
        onClose={() => setHelpId(null)}
        id={helpId ?? 'solo'}
        fixed
      />
    </section>
  );
}
