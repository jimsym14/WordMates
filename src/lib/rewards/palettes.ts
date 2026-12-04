/**
 * Custom ink colour system for banners and profile frames.
 * Every banner and frame is owned for its pattern; players can paint any owned
 * pattern in any two-ink combination, saved to their account and shown to all users.
 */

export interface PatternColors {
  primary: string;
  secondary: string;
}

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHex(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return null;
  return trimmed.toUpperCase();
}

export function normalizePatternColors(raw: unknown): PatternColors | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const primary = normalizeHex(obj.primary);
  const secondary = normalizeHex(obj.secondary);
  if (!primary || !secondary) return null;
  return { primary, secondary };
}

export function normalizeCustomColorsMap(raw: unknown): Record<string, PatternColors> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, PatternColors> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^(banner|frame):[a-z0-9-]+$/.test(key)) continue;
    const norm = normalizePatternColors(value);
    if (norm) out[key] = norm;
  }
  return out;
}

export function isCustomizableItem(slot: string, key: string): boolean {
  if (slot === 'banner') return true;
  if (slot === 'frame') return key !== 'none';
  return false;
}

export interface InkSwatch {
  name: string;
  hex: string;
}

/** Curated WordMates Risograph & editorial print ink palette. */
export const INK_SWATCHES: InkSwatch[] = [
  { name: 'Fluoro pink', hex: '#FF3E8A' },
  { name: 'Cobalt', hex: '#2F5BFF' },
  { name: 'Sun yellow', hex: '#FFC21A' },
  { name: 'Kelly green', hex: '#12A065' },
  { name: 'Vermilion', hex: '#EF4B2F' },
  { name: 'Federal navy', hex: '#1B2140' },
  { name: 'Newsprint', hex: '#FBF9F3' },
  { name: 'Tangerine', hex: '#FF7A1A' },
  { name: 'Crimson', hex: '#D91E41' },
  { name: 'Rose', hex: '#FB7185' },
  { name: 'Berry', hex: '#C026D3' },
  { name: 'Lavender', hex: '#8B5CF6' },
  { name: 'Indigo', hex: '#4338CA' },
  { name: 'Sky', hex: '#0EA5E9' },
  { name: 'Mint', hex: '#14B8A6' },
  { name: 'Forest', hex: '#157A54' },
  { name: 'Chartreuse', hex: '#84CC16' },
  { name: 'Gilt', hex: '#C9971A' },
  { name: 'Espresso', hex: '#5C3A21' },
  { name: 'Slate', hex: '#475569' },
];

export interface InkPreset {
  id: string;
  name: string;
  primary: string;
  secondary: string;
}

/** One-tap two-ink riso pairings. */
export const INK_PRESETS: InkPreset[] = [
  { id: 'riso', name: 'Riso Pop', primary: '#FF3E8A', secondary: '#FFC21A' },
  { id: 'press', name: 'Press Ink', primary: '#2F5BFF', secondary: '#FFC21A' },
  { id: 'gilt', name: 'Gilt Press', primary: '#C9971A', secondary: '#1B2140' },
  { id: 'matcha', name: 'Matcha Fizz', primary: '#12A065', secondary: '#FF3E8A' },
  { id: 'headline', name: 'Front Page', primary: '#EF4B2F', secondary: '#FBF9F3' },
  { id: 'zine', name: 'Zine Mint', primary: '#8B5CF6', secondary: '#14B8A6' },
  { id: 'airmail', name: 'Late Mail', primary: '#D91E41', secondary: '#2F5BFF' },
  { id: 'cyan', name: 'Cyanotype', primary: '#0EA5E9', secondary: '#1B2140' },
  { id: 'night', name: 'Night Press', primary: '#84CC16', secondary: '#4338CA' },
  { id: 'mono', name: 'Broadsheet', primary: '#1B2140', secondary: '#FBF9F3' },
];

/** Default theme-token pairs for every frame pattern when no custom hex is saved. */
export const DEFAULT_FRAME_COLORS: Record<string, [string, string]> = {
  postmark: ['hsl(var(--cobalt))', 'hsl(var(--tomato))'],
  halftone: ['hsl(var(--pink))', 'hsl(var(--sun))'],
  laurel: ['hsl(var(--kelly))', 'hsl(var(--sun))'],
  sunburst: ['hsl(var(--sun))', 'hsl(var(--tomato))'],
  champion: ['#D4A017', 'hsl(var(--pink))'],
  hearts: ['hsl(var(--pink))', 'hsl(var(--sun))'],
  stamp: ['hsl(var(--cobalt))', 'hsl(var(--pink))'],
  'wax-seal': ['hsl(var(--tomato))', 'hsl(var(--sun))'],
  typewriter: ['hsl(var(--ink))', 'hsl(var(--sun))'],
  'tile-rack': ['hsl(var(--kelly))', 'hsl(var(--sun))'],
  origami: ['hsl(var(--pink))', 'hsl(var(--cobalt))'],
  'comic-pow': ['hsl(var(--sun))', 'hsl(var(--pink))'],
  celestial: ['hsl(var(--cobalt))', 'hsl(var(--sun))'],
  vinyl: ['hsl(var(--ink))', 'hsl(var(--pink))'],
  ticket: ['hsl(var(--tomato))', 'hsl(var(--sun))'],
  botanical: ['hsl(var(--pink))', 'hsl(var(--kelly))'],
  arcade: ['hsl(var(--cobalt))', 'hsl(var(--kelly))'],
  'ribbon-award': ['hsl(var(--cobalt))', 'hsl(var(--sun))'],
  collage: ['hsl(var(--pink))', 'hsl(var(--sun))'],
};

/** Default theme-token pairs for every banner pattern when no custom hex is saved. */
export const DEFAULT_BANNER_COLORS: Record<string, [string, string]> = {
  none: ['hsl(var(--sun))', 'hsl(var(--ink))'],
  plain: ['hsl(var(--sun))', 'hsl(var(--ink))'],
  halftone: ['hsl(var(--pink))', 'hsl(var(--sun))'],
  awning: ['hsl(var(--pink))', 'hsl(var(--paper-raised))'],
  rules: ['hsl(var(--paper-sunk))', 'hsl(var(--cobalt))'],
  confetti: ['hsl(var(--pink))', 'hsl(var(--cobalt))'],
  sunrise: ['hsl(var(--sun))', 'hsl(var(--pink))'],
  hearts: ['hsl(var(--pink))', 'hsl(var(--tomato))'],
  checker: ['hsl(var(--cobalt))', 'hsl(var(--paper-raised))'],
  crossword: ['hsl(var(--paper-raised))', 'hsl(var(--sun))'],
  waves: ['hsl(var(--cobalt))', 'hsl(var(--sun))'],
  marquee: ['hsl(var(--tomato))', 'hsl(var(--sun))'],
  stamps: ['hsl(var(--tomato))', 'hsl(var(--cobalt))'],
  tiles: ['hsl(var(--kelly))', 'hsl(var(--sun))'],
  zigzag: ['hsl(var(--pink))', 'hsl(var(--cobalt))'],
  terrazzo: ['hsl(var(--tomato))', 'hsl(var(--kelly))'],
  starfield: ['hsl(var(--ink))', 'hsl(var(--sun))'],
  argyle: ['hsl(var(--kelly))', 'hsl(var(--pink))'],
  topography: ['hsl(var(--cobalt))', 'hsl(var(--kelly))'],
  arcade: ['hsl(var(--pink))', 'hsl(var(--cobalt))'],
  botanical: ['hsl(var(--kelly))', 'hsl(var(--sun))'],
  prism: ['hsl(var(--sun))', 'hsl(var(--cobalt))'],
};

/** Resolve active CSS colours for a banner or frame, falling back to theme-aware defaults. */
export function resolvePatternColors(
  slot: 'frame' | 'banner',
  key: string | null | undefined,
  custom?: PatternColors | null
): { c1: string; c2: string } {
  const norm = normalizePatternColors(custom);
  if (norm) return { c1: norm.primary, c2: norm.secondary };
  const map = slot === 'frame' ? DEFAULT_FRAME_COLORS : DEFAULT_BANNER_COLORS;
  const k = key && key in map ? key : slot === 'frame' ? 'postmark' : 'plain';
  const [c1, c2] = map[k] ?? ['hsl(var(--pink))', 'hsl(var(--sun))'];
  return { c1, c2 };
}
