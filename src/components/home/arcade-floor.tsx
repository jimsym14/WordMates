'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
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
  Sparkles,
  Swords,
  User,
  Users,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';

import { ModeArt } from '@/components/play/mode-meta';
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

const CATEGORIES: { id: 'all' | CatalogCategory; label: string }[] = [
  { id: 'all', label: 'All games' },
  { id: 'arcade', label: 'Word Arcade' },
  { id: 'party', label: 'Party & Social' },
  { id: 'wordle', label: 'Classic Wordle' },
];

const QUICK_FILTERS: { id: CatalogFilterMode; label: string; Icon: LucideIcon }[] = [
  { id: 'solo', label: 'Solo', Icon: User },
  { id: '1v1', label: '1v1', Icon: Swords },
  { id: 'party', label: 'Party 3+', Icon: Users },
  { id: 'timed', label: 'Timed', Icon: Clock },
];

export function ArcadeFloor({
  onLaunch,
  className,
}: {
  onLaunch: (id: CatalogGameId) => void;
  className?: string;
}) {
  const { playSound } = useSound();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | CatalogCategory>('all');
  const [modeFilter, setModeFilter] = useState<CatalogFilterMode | null>(null);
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
        g.tagline.toLowerCase().includes(q) ||
        g.players.toLowerCase().includes(q) ||
        g.pace.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, category, modeFilter]);

  const recentGames = useMemo(
    () => recent.map((id) => CATALOG_BY_ID.get(id)).filter((g): g is CatalogGameEntry => Boolean(g)).slice(0, 4),
    [recent]
  );

  const surpriseMe = () => {
    const pool = filtered.length > 0 ? filtered : GAME_CATALOG;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick) return;
    playSound('ready');
    onLaunch(pick.id);
  };

  return (
    <section className={cn('space-y-4 pb-8', className)} aria-label="Arcade and Party games">
      {/* Search & Surprise bar */}
      <div className="sheet-flat flex flex-col gap-3 rounded-xl border-2 border-ink bg-card p-3 shadow-print-sm sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search games, vibes, tags… (e.g. crossword, party, fast)"
              aria-label="Search games"
              className="h-10 w-full rounded-lg border-2 border-ink bg-paper pl-9 pr-8 text-sm font-semibold outline-none placeholder:font-normal placeholder:text-ink-soft focus-visible:border-cobalt"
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
          <button
            type="button"
            onClick={surpriseMe}
            className="btn-press h-10 shrink-0 gap-1.5 bg-sun px-3.5 text-sm text-on-sun [--press:3px]"
          >
            <Dices className="h-4 w-4" />
            Surprise me
          </button>
        </div>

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

          <span className="mx-1 hidden h-4 w-px bg-ink/20 sm:inline-block" aria-hidden />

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
                    : 'border-ink/30 bg-card text-ink-soft hover:border-ink hover:text-ink'
                )}
              >
                <Icon className="h-3 w-3" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Recently played quick-jump strip */}
      {recentGames.length > 0 && !query && category === 'all' && !modeFilter && (
        <div className="space-y-2">
          <p className="kicker px-0.5 text-xs">Jump back in</p>
          <div className="scrollbar-none flex gap-2 overflow-x-auto pb-1">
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
                  className="sheet-flat board-paper inline-flex shrink-0 items-center gap-2 rounded-lg border-2 border-ink px-3 py-1.5 text-left transition-transform hover:-translate-y-0.5"
                >
                  <span className={cn('grid h-7 w-7 place-items-center rounded border-[1.5px] border-ink', ACCENT_CLS[g.accent])}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-display text-sm font-extrabold leading-none">{g.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Results grid */}
      {filtered.length === 0 ? (
        <div className="sheet-flat p-8 text-center">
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
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {filtered.map((g, idx) => {
            const Icon = CATALOG_ICONS[g.id];
            const tilt = idx % 2 ? 0.7 : -0.7;
            return (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => {
                    playSound('pop_tap');
                    onLaunch(g.id);
                  }}
                  className="group sheet board-paper home-mode-card relative flex h-full w-full items-center gap-3.5 overflow-hidden p-3.5 text-left transition-[transform,box-shadow] duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--shadow-ink)] active:translate-x-1 active:translate-y-1 active:shadow-none sm:flex-col sm:items-stretch sm:justify-between sm:gap-3 sm:p-4"
                  style={{ '--tilt': `${tilt}deg` } as CSSProperties}
                >
                  {/* Top row on desktop / left icon on mobile */}
                  <div className="relative z-10 flex shrink-0 items-start justify-between gap-2 sm:w-full">
                    <span
                      className={cn(
                        'home-mode-icon grid h-12 w-12 shrink-0 place-items-center rounded-lg border-2 border-ink shadow-print-sm transition-transform duration-300 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] group-hover:rotate-[var(--tilt)] group-hover:scale-110 sm:h-11 sm:w-11',
                        ACCENT_CLS[g.accent]
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    <div className="hidden items-center gap-1.5 sm:flex">
                      {g.badge && (
                        <span className="rounded-full border-[1.5px] border-ink bg-paper px-2 py-0.5 text-[0.65rem] font-black uppercase text-ink">
                          {g.badge}
                        </span>
                      )}
                      <ArrowRight className="h-4 w-4 text-ink transition-transform duration-150 group-hover:translate-x-1" />
                    </div>
                  </div>

                  {/* ModeArt preview (desktop/tablet) */}
                  <div className="relative z-10 hidden min-h-[2.75rem] items-center sm:flex">
                    <ModeArt mode={g.artKey} className="origin-left scale-95" />
                  </div>

                  {/* Title, tagline & player/pace pills */}
                  <div className="relative z-10 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-display text-lg font-extrabold leading-tight sm:text-xl">
                        {g.title}
                      </span>
                      {g.badge && (
                        <span className="shrink-0 rounded-full border-[1.5px] border-ink bg-paper px-1.5 py-0.5 text-[0.6rem] font-black uppercase text-ink sm:hidden">
                          {g.badge}
                        </span>
                      )}
                    </div>
                    <p className="home-mode-body mt-0.5 line-clamp-2 text-[0.82rem] leading-snug text-ink-soft">
                      {g.tagline}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.68rem] font-bold text-ink-soft">
                      <span className="rounded border border-ink/25 bg-paper/90 px-1.5 py-0.5 text-ink">
                        {g.players}
                      </span>
                      <span className="rounded border border-ink/25 bg-paper/90 px-1.5 py-0.5 text-ink">
                        {g.pace}
                      </span>
                    </div>
                  </div>

                  <ArrowRight className="relative z-10 h-5 w-5 shrink-0 text-ink sm:hidden" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
