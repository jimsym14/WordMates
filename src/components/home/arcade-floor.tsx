'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Clock,
  Dices,
  Drama,
  Flag,
  Flame,
  Globe2,
  Grid2x2,
  HelpCircle,
  KeyRound,
  LayoutGrid,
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

import { GameBadge } from '@/components/home/game-badge';
import { GameVisual } from '@/components/home/game-visual';
import { useSound } from '@/components/sound-provider';
import {
  CATALOG_BY_ID,
  GAME_CATALOG,
  RECENT_GAMES_EVENT,
  readRecentGames,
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

const CATEGORY_LABEL: Record<CatalogCategory, string> = {
  party: 'Party & Social',
  arcade: 'Word Arcade',
  wordle: 'Classic Wordle',
};

const CATEGORIES: { id: 'all' | CatalogCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'party', label: 'Party & Social' },
  { id: 'arcade', label: 'Word Arcade' },
  { id: 'wordle', label: 'Classic Wordle' },
];

const QUICK_FILTERS: { id: CatalogFilterMode; label: string; Icon: LucideIcon }[] = [
  { id: 'solo', label: 'Solo', Icon: User },
  { id: '1v1', label: '1v1', Icon: Swords },
  { id: 'party', label: 'Party 3+', Icon: Users },
  { id: 'timed', label: 'Timed', Icon: Clock },
];

/** Show only 4 big poster cards per page so every game has room to shine. */
const PAGE_SIZE = 4;

export function ArcadeFloor({
  onLaunch,
  className,
}: {
  onLaunch: (id: CatalogGameId) => void;
  className?: string;
}) {
  const { playSound } = useSound();
  const topRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | CatalogCategory>('all');
  const [modeFilter, setModeFilter] = useState<CatalogFilterMode | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [recent, setRecent] = useState<CatalogGameId[]>([]);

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAME_CATALOG.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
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
  }, [query, category, modeFilter]);

  // Reset pagination whenever filters/search change.
  useEffect(() => {
    setPage(0);
  }, [query, category, modeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const isSearching = query.trim().length > 0;
  const visible = showAll || isSearching
    ? filtered
    : filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const recentGames = useMemo(
    () => recent.map((id) => CATALOG_BY_ID.get(id)).filter((g): g is CatalogGameEntry => Boolean(g)).slice(0, 3),
    [recent]
  );

  const surpriseMe = () => {
    const pool = filtered.length > 0 ? filtered : GAME_CATALOG;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick) return;
    playSound('ready');
    onLaunch(pick.id);
  };

  const goPage = (next: number) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, next));
    if (clamped === safePage) return;
    playSound('click_pallo');
    setPage(clamped);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const startIdx = safePage * PAGE_SIZE + 1;
  const endIdx = Math.min(filtered.length, (safePage + 1) * PAGE_SIZE);

  return (
    <section ref={topRef} className={cn('space-y-5 pb-10', className)} aria-label="Arcade and Party games">
      {/* Slim, focused category & quick-tools bar */}
      <div className="sheet-flat flex flex-col gap-3 rounded-2xl border-2 border-ink bg-card p-3 shadow-print-sm sm:p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Category pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    playSound('click_pallo');
                    setCategory(cat.id);
                  }}
                  aria-pressed={active}
                  className={cn(
                    'rounded-full border-[1.5px] border-ink px-3 py-1 text-xs font-extrabold transition-colors',
                    active ? 'bg-ink text-paper shadow-print-sm' : 'bg-paper text-ink hover:bg-ink/[0.06]'
                  )}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Compact Search toggle + Surprise me */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                playSound('click_pallo');
                setFiltersOpen((o) => !o);
              }}
              aria-expanded={filtersOpen}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg border-2 border-ink px-3 text-xs font-extrabold transition-colors',
                filtersOpen || query || modeFilter
                  ? 'bg-cobalt text-on-cobalt shadow-print-sm'
                  : 'bg-paper text-ink hover:bg-ink/[0.06]'
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filter</span>
              {(query || modeFilter) && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
            </button>

            <button
              type="button"
              onClick={surpriseMe}
              className="btn-press h-9 shrink-0 gap-1.5 bg-sun px-3 text-xs font-black text-on-sun [--press:3px]"
            >
              <Dices className="h-4 w-4" />
              Surprise me
            </button>
          </div>
        </div>

        {/* Collapsible Search & Mode Chips — keeps poster cards right above the fold */}
        {(filtersOpen || query || modeFilter) && (
          <div className="flex flex-col gap-2.5 border-t border-dashed border-ink/20 pt-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search games or vibes… (e.g. taboo, flags, fast)"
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

      {/* Recently played quick-jump strip (capped to 3) */}
      {recentGames.length > 0 && !query && category === 'all' && !modeFilter && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="kicker text-[0.7rem]">Jump back in</span>
          <div className="scrollbar-none flex gap-2 overflow-x-auto pb-0.5">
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

      {/* Focused Poster Gallery: 1 wide card per row on mobile, 2 spacious showcase cards per row on md+ (4 per page) */}
      {filtered.length === 0 ? (
        <div className="sheet-flat rounded-2xl p-8 text-center">
          <p className="font-display text-xl font-black">No games match that filter</p>
          <p className="mt-1 text-sm text-ink-soft">Try clearing your search or switching category pills.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
              setModeFilter(null);
            }}
            className="btn-press mt-4 h-9 bg-card px-4 text-xs [--press:2px]"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <>
          {/* Compact Page Count & View-All header */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
            <p className="text-xs font-extrabold text-ink-soft">
              {showAll || isSearching
                ? `Showing all ${filtered.length} ${filtered.length === 1 ? 'game' : 'games'}`
                : `Showing ${startIdx}–${endIdx} of ${filtered.length} games`}
            </p>
            {filtered.length > PAGE_SIZE && !isSearching && (
              <button
                type="button"
                onClick={() => {
                  playSound('click_pallo');
                  setShowAll((v) => !v);
                }}
                className="text-xs font-extrabold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
              >
                {showAll ? 'Show 4 at a time' : `View all ${filtered.length}`}
              </button>
            )}
          </div>

          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
            {visible.map((g, idx) => {
              const Icon = CATALOG_ICONS[g.id];
              const tilt = idx % 2 ? 1.1 : -1.1;
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => {
                      playSound('pop_tap');
                      onLaunch(g.id);
                    }}
                    className="group sheet board-paper home-mode-card relative flex h-full w-full flex-col items-stretch justify-between gap-4 overflow-hidden rounded-2xl p-4 text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none sm:p-5"
                    style={{ '--tilt': `${tilt}deg` } as CSSProperties}
                  >
                    {/* Top accent bar */}
                    <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-2', BAR_CLS[g.accent])} />

                    {/* Hero Header: Oversized Icon + Bold Title + Genre Hook + Badge */}
                    <div className="relative z-10 flex items-start justify-between gap-3 pt-1">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className={cn(
                            'home-mode-icon gv-icon-alive grid h-14 w-14 shrink-0 place-items-center rounded-xl border-2 border-ink shadow-print-sm transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[var(--tilt)] group-hover:scale-110',
                            ACCENT_CLS[g.accent]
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
                            {g.badge && <GameBadge label={g.badge} delay={idx * 140} />}
                          </div>
                          <span className="mt-1 block font-display text-sm font-extrabold text-ink">
                            {g.hook}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Large, Always-Visible Game Board Visualization (mobile & desktop) */}
                    <GameVisual id={g.id} accent={g.accent} size="card" />

                    {/* Clear explanation of what the game is */}
                    <p className="home-mode-body relative z-10 text-sm leading-relaxed text-ink-soft">
                      {g.tagline}
                    </p>

                    {/* Footer metadata + bold Play pill */}
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-ink/15 pt-3">
                      <div className="flex flex-wrap items-center gap-1.5 text-[0.7rem] font-bold">
                        <span className="rounded-md border border-ink/25 bg-paper px-2 py-0.5 text-ink">
                          {g.players}
                        </span>
                        <span className="rounded-md border border-ink/25 bg-paper px-2 py-0.5 text-ink">
                          {g.pace}
                        </span>
                        <span className="hidden rounded-md border border-ink/15 bg-paper/70 px-2 py-0.5 text-[0.65rem] uppercase tracking-wide text-ink-soft sm:inline-block">
                          {CATEGORY_LABEL[g.category]}
                        </span>
                      </div>

                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg border-2 border-ink px-3 py-1 font-display text-xs font-black shadow-[2px_2px_0_var(--shadow-ink)] transition-transform duration-150 group-hover:translate-x-0.5',
                          ACCENT_CLS[g.accent]
                        )}
                      >
                        Play
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Crisp Pagination Deck (4 games per page) */}
          {!showAll && !isSearching && totalPages > 1 && (
            <nav aria-label="Games pagination" className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => goPage(safePage - 1)}
                className="btn-press h-10 gap-1.5 bg-card px-4 text-xs font-black text-ink [--press:3px] disabled:opacity-40"
              >
                <ArrowLeft className="h-4 w-4" />
                Prev 4
              </button>

              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalPages }, (_, i) => {
                  const active = i === safePage;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => goPage(i)}
                      aria-current={active ? 'page' : undefined}
                      aria-label={`Page ${i + 1}`}
                      className={cn(
                        'numeral grid h-9 w-9 place-items-center rounded-lg border-2 border-ink text-xs font-black transition-colors',
                        active ? 'bg-ink text-paper shadow-print-sm' : 'bg-card text-ink hover:bg-paper-sunk'
                      )}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => goPage(safePage + 1)}
                className="btn-press h-10 gap-1.5 bg-ink px-4 text-xs font-black text-paper [--press:3px] disabled:opacity-40"
              >
                Next 4
                <ArrowRight className="h-4 w-4" />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
