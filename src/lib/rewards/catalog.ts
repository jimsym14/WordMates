/**
 * Cosmetics catalogue + level curve. Shared by client (display) and server (rules).
 * Secret items are listed by id only; how to unlock them lives on the server.
 */

import { THEME_BY_KEY } from '@/lib/themes';
import type { Counts } from '@/lib/rewards/achievements';
import type { EventCounts } from '@/lib/rewards/events';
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

/** Slots only you see (applied as classes on <html>), never shown to other players. */
export type LocalSlot = 'theme' | 'tiles' | 'keys' | 'paper';
export const LOCAL_SLOTS: readonly LocalSlot[] = ['theme', 'tiles', 'keys', 'paper'] as const;
export const isLocalSlot = (slot: string): slot is LocalSlot =>
  slot === 'theme' || slot === 'tiles' || slot === 'keys' || slot === 'paper';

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
  /** Unlocks during this recurring seasonal holiday event. */
  event?: string;
  /** Which stage (1–5) of the seasonal event unlocks this item. */
  eventStage?: number;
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
  // Studied aesthetic worlds
  themeItem('aero', { price: 220 }),
  themeItem('win98', { price: 200 }),
  themeItem('luna', { price: 200 }),
  themeItem('vista', { price: 240 }),
  themeItem('win7', { price: 240 }),
  themeItem('heian', { price: 280 }),
  themeItem('samurai', { level: 14 }),
  themeItem('matrix', { price: 260 }),
  themeItem('royal', { elo: 1550 }),
  themeItem('neumorph', { price: 220 }),
  themeItem('vectordelia', { price: 240 }),
  themeItem('morute', { price: 240 }),
  themeItem('softclub', { level: 12 }),
  themeItem('weirdcore', { price: 260 }),
  themeItem('vaporwave', { price: 260 }),
  themeItem('cyberpunk', { price: 320 }),
  themeItem('nihon', { level: 8 }),
  themeItem('y2k', { price: 280 }),
  themeItem('bauhaus', { level: 16 }),
  themeItem('solarpunk', { price: 240 }),
  themeItem('cassette', { level: 21 }),
  themeItem('minecraft', { price: 280 }),
  themeItem('cat', { price: 240 }),
  themeItem('alitomacho', { price: 260 }),
  // Seasonal Holiday Event themes (earned in their annual seasonal challenge)
  themeItem('christmas', { event: 'christmas', eventStage: 5 }),
  themeItem('halloween', { event: 'halloween', eventStage: 5 }),
  themeItem('summer', { event: 'summer', eventStage: 5 }),
  themeItem('pascha', { event: 'pascha', eventStage: 5 }),
  themeItem('apokries', { event: 'apokries', eventStage: 5 }),
  themeItem('muertos', { event: 'muertos', eventStage: 5 }),
  themeItem('vivamexico', { event: 'vivamexico', eventStage: 5 }),
  themeItem('americana', { event: 'americana', eventStage: 5 }),
  themeItem('newyear', { event: 'newyear', eventStage: 5 }),
  themeItem('valentine', { event: 'valentine', eventStage: 5 }),
  themeItem('lunar', { event: 'lunar', eventStage: 5 }),
  themeItem('spring', { event: 'spring', eventStage: 5 }),
  themeItem('teamo', { secret: true }),
  themeItem('alitomago', { secret: true }),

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
  // Studied aesthetic frames
  item('frame', 'aero', 'Frutiger Aero', ['#0088E8', '#34C759'], { price: 160 }),
  item('frame', 'win98', 'Windows 98', ['#000080', '#008080'], { price: 160 }),
  item('frame', 'luna', 'Windows XP', ['#0055EA', '#34A832'], { price: 160 }),
  item('frame', 'vista', 'Windows Vista', ['#00B4D8', '#18C97E'], { price: 180 }),
  item('frame', 'win7', 'Windows 7', ['#146FD1', '#46D2E6'], { price: 180 }),
  item('frame', 'heian', 'Heian Court', ['#B83B64', '#D4A128'], { price: 220 }),
  item('frame', 'samurai', 'Edo Bushido', ['#B8291E', '#C89228'], { level: 15 }),
  item('frame', 'matrix', 'Phosphor Grid', ['#16C65B', '#7CFFB2'], { price: 200 }),
  item('frame', 'royal', 'Imperial Velvet', ['#6B2D8F', '#D4A017'], { elo: 1550 }),
  item('frame', 'neumorph', 'Soft Clay', ['#4B7BE5', '#94A3B8'], { price: 140 }),
  item('frame', 'vectordelia', 'Vectordelia', ['#E02478', '#00A3E0'], { price: 180 }),
  item('frame', 'morute', 'Morute Lace', ['#D6829B', '#6E1E2B'], { price: 180 }),
  item('frame', 'softclub', 'Soft Club 99', ['#4A7C9B', '#D98A2B'], { level: 10 }),
  item('frame', 'weirdcore', 'Liminal Static', ['#2248CC', '#9EDBC0'], { price: 200 }),
  item('frame', 'vaporwave', 'Mallsoft 94', ['#E056A8', '#14B8C4'], { price: 200 }),
  item('frame', 'cyberpunk', 'Kowloon 2099', ['#00D8F5', '#F2DC1E'], { price: 240 }),
  item('frame', 'nihon', 'Kyoto Ink', ['#254A7C', '#C83828'], { level: 7 }),
  item('frame', 'y2k', 'Y2K Chrome', ['#38BDF8', '#A855F7'], { price: 200 }),
  item('frame', 'bauhaus', 'Weimar 1919', ['#C92A22', '#1D49A8'], { level: 13 }),
  item('frame', 'solarpunk', 'Glasshouse', ['#19824D', '#D99B26'], { price: 180 }),
  item('frame', 'cassette', 'Braun 1978', ['#E05219', '#2A7A68'], { level: 22 }),
  item('frame', 'minecraft', 'Voxel Helmet', ['#4A9E2B', '#4CE0F5'], { price: 200 }),
  item('frame', 'cat', 'Cat Ears', ['#E58F54', '#FFA6C9'], { price: 180 }),
  item('frame', 'alitomacho', 'Cactus Blossom Wreath', ['#1E7D46', '#D9266B'], { price: 180 }),
  // Seasonal Holiday Event frames (hats, masks & festive crests)
  item('frame', 'christmas', 'Santa Hat & Holly', ['#C62828', '#146B3A'], { event: 'christmas', eventStage: 4 }),
  item('frame', 'halloween', 'Witch Hat & Bats', ['#E85D04', '#7209B7'], { event: 'halloween', eventStage: 4 }),
  item('frame', 'summer', 'Hibiscus & Shades', ['#0088C2', '#F26430'], { event: 'summer', eventStage: 4 }),
  item('frame', 'pascha', 'Lambada & Red Eggs', ['#0B5ED7', '#C82828'], { event: 'pascha', eventStage: 4 }),
  item('frame', 'apokries', 'Patras Carnival Mask', ['#7B2CBF', '#F59E0B'], { event: 'apokries', eventStage: 4 }),
  item('frame', 'muertos', 'Cempasúchil Crown', ['#E86A10', '#B5179E'], { event: 'muertos', eventStage: 4 }),
  item('frame', 'vivamexico', 'Fiesta Sombrero', ['#0C7540', '#CE2029'], { event: 'vivamexico', eventStage: 4 }),
  item('frame', 'americana', 'Uncle Sam Top Hat', ['#D4202C', '#1445A8'], { event: 'americana', eventStage: 4 }),
  item('frame', 'newyear', 'Midnight Party Hat', ['#D4A017', '#1B254B'], { event: 'newyear', eventStage: 4 }),
  item('frame', 'valentine', 'Cupid’s Doily', ['#D92662', '#F285A2'], { event: 'valentine', eventStage: 4 }),
  item('frame', 'lunar', 'Silk Palace Lanterns', ['#C8232C', '#D99B16'], { event: 'lunar', eventStage: 4 }),
  item('frame', 'spring', 'Sakura Garland', ['#D95B86', '#2D8A5E'], { event: 'spring', eventStage: 4 }),
  item('frame', 'hearts', 'Love Letter', ['#FF2E88', '#FFC21A'], { secret: true }),
  item('frame', 'alitomago', 'El Mago’s Cactus Crest', ['#14B88A', '#FF42B8'], { secret: true }),

  // Tile skins: the letter squares.
  item('tiles', 'classic', 'Riso', ['#12A065', '#FFC21A', '#1B2140']),
  item('tiles', 'letterpress', 'Letterpress', ['#1B2140', '#F2EFE6'], { level: 4 }),
  item('tiles', 'typewriter', 'Typewriter', ['#2B2B2B', '#EDE6D6'], { price: 180 }),
  item('tiles', 'stencil', 'Stencil', ['#EF4B2F', '#1B2140'], { level: 12 }),
  item('tiles', 'candy', 'Candy', ['#7BE0B5', '#FFD66B', '#C9C3E6'], { price: 220 }),
  item('tiles', 'minecraft', 'Grass, Dirt & Stone', ['#62A338', '#866043', '#7D7D7D'], { price: 200 }),
  item('tiles', 'cat', 'Kitty Tiles', ['#29A36A', '#E69B38', '#7D748A'], { price: 200 }),
  item('tiles', 'alitomacho', 'Nopal & Adobe Tiles', ['#1E7D46', '#E69B14', '#8C7A6B'], { price: 200 }),
  item('tiles', 'christmas', 'Holly Ornaments', ['#146B3A', '#E6A817', '#6E7D74'], { event: 'christmas', eventStage: 2 }),
  item('tiles', 'halloween', 'Potion, Pumpkin & Grave', ['#22C55E', '#E85D04', '#58516A'], { event: 'halloween', eventStage: 2 }),
  item('tiles', 'summer', 'Pool & Sun Tiles', ['#14A89E', '#F5B436', '#5C7B8E'], { event: 'summer', eventStage: 2 }),
  item('tiles', 'pascha', 'Cycladic Arch Tiles', ['#1463D4', '#E8AE20', '#64768E'], { event: 'pascha', eventStage: 2 }),
  item('tiles', 'apokries', 'Carnival Harlequin', ['#189464', '#F5B014', '#6E5682'], { event: 'apokries', eventStage: 2 }),
  item('tiles', 'muertos', 'Marigold Ofrenda Tiles', ['#14A8B8', '#F28518', '#523C6E'], { event: 'muertos', eventStage: 2 }),
  item('tiles', 'vivamexico', 'Talavera Glaze Tiles', ['#0F7F46', '#EBAA1C', '#827366'], { event: 'vivamexico', eventStage: 2 }),
  item('tiles', 'americana', 'Jukebox Chrome Tiles', ['#18945E', '#F5C418', '#30487D'], { event: 'americana', eventStage: 2 }),
  item('tiles', 'newyear', 'Art Deco Champagne', ['#1B9162', '#E8B828', '#303654'], { event: 'newyear', eventStage: 2 }),
  item('tiles', 'valentine', 'Sweetheart Candy Tiles', ['#2EAB78', '#EB4278', '#9C6C80'], { event: 'valentine', eventStage: 2 }),
  item('tiles', 'lunar', 'Jade & Lacquer Seals', ['#188A52', '#EBA818', '#6B3836'], { event: 'lunar', eventStage: 2 }),
  item('tiles', 'spring', 'Sakura Petal Tiles', ['#2A9666', '#F2BA2E', '#748C7E'], { event: 'spring', eventStage: 2 }),
  item('tiles', 'teamo', 'Te amo', ['#FF2E88', '#FFB3D1'], { secret: true }),
  item('tiles', 'alitomago', 'Mirage Cactus Tiles', ['#14B88A', '#FFD036', '#3A2A57'], { secret: true }),

  // Keyboard skins.
  item('keys', 'classic', 'Riso', ['#FBF9F3', '#1B2140']),
  item('keys', 'typewriter', 'Typewriter', ['#1E1E1E', '#EDE6D6'], { level: 5 }),
  item('keys', 'linotype', 'Linotype', ['#C9971A', '#2B2410'], { price: 180 }),
  item('keys', 'neon', 'Neon', ['#16131F', '#B7FF3E'], { level: 15 }),
  // Studied aesthetic keyboards
  item('keys', 'aero', 'Frutiger Aero', ['#D9F0FF', '#0078D4'], { price: 160 }),
  item('keys', 'win98', 'Windows 98', ['#D4D0C8', '#000080'], { price: 160 }),
  item('keys', 'luna', 'Windows XP', ['#ECE9D8', '#0055EA'], { price: 160 }),
  item('keys', 'vista', 'Windows Vista', ['#0E1B26', '#36D1E8'], { price: 180 }),
  item('keys', 'win7', 'Windows 7', ['#E6F2FA', '#146FD1'], { price: 180 }),
  item('keys', 'heian', 'Heian Court', ['#FBF4F4', '#B83B64'], { price: 200 }),
  item('keys', 'samurai', 'Edo Bushido', ['#1A1413', '#B8291E'], { level: 11 }),
  item('keys', 'matrix', 'Phosphor Grid', ['#07120B', '#4BFF8E'], { price: 200 }),
  item('keys', 'royal', 'Imperial Velvet', ['#34154C', '#D4A017'], { elo: 1450 }),
  item('keys', 'neumorph', 'Soft Clay', ['#E8ECF2', '#4B7BE5'], { price: 140 }),
  item('keys', 'vectordelia', 'Vectordelia', ['#FAF8F2', '#E02478'], { price: 180 }),
  item('keys', 'morute', 'Morute Lace', ['#FAF0F2', '#8E2C45'], { price: 180 }),
  item('keys', 'softclub', 'Soft Club 99', ['#E5ECEF', '#4A7C9B'], { level: 6 }),
  item('keys', 'weirdcore', 'Liminal Static', ['#EAF4ED', '#2248CC'], { price: 180 }),
  item('keys', 'vaporwave', 'Mallsoft 94', ['#FCE7F5', '#14B8C4'], { price: 200 }),
  item('keys', 'cyberpunk', 'Kowloon 2099', ['#101422', '#00D8F5'], { price: 240 }),
  item('keys', 'nihon', 'Kyoto Ink', ['#F6F1E7', '#254A7C'], { level: 4 }),
  item('keys', 'y2k', 'Y2K Chrome', ['#E2E8F0', '#2563EB'], { price: 200 }),
  item('keys', 'bauhaus', 'Weimar 1919', ['#F5F1E6', '#C92A22'], { level: 18 }),
  item('keys', 'solarpunk', 'Glasshouse', ['#F4F7ED', '#19824D'], { price: 160 }),
  item('keys', 'cassette', 'Braun 1978', ['#ECE6D8', '#E05219'], { level: 23 }),
  item('keys', 'minecraft', 'Voxel Stone', ['#8B8B8B', '#4A9E2B'], { price: 200 }),
  item('keys', 'cat', 'Cat Café Keys', ['#FFF9F3', '#C95A82'], { price: 160 }),
  item('keys', 'alitomacho', 'Adobe & Blossom Keys', ['#FFFBF0', '#BF225B'], { price: 160 }),
  // Seasonal Holiday Event keyboards
  item('keys', 'christmas', 'Candy Cane Keys', ['#FFFDF8', '#B81D24'], { event: 'christmas', eventStage: 2 }),
  item('keys', 'halloween', 'Haunted Slab Keys', ['#26173B', '#E85D04'], { event: 'halloween', eventStage: 2 }),
  item('keys', 'summer', 'Surfboard Keys', ['#DCF4FF', '#0088C2'], { event: 'summer', eventStage: 2 }),
  item('keys', 'pascha', 'Cycladic Marble', ['#FFFFFF', '#0B5ED7'], { event: 'pascha', eventStage: 2 }),
  item('keys', 'apokries', 'Carnival Keys', ['#F4E8FF', '#7B2CBF'], { event: 'apokries', eventStage: 2 }),
  item('keys', 'muertos', 'Ofrenda Keys', ['#26143D', '#FF9E2C'], { event: 'muertos', eventStage: 2 }),
  item('keys', 'vivamexico', 'Talavera Fiesta', ['#FFFDF8', '#0C7540'], { event: 'vivamexico', eventStage: 2 }),
  item('keys', 'americana', 'Jukebox Chrome', ['#EBF2FF', '#1242A8'], { event: 'americana', eventStage: 2 }),
  item('keys', 'newyear', 'Tuxedo Gold', ['#191E36', '#D4A017'], { event: 'newyear', eventStage: 2 }),
  item('keys', 'valentine', 'Candy Hearts', ['#FCE1EC', '#D92662'], { event: 'valentine', eventStage: 2 }),
  item('keys', 'lunar', 'Red Lacquer', ['#B81C22', '#E5A214'], { event: 'lunar', eventStage: 2 }),
  item('keys', 'spring', 'Sakura Porcelain', ['#FCE8F0', '#D95B86'], { event: 'spring', eventStage: 2 }),
  item('keys', 'teamo', 'Te amo', ['#FFE3EE', '#FF2E88'], { secret: true }),
  item('keys', 'alitomago', 'Mirage Prism Keys', ['#2A124D', '#FF42B8'], { secret: true }),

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
  // Studied aesthetic boards
  item('paper', 'aero', 'Frutiger Aero', [], { price: 140 }),
  item('paper', 'win98', 'Windows 98', [], { price: 140 }),
  item('paper', 'luna', 'Windows XP', [], { price: 140 }),
  item('paper', 'vista', 'Windows Vista', [], { price: 160 }),
  item('paper', 'win7', 'Windows 7', [], { price: 160 }),
  item('paper', 'heian', 'Heian Court', [], { price: 180 }),
  item('paper', 'samurai', 'Edo Bushido', [], { level: 12 }),
  item('paper', 'matrix', 'Phosphor Grid', [], { price: 180 }),
  item('paper', 'royal', 'Imperial Velvet', [], { elo: 1400 }),
  item('paper', 'neumorph', 'Soft Clay', [], { price: 120 }),
  item('paper', 'vectordelia', 'Vectordelia', [], { price: 160 }),
  item('paper', 'morute', 'Morute Lace', [], { price: 160 }),
  item('paper', 'softclub', 'Soft Club 99', [], { level: 5 }),
  item('paper', 'weirdcore', 'Liminal Static', [], { price: 160 }),
  item('paper', 'vaporwave', 'Mallsoft 94', [], { price: 180 }),
  item('paper', 'cyberpunk', 'Kowloon 2099', [], { price: 220 }),
  item('paper', 'nihon', 'Kyoto Ink', [], { level: 3 }),
  item('paper', 'y2k', 'Y2K Chrome', [], { price: 180 }),
  item('paper', 'bauhaus', 'Weimar 1919', [], { level: 16 }),
  item('paper', 'solarpunk', 'Glasshouse', [], { price: 160 }),
  item('paper', 'cassette', 'Braun 1978', [], { level: 20 }),
  item('paper', 'minecraft', 'Voxel Crafting Grid', [], { price: 180 }),
  item('paper', 'cat', 'Paw Prints & Yarn', [], { price: 160 }),
  item('paper', 'alitomacho', 'Sonoran Desert', [], { price: 160 }),
  // Seasonal Holiday Event boards
  item('paper', 'christmas', 'Snowfall Tartan', [], { event: 'christmas', eventStage: 1 }),
  item('paper', 'halloween', 'Haunted Cobwebs', [], { event: 'halloween', eventStage: 1 }),
  item('paper', 'summer', 'Pool Caustics', [], { event: 'summer', eventStage: 1 }),
  item('paper', 'pascha', 'Aegean Tile', [], { event: 'pascha', eventStage: 1 }),
  item('paper', 'apokries', 'Carnival Diamonds', [], { event: 'apokries', eventStage: 1 }),
  item('paper', 'muertos', 'Marigold Ofrenda', [], { event: 'muertos', eventStage: 1 }),
  item('paper', 'vivamexico', 'Puebla Talavera', [], { event: 'vivamexico', eventStage: 1 }),
  item('paper', 'americana', 'Diner Checkerboard', [], { event: 'americana', eventStage: 1 }),
  item('paper', 'newyear', 'Champagne Sunburst', [], { event: 'newyear', eventStage: 1 }),
  item('paper', 'valentine', 'Love-Note Lace', [], { event: 'valentine', eventStage: 1 }),
  item('paper', 'lunar', 'Lattice Brocade', [], { event: 'lunar', eventStage: 1 }),
  item('paper', 'spring', 'Sakura Herbarium', [], { event: 'spring', eventStage: 1 }),
  item('paper', 'alitomago', 'Alebrije Mirage', [], { secret: true }),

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
  // Studied aesthetic banners
  item('banner', 'aero', 'Frutiger Aero', ['#0088E8', '#39C66B'], { price: 160 }),
  item('banner', 'win98', 'Windows 98', ['#000080', '#008080'], { price: 160 }),
  item('banner', 'luna', 'Windows XP', ['#0055EA', '#34A832'], { price: 160 }),
  item('banner', 'vista', 'Windows Vista', ['#00B4D8', '#18C97E'], { price: 180 }),
  item('banner', 'win7', 'Windows 7', ['#146FD1', '#46D2E6'], { price: 180 }),
  item('banner', 'heian', 'Heian Court', ['#B83B64', '#D4A128'], { price: 220 }),
  item('banner', 'samurai', 'Edo Bushido', ['#B8291E', '#C89228'], { level: 14 }),
  item('banner', 'matrix', 'Phosphor Grid', ['#14B852', '#7CFFB2'], { price: 200 }),
  item('banner', 'royal', 'Imperial Velvet', ['#4A1D6B', '#D4A017'], { elo: 1500 }),
  item('banner', 'neumorph', 'Soft Clay', ['#4B7BE5', '#C8D3E4'], { price: 140 }),
  item('banner', 'vectordelia', 'Vectordelia', ['#E02478', '#00A3E0'], { price: 180 }),
  item('banner', 'morute', 'Morute Lace', ['#E8B4C4', '#6E1E2B'], { price: 180 }),
  item('banner', 'softclub', 'Soft Club 99', ['#4A7C9B', '#D98A2B'], { level: 9 }),
  item('banner', 'weirdcore', 'Liminal Static', ['#9EDBC0', '#2248CC'], { price: 200 }),
  item('banner', 'vaporwave', 'Mallsoft 94', ['#E056A8', '#14B8C4'], { price: 200 }),
  item('banner', 'cyberpunk', 'Kowloon 2099', ['#00D8F5', '#F2DC1E'], { price: 240 }),
  item('banner', 'nihon', 'Kyoto Ink', ['#254A7C', '#C83828'], { level: 6 }),
  item('banner', 'y2k', 'Y2K Chrome', ['#38BDF8', '#C084FC'], { price: 200 }),
  item('banner', 'bauhaus', 'Weimar 1919', ['#C92A22', '#1D49A8'], { level: 17 }),
  item('banner', 'solarpunk', 'Glasshouse', ['#19824D', '#E0A426'], { price: 180 }),
  item('banner', 'cassette', 'Braun 1978', ['#E05219', '#2A7A68'], { level: 24 }),
  item('banner', 'minecraft', 'Overworld Hills', ['#4A9E2B', '#4CE0F5'], { price: 200 }),
  item('banner', 'cat', 'Cute Kittens', ['#E58F54', '#1E1B24'], { price: 180 }),
  item('banner', 'alitomacho', 'Sierra Cactus Vista', ['#1E7D46', '#D9266B'], { price: 180 }),
  // Seasonal Holiday Event banners
  item('banner', 'christmas', 'North Pole Lights', ['#C62828', '#146B3A'], { event: 'christmas', eventStage: 3 }),
  item('banner', 'halloween', 'Harvest Moon Haunt', ['#E85D04', '#7209B7'], { event: 'halloween', eventStage: 3 }),
  item('banner', 'summer', 'Beach Cabana', ['#0088C2', '#F26430'], { event: 'summer', eventStage: 3 }),
  item('banner', 'pascha', 'Santorini Anastasi', ['#0B5ED7', '#C82828'], { event: 'pascha', eventStage: 3 }),
  item('banner', 'apokries', 'Clean Monday Kites', ['#7B2CBF', '#F59E0B'], { event: 'apokries', eventStage: 3 }),
  item('banner', 'muertos', 'Papel Picado', ['#E86A10', '#B5179E'], { event: 'muertos', eventStage: 3 }),
  item('banner', 'vivamexico', 'Zócalo Fiesta', ['#0C7540', '#CE2029'], { event: 'vivamexico', eventStage: 3 }),
  item('banner', 'americana', 'Route 66 Fireworks', ['#D4202C', '#1445A8'], { event: 'americana', eventStage: 3 }),
  item('banner', 'newyear', 'Times Square Drop', ['#D4A017', '#1B254B'], { event: 'newyear', eventStage: 3 }),
  item('banner', 'valentine', 'Love-Letter Stamps', ['#D92662', '#F285A2'], { event: 'valentine', eventStage: 3 }),
  item('banner', 'lunar', 'Palace Lanterns', ['#C8232C', '#D99B16'], { event: 'lunar', eventStage: 3 }),
  item('banner', 'spring', 'Sakura Branch', ['#D95B86', '#2D8A5E'], { event: 'spring', eventStage: 3 }),
  item('banner', 'hearts', 'Love Notes', ['#FF3E8A', '#EF4B2F'], { secret: true }),
  item('banner', 'alitomago', 'Mirage Cactus Vista', ['#14B88A', '#FF42B8'], { secret: true }),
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

export const FREE_ITEMS = CATALOG.filter((i) => !i.level && !i.price && !i.elo && !i.achievement && !i.secret && !i.event).map((i) => i.id);
const FREE_SET = new Set(FREE_ITEMS);

/** Owned item keys for a client-only slot (free defaults + anything in `owned`). */
export function ownedKeysForSlot(slot: LocalSlot, owned?: readonly string[] | null): string[] {
  const ownedSet = owned ? new Set(owned) : FREE_SET;
  return CATALOG.filter((i) => i.slot === slot && (FREE_SET.has(i.id) || ownedSet.has(i.id))).map((i) => i.key);
}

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
  /** Per-season progress for annual holiday events, keyed by `${eventId}:${seasonYear}`. */
  eventProgress?: Record<string, EventCounts>;
  /** True for developer accounts with every catalog style unlocked automatically. */
  isDev?: boolean;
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
