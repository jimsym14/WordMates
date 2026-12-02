/**
 * Cosmetics catalogue + level curve. Shared by client (display) and server (rules).
 * Secret items are listed by id only; how to unlock them lives on the server.
 */

import { THEME_BY_KEY } from '@/lib/themes';
import type { Counts } from '@/lib/rewards/achievements';

/**
 * theme  – page colours            frame  – ring around your picture
 * tiles  – letter squares          keys   – keyboard
 * paper  – the surface under game boards
 * ink    – the colour of your name, wherever others see it
 * title  – a line under your name
 * banner – the strip behind you on your profile card
 */
export type Slot = 'theme' | 'frame' | 'tiles' | 'keys' | 'paper' | 'ink' | 'title' | 'banner';

export interface CatalogItem {
  id: string; // `${slot}:${key}`
  slot: Slot;
  key: string;
  name: string;
  /** Unlocks automatically at this level. */
  level?: number;
  /** Can be bought for this many coins. */
  price?: number;
  /** Unlocks at this ranked rating (peak). */
  elo?: number;
  /** Unlocks with this achievement. */
  achievement?: string;
  /** Hidden until owned. */
  secret?: boolean;
  /** Swatch colours for previews. */
  swatch: string[];
}

const item = (slot: Slot, key: string, name: string, swatch: string[], rule: Partial<CatalogItem> = {}): CatalogItem => ({
  id: `${slot}:${key}`,
  slot,
  key,
  name,
  swatch,
  ...rule,
});

const themeItem = (key: string, rule: Partial<CatalogItem> = {}) => {
  const t = THEME_BY_KEY.get(key);
  if (!t) throw new Error(`Unknown theme ${key}`);
  return item('theme', key, t.name, [t.light.paper, t.light.ink, t.light.pink, t.dark.paper], rule);
};

export const CATALOG: CatalogItem[] = [
  // Themes: page colours, defined in src/lib/themes.ts. Light/dark is a separate setting.
  themeItem('classic'),
  themeItem('cyanotype', { level: 3 }),
  themeItem('greenroom', { level: 6 }),
  themeItem('archive', { level: 10 }),
  themeItem('nightshift', { price: 300 }),
  themeItem('gilt', { elo: 1500 }),
  themeItem('harbor', { level: 8 }),
  themeItem('matcha', { price: 250 }),
  themeItem('broadsheet', { level: 13 }),
  themeItem('lilac', { price: 350 }),
  themeItem('mono', { level: 20 }),
  themeItem('teamo', { secret: true }),

  // Profile frames: the ring around your initials.
  item('frame', 'none', 'Plain', ['#1B2140']),
  item('frame', 'postmark', 'Postmark', ['#2F5BFF'], { level: 2 }),
  item('frame', 'halftone', 'Halftone', ['#FF3E8A'], { price: 150 }),
  item('frame', 'laurel', 'Laurel', ['#12A065'], { level: 8 }),
  item('frame', 'sunburst', 'Sunburst', ['#FFC21A'], { level: 15 }),
  item('frame', 'champion', 'Champion', ['#C9971A', '#1B2140'], { elo: 1600 }),
  item('frame', 'hearts', 'Hearts', ['#FF2E88'], { secret: true }),

  // Tile skins: the letter squares.
  item('tiles', 'classic', 'Riso', ['#12A065', '#FFC21A', '#1B2140']),
  item('tiles', 'letterpress', 'Letterpress', ['#1B2140', '#F2EFE6'], { level: 4 }),
  item('tiles', 'typewriter', 'Typewriter', ['#2B2B2B', '#EDE6D6'], { price: 200 }),
  item('tiles', 'stencil', 'Stencil', ['#EF4B2F', '#1B2140'], { level: 12 }),
  item('tiles', 'candy', 'Candy', ['#7BE0B5', '#FFD66B', '#C9C3E6'], { price: 250 }),
  item('tiles', 'teamo', 'Te amo', ['#FF2E88', '#FFB3D1'], { secret: true }),

  // Keyboard skins.
  item('keys', 'classic', 'Riso', ['#FBF9F3', '#1B2140']),
  item('keys', 'typewriter', 'Typewriter', ['#1E1E1E', '#EDE6D6'], { level: 5 }),
  item('keys', 'linotype', 'Linotype', ['#C9971A', '#2B2410'], { price: 180 }),
  item('keys', 'neon', 'Neon', ['#16131F', '#B7FF3E'], { level: 14 }),
  item('keys', 'teamo', 'Te amo', ['#FFE3EE', '#FF2E88'], { secret: true }),

  // Board paper: what the game boards are printed on. Drawn in the theme's own inks.
  item('paper', 'plain', 'Plain', []),
  item('paper', 'graph', 'Graph', [], { level: 2 }),
  item('paper', 'ruled', 'Ruled', [], { price: 100 }),
  item('paper', 'dots', 'Dot grid', [], { price: 160 }),
  item('paper', 'kraft', 'Kraft', [], { level: 11 }),
  item('paper', 'blueprint', 'Blueprint', [], { price: 260 }),
  item('paper', 'linen', 'Linen', [], { level: 18 }),

  // Name colour: uses the theme's accents, so it stays readable on every theme.
  item('ink', 'plain', 'Ink', []),
  item('ink', 'pink', 'Accent', [], { level: 2 }),
  item('ink', 'cobalt', 'Second accent', [], { price: 80 }),
  item('ink', 'kelly', 'Green', [], { level: 7 }),
  item('ink', 'tomato', 'Vermilion', [], { price: 120 }),
  item('ink', 'duo', 'Two-tone', [], { price: 400 }),
  item('ink', 'gilt', 'Gilt', [], { elo: 1500 }),

  // Titles: a line under your name. Most are earned, a couple are for sale.
  item('title', 'none', 'No title', []),
  item('title', 'cub', 'Cub reporter', [], { level: 4 }),
  item('title', 'columnist', 'Columnist', [], { level: 12 }),
  item('title', 'editor', 'Editor', [], { level: 25 }),
  item('title', 'night-owl', 'Night owl', [], { price: 120 }),
  item('title', 'puzzler', 'Puzzler', [], { price: 200 }),
  item('title', 'regular', 'Regular', [], { achievement: 'regular' }),
  item('title', 'early-bird', 'Early bird', [], { achievement: 'early-bird' }),
  item('title', 'subscriber', 'Subscriber', [], { achievement: 'month' }),
  item('title', 'rival', 'Rival', [], { achievement: 'rival' }),
  item('title', 'team-player', 'Team player', [], { achievement: 'team' }),
  item('title', 'wordsmith', 'Wordsmith', [], { achievement: 'wordsmith' }),
  item('title', 'bot-breaker', 'Bot breaker', [], { achievement: 'bot-breaker' }),
  item('title', 'mind-reader', 'Mind reader', [], { achievement: 'mind-reader' }),
  item('title', 'quick-draw', 'Quick draw', [], { achievement: 'quick' }),

  // Banners: behind you on your profile card.
  item('banner', 'none', 'Plain', []),
  item('banner', 'halftone', 'Halftone', [], { level: 3 }),
  item('banner', 'awning', 'Awning', [], { price: 150 }),
  item('banner', 'rules', 'Column rules', [], { level: 9 }),
  item('banner', 'confetti', 'Confetti', [], { price: 220 }),
  item('banner', 'sunrise', 'Sunrise', [], { level: 16 }),
  item('banner', 'hearts', 'Hearts', [], { secret: true }),
];

export const CATALOG_BY_ID = new Map(CATALOG.map((i) => [i.id, i]));

export const DEFAULT_EQUIPPED: Record<Slot, string> = {
  theme: 'classic',
  frame: 'none',
  tiles: 'classic',
  keys: 'classic',
  paper: 'plain',
  ink: 'plain',
  title: 'none',
  banner: 'none',
};

/** What other players see of you: carried on your public profile. */
export type Looks = Partial<Pick<Record<Slot, string>, 'frame' | 'ink' | 'title' | 'banner'>>;

export const titleName = (key?: string | null) => (key && key !== 'none' ? CATALOG_BY_ID.get(`title:${key}`)?.name ?? null : null);

export const FREE_ITEMS = CATALOG.filter((i) => !i.level && !i.price && !i.elo && !i.secret).map((i) => i.id);

/** XP needed to reach `level` from zero: 50, 150, 300, 500… (triangular × 50). */
export const xpForLevel = (level: number) => (50 * (level - 1) * level) / 2;

export function levelForXp(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level += 1;
  return level;
}

export function levelProgress(xp: number) {
  const level = levelForXp(xp);
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, into: xp - from, span: to - from, pct: (xp - from) / (to - from) };
}

export interface RewardsState {
  xp: number;
  coins: number;
  level: number;
  owned: string[];
  equipped: Record<Slot, string>;
  rating: { elo: number; peak: number; games: number; wins: number; losses: number; draws: number } | null;
  counts: Counts;
  achievements: string[];
}

export interface ClaimResult {
  xp: number;
  coins: number;
  level: number;
  levelUp: number | null;
  unlocked: string[];
  /** Achievement names earned by this claim. */
  achieved?: string[];
  state: RewardsState;
  alreadyClaimed?: boolean;
}
