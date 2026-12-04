/**
 * Custom ink colour system for banners and profile frames.
 * Every banner and frame is owned for its pattern; players can paint any owned
 * pattern in any two-ink combination, saved to their account and shown to all users.
 */

export interface PatternColors {
  primary: string;
  secondary: string;
  /** Optional extra ink channels for multi-character patterns (e.g. 3 colours per cat on `banner:cat`). */
  tertiary?: string;
  quaternary?: string;
  quinary?: string;
  senary?: string;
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
  const tertiary = normalizeHex(obj.tertiary);
  const quaternary = normalizeHex(obj.quaternary);
  const quinary = normalizeHex(obj.quinary);
  const senary = normalizeHex(obj.senary);
  return {
    primary,
    secondary,
    ...(tertiary ? { tertiary } : {}),
    ...(quaternary ? { quaternary } : {}),
    ...(quinary ? { quinary } : {}),
    ...(senary ? { senary } : {}),
  };
}

export function normalizeCustomColorsMap(raw: unknown): Record<string, PatternColors> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, PatternColors> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^(banner|frame|keys):[a-z0-9-]+$/.test(key)) continue;
    const norm = normalizePatternColors(value);
    if (norm) out[key] = norm;
  }
  return out;
}

export function isCustomizableItem(slot: string, key: string): boolean {
  if (slot === 'banner') return true;
  if (slot === 'keys') return true;
  if (slot === 'frame') return key !== 'none';
  return false;
}

/** Patterns that expose 6 independent ink channels in Ink Studio (3 colours per cat on `banner:cat`). */
export function isSixColorItem(slot: string, key: string): boolean {
  return slot === 'banner' && key === 'cat';
}

/** Pick crisp light or dark ink for any 6-digit hex surface (used for custom keyboard legends). */
export function contrastInkForHex(hex: string): '#FFFFFF' | '#181C2B' {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#181C2B';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const ch = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  return lum > 0.34 ? '#181C2B' : '#FFFFFF';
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
  { name: 'Ink black', hex: '#1E1B24' },
  { name: 'Snow white', hex: '#FFFDF9' },
  { name: 'Newsprint', hex: '#FBF9F3' },
  { name: 'Warm cream', hex: '#F5DFC4' },
  { name: 'Ginger', hex: '#E58F54' },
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
  { id: 'aero', name: 'Aero Glass', primary: '#0088E8', secondary: '#34C759' },
  { id: 'win98', name: 'Classic 98', primary: '#000080', secondary: '#008080' },
  { id: 'vista', name: 'Aurora Glass', primary: '#00B4D8', secondary: '#18C97E' },
  { id: 'win7', name: 'Sky Glass', primary: '#146FD1', secondary: '#46D2E6' },
  { id: 'heian', name: 'Kasane Silk', primary: '#C44569', secondary: '#D4A128' },
  { id: 'cyber', name: 'Kowloon', primary: '#00D8F5', secondary: '#FF2A6D' },
  { id: 'vapor', name: 'Mallsoft', primary: '#E056A8', secondary: '#14B8C4' },
  { id: 'braun', name: 'Braun 78', primary: '#E05219', secondary: '#3D403C' },
  { id: 'alitomacho', name: 'Sonoran Bloom', primary: '#1E7D46', secondary: '#D9266B' },
  { id: 'alitomago', name: 'Alebrije Mirage', primary: '#14B88A', secondary: '#FF42B8' },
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
  // Studied aesthetic frames
  aero: ['#0088E8', '#34C759'],
  win98: ['#000080', '#008080'],
  luna: ['#0055EA', '#34A832'],
  vista: ['#00B4D8', '#18C97E'],
  win7: ['#146FD1', '#46D2E6'],
  heian: ['#B83B64', '#D4A128'],
  samurai: ['#B8291E', '#C89228'],
  matrix: ['#16C65B', '#7CFFB2'],
  royal: ['#6B2D8F', '#D4A017'],
  neumorph: ['#4B7BE5', '#94A3B8'],
  vectordelia: ['#E02478', '#00A3E0'],
  morute: ['#D6829B', '#6E1E2B'],
  softclub: ['#4A7C9B', '#D98A2B'],
  weirdcore: ['#2248CC', '#9EDBC0'],
  vaporwave: ['#E056A8', '#14B8C4'],
  cyberpunk: ['#00D8F5', '#F2DC1E'],
  nihon: ['#254A7C', '#C83828'],
  y2k: ['#38BDF8', '#A855F7'],
  bauhaus: ['#C92A22', '#1D49A8'],
  solarpunk: ['#19824D', '#D99B26'],
  cassette: ['#E05219', '#2A7A68'],
  minecraft: ['#4A9E2B', '#4CE0F5'],
  cat: ['#E58F54', '#FFA6C9'],
  alitomacho: ['#1E7D46', '#D9266B'],
  alitomago: ['#14B88A', '#FF42B8'],
  // Seasonal holiday frames
  christmas: ['#C62828', '#146B3A'],
  halloween: ['#E85D04', '#7209B7'],
  summer: ['#0088C2', '#F26430'],
  pascha: ['#0B5ED7', '#C82828'],
  apokries: ['#7B2CBF', '#F59E0B'],
  muertos: ['#E86A10', '#B5179E'],
  vivamexico: ['#0C7540', '#CE2029'],
  americana: ['#D4202C', '#1445A8'],
  newyear: ['#D4A017', '#1B254B'],
  valentine: ['#D92662', '#F285A2'],
  lunar: ['#C8232C', '#D99B16'],
  spring: ['#D95B86', '#2D8A5E'],
};

/**
 * Fixed default two-ink pairs for every banner pattern when no custom hex is saved.
 * Banners are independent of page colour themes so switching themes never alters them.
 */
export const DEFAULT_BANNER_COLORS: Record<string, [string, string]> = {
  none: ['#FFC21A', '#1B2140'],
  plain: ['#FFC21A', '#1B2140'],
  halftone: ['#FF3E8A', '#FFC21A'],
  awning: ['#FF3E8A', '#FBF9F3'],
  rules: ['#E3DFD3', '#2F5BFF'],
  confetti: ['#FF3E8A', '#2F5BFF'],
  sunrise: ['#FFC21A', '#FF3E8A'],
  hearts: ['#FF2E88', '#EF4B2F'],
  checker: ['#2F5BFF', '#FBF9F3'],
  crossword: ['#FBF9F3', '#FFC21A'],
  waves: ['#2F5BFF', '#FFC21A'],
  marquee: ['#EF4B2F', '#FFC21A'],
  stamps: ['#EF4B2F', '#2F5BFF'],
  tiles: ['#12A065', '#FFC21A'],
  zigzag: ['#FF3E8A', '#2F5BFF'],
  terrazzo: ['#EF4B2F', '#12A065'],
  starfield: ['#1B2140', '#FFC21A'],
  argyle: ['#12A065', '#FF3E8A'],
  topography: ['#2F5BFF', '#12A065'],
  arcade: ['#FF3E8A', '#2F5BFF'],
  botanical: ['#12A065', '#FFC21A'],
  prism: ['#FFC21A', '#2F5BFF'],
  // Studied aesthetic banners (100% theme-independent defaults)
  aero: ['#0088E8', '#39C66B'],
  win98: ['#000080', '#008080'],
  luna: ['#0055EA', '#34A832'],
  vista: ['#00B4D8', '#18C97E'],
  win7: ['#146FD1', '#46D2E6'],
  heian: ['#B83B64', '#D4A128'],
  samurai: ['#B8291E', '#C89228'],
  matrix: ['#14B852', '#7CFFB2'],
  royal: ['#4A1D6B', '#D4A017'],
  neumorph: ['#4B7BE5', '#C8D3E4'],
  vectordelia: ['#E02478', '#00A3E0'],
  morute: ['#E8B4C4', '#6E1E2B'],
  softclub: ['#4A7C9B', '#D98A2B'],
  weirdcore: ['#9EDBC0', '#2248CC'],
  vaporwave: ['#E056A8', '#14B8C4'],
  cyberpunk: ['#00D8F5', '#F2DC1E'],
  nihon: ['#254A7C', '#C83828'],
  y2k: ['#38BDF8', '#C084FC'],
  bauhaus: ['#C92A22', '#1D49A8'],
  solarpunk: ['#19824D', '#E0A426'],
  cassette: ['#E05219', '#2A7A68'],
  minecraft: ['#4A9E2B', '#4CE0F5'],
  cat: ['#E58F54', '#1E1B24'],
  alitomacho: ['#1E7D46', '#D9266B'],
  alitomago: ['#14B88A', '#FF42B8'],
  // Seasonal holiday banners
  christmas: ['#C62828', '#146B3A'],
  halloween: ['#E85D04', '#7209B7'],
  summer: ['#0088C2', '#F26430'],
  pascha: ['#0B5ED7', '#C82828'],
  apokries: ['#7B2CBF', '#F59E0B'],
  muertos: ['#E86A10', '#B5179E'],
  vivamexico: ['#0C7540', '#CE2029'],
  americana: ['#D4202C', '#1445A8'],
  newyear: ['#D4A017', '#1B254B'],
  valentine: ['#D92662', '#F285A2'],
  lunar: ['#C8232C', '#D99B16'],
  spring: ['#D95B86', '#2D8A5E'],
};

/** Extra default colours for multi-channel banners: `[c3 (Cat 2 coat), c4 (Cat 2 spots 1), c5 (Cat 1 spots 2), c6 (Cat 2 spots 2)]`. */
export const DEFAULT_BANNER_EXTRA_COLORS: Record<string, [string, string, string, string]> = {
  cat: ['#4A4554', '#FFFDF9', '#FFFDF9', '#E58F54'],
};

/** Resolve active CSS colours for a banner, frame, or keyboard. Banners always stay theme-independent. */
export function resolvePatternColors(
  slot: 'frame' | 'banner' | 'keys',
  key: string | null | undefined,
  custom?: PatternColors | null
): { c1: string; c2: string; c3?: string; c4?: string; c5?: string; c6?: string } {
  const norm = normalizePatternColors(custom);
  const k = key ?? (slot === 'frame' ? 'postmark' : 'plain');
  const extraDefaults = slot === 'banner' ? DEFAULT_BANNER_EXTRA_COLORS[k] : undefined;
  if (norm) {
    return {
      c1: norm.primary,
      c2: norm.secondary,
      c3: norm.tertiary ?? extraDefaults?.[0],
      c4: norm.quaternary ?? extraDefaults?.[1],
      c5: norm.quinary ?? extraDefaults?.[2],
      c6: norm.senary ?? extraDefaults?.[3],
    };
  }
  if (slot === 'keys') {
    return { c1: '#FBF9F3', c2: '#1B2140' };
  }
  const map = slot === 'frame' ? DEFAULT_FRAME_COLORS : DEFAULT_BANNER_COLORS;
  const resolvedKey = key && key in map ? key : slot === 'frame' ? 'postmark' : 'plain';
  const [c1, c2] = map[resolvedKey] ?? (slot === 'banner' ? ['#FF3E8A', '#FFC21A'] : ['hsl(var(--pink))', 'hsl(var(--sun))']);
  return {
    c1,
    c2,
    ...(extraDefaults ? { c3: extraDefaults[0], c4: extraDefaults[1], c5: extraDefaults[2], c6: extraDefaults[3] } : {}),
  };
}
