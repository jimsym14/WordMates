/**
 * Cosmetics catalogue + level curve. Shared by client (display) and server (rules).
 * Secret items are listed by id only; how to unlock them lives on the server.
 */

import { THEME_BY_KEY } from '@/lib/themes';
import type { Counts } from '@/lib/rewards/achievements';
import type { PatternColors } from '@/lib/rewards/palettes';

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
  themeItem('greenroom', { level: 7 }),
  themeItem('archive', { level: 10 }),
  themeItem('nightshift', { price: 280 }),
  themeItem('gilt', { elo: 1450 }),
  themeItem('harbor', { level: 11 }),
  themeItem('matcha', { price: 240 }),
  themeItem('broadsheet', { level: 17 }),
  themeItem('lilac', { price: 320 }),
  themeItem('mono', { level: 20 }),
  themeItem('terracotta', { level: 5 }),
  themeItem('citrus', { price: 180 }),
  themeItem('espresso', { level: 9 }),
  themeItem('riviera', { price: 220 }),
  themeItem('herbarium', { level: 13 }),
  themeItem('porcelain', { price: 260 }),
  themeItem('ukiyoe', { level: 15 }),
  themeItem('sunday', { price: 300 }),
  themeItem('alpine', { level: 19 }),
  themeItem('bordeaux', { price: 340 }),
  themeItem('afterhours', { price: 360 }),
  themeItem('artdeco', { elo: 1600 }),
  themeItem('teamo', { secret: true }),

  // Profile frames: patterns around your picture (customisable in any two inks once owned).
  item('frame', 'none', 'Plain', ['#1B2140']),
  item('frame', 'postmark', 'Airmail Postmark', ['#2F5BFF', '#EF4B2F'], { level: 2 }),
  item('frame', 'stamp', 'Postage Stamp', ['#2F5BFF', '#FF3E8A'], { price: 120 }),
  item('frame', 'halftone', 'Riso Pop', ['#FF3E8A', '#FFC21A'], { price: 140 }),
  item('frame', 'typewriter', 'Keycap Ring', ['#1B2140', '#FFC21A'], { level: 6 }),
  item('frame', 'wax-seal', 'Wax Seal', ['#EF4B2F', '#FFC21A'], { price: 160 }),
  item('frame', 'laurel', 'Editor’s Laurel', ['#12A065', '#FFC21A'], { level: 9 }),
  item('frame', 'tile-rack', 'Letter Tiles', ['#12A065', '#FFC21A'], { price: 180 }),
  item('frame', 'origami', 'Folded Star', ['#FF3E8A', '#2F5BFF'], { level: 14 }),
  item('frame', 'comic-pow', 'Comic Burst', ['#FFC21A', '#FF3E8A'], { price: 200 }),
  item('frame', 'celestial', 'Almanac Moon', ['#2F5BFF', '#FFC21A'], { level: 16 }),
  item('frame', 'sunburst', 'Morning Edition', ['#FFC21A', '#EF4B2F'], { level: 18 }),
  item('frame', 'vinyl', 'Press Record', ['#1B2140', '#FF3E8A'], { price: 220 }),
  item('frame', 'ticket', 'Front Row', ['#EF4B2F', '#FFC21A'], { level: 21 }),
  item('frame', 'botanical', 'Pressed Flowers', ['#FF3E8A', '#12A065'], { price: 240 }),
  item('frame', 'arcade', 'Pixel Bezel', ['#2F5BFF', '#12A065'], { price: 260 }),
  item('frame', 'ribbon-award', 'Blue Ribbon', ['#2F5BFF', '#FFC21A'], { level: 24 }),
  item('frame', 'collage', 'Torn Zine', ['#FF3E8A', '#FFC21A'], { price: 280 }),
  item('frame', 'champion', 'Press Crown', ['#D4A017', '#FF3E8A'], { elo: 1500 }),
  item('frame', 'hearts', 'Love Letter', ['#FF2E88', '#FFC21A'], { secret: true }),

  // Tile skins: the letter squares.
  item('tiles', 'classic', 'Riso', ['#12A065', '#FFC21A', '#1B2140']),
  item('tiles', 'letterpress', 'Letterpress', ['#1B2140', '#F2EFE6'], { level: 4 }),
  item('tiles', 'typewriter', 'Typewriter', ['#2B2B2B', '#EDE6D6'], { price: 180 }),
  item('tiles', 'stencil', 'Stencil', ['#EF4B2F', '#1B2140'], { level: 12 }),
  item('tiles', 'candy', 'Candy', ['#7BE0B5', '#FFD66B', '#C9C3E6'], { price: 220 }),
  item('tiles', 'teamo', 'Te amo', ['#FF2E88', '#FFB3D1'], { secret: true }),

  // Keyboard skins.
  item('keys', 'classic', 'Riso', ['#FBF9F3', '#1B2140']),
  item('keys', 'typewriter', 'Typewriter', ['#1E1E1E', '#EDE6D6'], { level: 5 }),
  item('keys', 'linotype', 'Linotype', ['#C9971A', '#2B2410'], { price: 180 }),
  item('keys', 'neon', 'Neon', ['#16131F', '#B7FF3E'], { level: 15 }),
  item('keys', 'teamo', 'Te amo', ['#FFE3EE', '#FF2E88'], { secret: true }),

  // Board paper: what the game boards are printed on. Drawn in the theme's own inks.
  item('paper', 'plain', 'Plain', []),
  item('paper', 'graph', 'Graph', [], { level: 2 }),
  item('paper', 'ruled', 'Ruled', [], { price: 80 }),
  item('paper', 'dots', 'Dot grid', [], { price: 140 }),
  item('paper', 'kraft', 'Kraft', [], { level: 14 }),
  item('paper', 'blueprint', 'Blueprint', [], { price: 220 }),
  item('paper', 'linen', 'Linen', [], { level: 22 }),
  item('paper', 'crossword', 'Crossword', [], { level: 6 }),
  item('paper', 'stripes', 'Deckchair', [], { price: 100 }),
  item('paper', 'halftone', 'Riso Halftone', [], { level: 8 }),
  item('paper', 'gingham', 'Gingham', [], { price: 120 }),
  item('paper', 'ledger', 'Ledger', [], { level: 11 }),
  item('paper', 'airmail', 'Airmail', [], { price: 160 }),
  item('paper', 'music', 'Sheet Music', [], { price: 180 }),
  item('paper', 'isometric', 'Isometric', [], { level: 17 }),
  item('paper', 'terrazzo', 'Terrazzo', [], { price: 200 }),
  item('paper', 'herringbone', 'Herringbone', [], { level: 19 }),
  item('paper', 'topography', 'Topo Map', [], { price: 240 }),
  item('paper', 'constellation', 'Star Chart', [], { elo: 1350 }),

  // Name colour: uses the theme's accents, so it stays readable on every theme.
  item('ink', 'plain', 'Ink', []),
  item('ink', 'pink', 'Accent', [], { level: 2 }),
  item('ink', 'cobalt', 'Second accent', [], { price: 80 }),
  item('ink', 'kelly', 'Green', [], { level: 7 }),
  item('ink', 'tomato', 'Vermilion', [], { price: 120 }),
  item('ink', 'duo', 'Two-tone', [], { price: 280 }),
  item('ink', 'gilt', 'Gilt', [], { elo: 1300 }),

  // Titles: a line under your name. Most are earned, a couple are for sale.
  item('title', 'none', 'No title', []),
  item('title', 'cub', 'Cub reporter', [], { level: 4 }),
  item('title', 'columnist', 'Columnist', [], { level: 12 }),
  item('title', 'editor', 'Editor', [], { level: 25 }),
  item('title', 'night-owl', 'Night owl', [], { price: 100 }),
  item('title', 'puzzler', 'Puzzler', [], { price: 160 }),
  item('title', 'regular', 'Regular', [], { achievement: 'regular' }),
  item('title', 'early-bird', 'Early bird', [], { achievement: 'early-bird' }),
  item('title', 'subscriber', 'Subscriber', [], { achievement: 'month' }),
  item('title', 'rival', 'Rival', [], { achievement: 'rival' }),
  item('title', 'team-player', 'Team player', [], { achievement: 'team' }),
  item('title', 'wordsmith', 'Wordsmith', [], { achievement: 'wordsmith' }),
  item('title', 'bot-breaker', 'Bot breaker', [], { achievement: 'bot-breaker' }),
  item('title', 'mind-reader', 'Mind reader', [], { achievement: 'mind-reader' }),
  item('title', 'quick-draw', 'Quick draw', [], { achievement: 'quick' }),

  // Banners: patterns behind you on your header & profile card (customisable in any two inks once owned).
  item('banner', 'none', 'Plain Press', ['#FFC21A', '#1B2140']),
  item('banner', 'halftone', 'Halftone Screen', ['#FF3E8A', '#FFC21A'], { level: 3 }),
  item('banner', 'checker', 'Tilt Check', ['#2F5BFF', '#FBF9F3'], { price: 100 }),
  item('banner', 'crossword', 'Crossword Grid', ['#FBF9F3', '#FFC21A'], { level: 8 }),
  item('banner', 'awning', 'Awning Stripes', ['#FF3E8A', '#FBF9F3'], { price: 120 }),
  item('banner', 'waves', 'Woodcut Waves', ['#2F5BFF', '#FFC21A'], { price: 140 }),
  item('banner', 'marquee', 'Ticket Marquee', ['#EF4B2F', '#FFC21A'], { level: 10 }),
  item('banner', 'stamps', 'Airmail Border', ['#EF4B2F', '#2F5BFF'], { price: 160 }),
  item('banner', 'rules', 'Column Rules', ['#E3DFD3', '#2F5BFF'], { level: 13 }),
  item('banner', 'zigzag', 'Chevron Press', ['#FF3E8A', '#2F5BFF'], { price: 180 }),
  item('banner', 'tiles', 'Scattered Tiles', ['#12A065', '#FFC21A'], { level: 16 }),
  item('banner', 'confetti', 'Press Confetti', ['#FF3E8A', '#2F5BFF'], { price: 200 }),
  item('banner', 'terrazzo', 'Paper Cutouts', ['#EF4B2F', '#12A065'], { price: 220 }),
  item('banner', 'starfield', 'Almanac Sky', ['#1B2140', '#FFC21A'], { level: 18 }),
  item('banner', 'argyle', 'Argyle Knit', ['#12A065', '#FF3E8A'], { price: 240 }),
  item('banner', 'sunrise', 'Morning Burst', ['#FFC21A', '#FF3E8A'], { level: 20 }),
  item('banner', 'arcade', 'Pixel Weave', ['#FF3E8A', '#2F5BFF'], { price: 260 }),
  item('banner', 'topography', 'Ink Contours', ['#2F5BFF', '#12A065'], { level: 23 }),
  item('banner', 'botanical', 'Press Florals', ['#12A065', '#FFC21A'], { price: 280 }),
  item('banner', 'prism', 'Diamond Prism', ['#FFC21A', '#2F5BFF'], { elo: 1400 }),
  item('banner', 'hearts', 'Love Notes', ['#FF3E8A', '#EF4B2F'], { secret: true }),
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
export type Looks = Partial<Pick<Record<Slot, string>, 'frame' | 'ink' | 'title' | 'banner'>> & {
  frameColors?: PatternColors | null;
  bannerColors?: PatternColors | null;
};

export const titleName = (key?: string | null) => (key && key !== 'none' ? CATALOG_BY_ID.get(`title:${key}`)?.name ?? null : null);

export const FREE_ITEMS = CATALOG.filter((i) => !i.level && !i.price && !i.elo && !i.achievement && !i.secret).map((i) => i.id);

/** XP needed to reach `level` from zero: 50, 150, 300, 500… (triangular × 50). */
export const xpForLevel = (level: number) => (50 * (level - 1) * level) / 2;

/** Coins awarded when crossing into `level` (20¢ at L2, +2¢ per level, capped at 70¢ from L27+). */
export const levelUpCoins = (level: number) => (level < 2 ? 0 : Math.min(70, 16 + level * 2));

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
  /** Saved two-ink custom colours keyed by item id (`banner:*`, `frame:*`). */
  customColors: Record<string, PatternColors>;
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
