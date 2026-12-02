/**
 * Every colour theme lives in this one table.
 *
 * A theme names a handful of inks per mode (paper, ink, two accents, the three
 * tile colours). Everything else is derived here: raised and sunk paper, the
 * soft ink, the readable text colour to put on each accent, and accent shades
 * dark (or light) enough to use as small text. `npm run themes:check` audits
 * every theme for contrast and tile distinction.
 *
 * Token roles:
 *   pink   – the main accent (primary buttons, highlights)
 *   cobalt – the second accent; must read as a different colour from pink
 *   sun    – highlighter / warning
 *   kelly  – success
 *   tomato – errors and losses
 *   correct / present / absent – the three tile marks
 */

export type Hex = `#${string}`;

export interface Inks {
  paper: Hex;
  ink: Hex;
  pink: Hex;
  cobalt: Hex;
  sun: Hex;
  kelly: Hex;
  tomato: Hex;
  correct: Hex;
  present: Hex;
  absent: Hex;
  /** Offset print shadow. Defaults to ink in light mode, near-black in dark. */
  shadow?: Hex;
  /** Optional fixed raised/sunk paper; derived from paper when omitted. */
  raised?: Hex;
  sunk?: Hex;
}

export interface ThemeDef {
  key: string;
  name: string;
  light: Inks;
  dark: Inks;
  /** Extra CSS appended after the generated tokens (e.g. patterned tiles). */
  css?: string;
  /**
   * Keep full-strength ink rules and borders in dark mode (the bright
   * newsprint look). Off by default: dark mode draws lines in a softer ink.
   */
  boldLines?: boolean;
}

const NEWSPRINT_LIGHT: Inks = {
  paper: '#F2EFE6',
  ink: '#1B2140',
  pink: '#F23D85',
  cobalt: '#2F5BFF',
  sun: '#FFC21A',
  kelly: '#12A065',
  tomato: '#E5482D',
  correct: '#12A065',
  present: '#FFC21A',
  absent: '#666A80',
};

const NEWSPRINT_DARK: Inks = {
  paper: '#101326',
  ink: '#EEEAE0',
  pink: '#FF5C9D',
  cobalt: '#6F8CFF',
  sun: '#FFC72E',
  kelly: '#22B57A',
  tomato: '#F2654D',
  correct: '#22B57A',
  present: '#FFC72E',
  absent: '#3F435A',
  shadow: '#05060C',
};

export const THEMES: ThemeDef[] = [
  { key: 'classic', name: 'Newsprint', light: NEWSPRINT_LIGHT, dark: NEWSPRINT_DARK },
  {
    key: 'cyanotype',
    name: 'Cyanotype',
    light: { ...NEWSPRINT_LIGHT, paper: '#E9EEF6', ink: '#0E2A5C', pink: '#2F5BFF', cobalt: '#B5532A', absent: '#64708C' },
    dark: { ...NEWSPRINT_DARK, paper: '#0B1630', ink: '#E2ECFA', pink: '#6F95FF', cobalt: '#E58A5C', absent: '#36425E', shadow: '#030812' },
  },
  {
    key: 'greenroom',
    name: 'Greenroom',
    light: { ...NEWSPRINT_LIGHT, paper: '#EAF1EA', ink: '#14321F', pink: '#147A4C', cobalt: '#3E63C8', correct: '#178A55', absent: '#8E9C92' },
    dark: { ...NEWSPRINT_DARK, paper: '#0C1A12', ink: '#E3F0E4', pink: '#3CC283', cobalt: '#7C9BEF', correct: '#2FAE73', absent: '#34463A', shadow: '#030805' },
  },
  {
    key: 'archive',
    name: 'Archive',
    light: { ...NEWSPRINT_LIGHT, paper: '#EFE4CF', ink: '#3A2717', pink: '#B5562B', cobalt: '#2F5D7A', sun: '#E8B23A', correct: '#4F8A4B', present: '#E8B23A', absent: '#9E9282' },
    dark: { ...NEWSPRINT_DARK, paper: '#1A130C', ink: '#F0E3CC', pink: '#E07A4A', cobalt: '#6F9DBA', sun: '#E8B23A', correct: '#5E9E59', present: '#E8B23A', absent: '#463D33', shadow: '#080503' },
  },
  {
    key: 'nightshift',
    name: 'Night shift',
    // A dark-only theme: both modes print on the same night stock.
    light: { ...NEWSPRINT_DARK, paper: '#16131F', ink: '#ECE8FF', pink: '#A8E05A', cobalt: '#B48CFF', correct: '#3FC08A', absent: '#3A3550', shadow: '#07060B' },
    dark: { ...NEWSPRINT_DARK, paper: '#16131F', ink: '#ECE8FF', pink: '#A8E05A', cobalt: '#B48CFF', correct: '#3FC08A', absent: '#3A3550', shadow: '#07060B' },
  },
  {
    key: 'gilt',
    name: 'Gilt',
    light: { ...NEWSPRINT_LIGHT, paper: '#FAF4E4', ink: '#2B2410', pink: '#B0841A', cobalt: '#24356B', shadow: '#2B2410', absent: '#A39A85' },
    dark: { ...NEWSPRINT_DARK, paper: '#15120A', ink: '#F4E9C8', pink: '#D9AE3E', cobalt: '#8FA3E0', absent: '#433C2A', shadow: '#060502' },
  },
  {
    key: 'mono',
    boldLines: true,
    name: 'Black & white',
    light: {
      paper: '#FFFFFF',
      ink: '#000000',
      pink: '#000000',
      cobalt: '#5C5C5C',
      sun: '#D6D6D6',
      kelly: '#000000',
      tomato: '#000000',
      correct: '#000000',
      present: '#8F8F8F',
      absent: '#E8E8E8',
      raised: '#FFFFFF',
      sunk: '#F0F0F0',
    },
    dark: {
      paper: '#000000',
      ink: '#FFFFFF',
      pink: '#FFFFFF',
      cobalt: '#A3A3A3',
      sun: '#3D3D3D',
      kelly: '#FFFFFF',
      tomato: '#FFFFFF',
      correct: '#FFFFFF',
      present: '#7A7A7A',
      absent: '#262626',
      raised: '#0D0D0D',
      sunk: '#1C1C1C',
      shadow: '#5C5C5C',
    },
    // Without hue, "present" also gets a diagonal hatch so it never reads as grey.
    css: `
html.theme-mono:not(.tiles-candy):not(.tiles-teamo) .tile[data-state='present'],
html.theme-mono:not(.tiles-candy):not(.tiles-teamo) .key[data-state='present'] {
  background-image: repeating-linear-gradient(-45deg, transparent 0 4px, hsl(var(--ink) / 0.28) 4px 6px);
}
html.theme-mono .masthead { text-shadow: 2px 2px 0 hsl(var(--ink) / 0.18); }
html.theme-mono ::selection { background: hsl(var(--ink)); color: hsl(var(--paper)); }`,
  },
  {
    key: 'harbor',
    name: 'Harbour',
    light: {
      paper: '#E8EDEF',
      ink: '#16262E',
      pink: '#0F7377',
      cobalt: '#A9502F',
      sun: '#E9B949',
      kelly: '#277C4D',
      tomato: '#C2412F',
      correct: '#277C4D',
      present: '#E9B949',
      absent: '#8E9BA1',
    },
    dark: {
      paper: '#0D171C',
      ink: '#E1EBEE',
      pink: '#3FBFB8',
      cobalt: '#E08A6C',
      sun: '#E9C05A',
      kelly: '#3FAE76',
      tomato: '#EE6B55',
      correct: '#3FAE76',
      present: '#E9C05A',
      absent: '#33434B',
      shadow: '#03080A',
    },
  },
  {
    key: 'matcha',
    name: 'Tea house',
    light: {
      paper: '#EEF0E4',
      ink: '#24301C',
      pink: '#7A3E6E',
      cobalt: '#3D6B8F',
      sun: '#D9B23C',
      kelly: '#467F34',
      tomato: '#C4482F',
      correct: '#4E8A3A',
      present: '#D9B23C',
      absent: '#868C7B',
    },
    dark: {
      paper: '#141A10',
      ink: '#E8EDDC',
      pink: '#C784B8',
      cobalt: '#82AFD3',
      sun: '#E2BF52',
      kelly: '#6FB25A',
      tomato: '#EB6E58',
      correct: '#62A04C',
      present: '#E2BF52',
      absent: '#3A4233',
      shadow: '#050703',
    },
  },
  {
    key: 'broadsheet',
    boldLines: true,
    name: 'Broadsheet',
    light: {
      paper: '#F7F3EA',
      ink: '#111A2E',
      pink: '#1F4E9C',
      cobalt: '#B3202E',
      sun: '#F2C14E',
      kelly: '#2C8C5A',
      tomato: '#D2541F',
      correct: '#2C8C5A',
      present: '#F2C14E',
      absent: '#9A9FA9',
    },
    dark: {
      paper: '#0E1320',
      ink: '#ECE7DC',
      pink: '#7FA6F2',
      cobalt: '#EF6A6A',
      sun: '#F2C65E',
      kelly: '#3FAE76',
      tomato: '#F08A4B',
      correct: '#3FAE76',
      present: '#F2C65E',
      absent: '#3A4050',
      shadow: '#04060B',
    },
  },
  {
    key: 'lilac',
    name: 'Lavender',
    light: {
      paper: '#F1EEF6',
      ink: '#2A2140',
      pink: '#6B4FB8',
      cobalt: '#B24A6E',
      sun: '#F0C04A',
      kelly: '#2F9568',
      tomato: '#C24232',
      correct: '#2F9568',
      present: '#F0C04A',
      absent: '#A7A1B8',
    },
    dark: {
      paper: '#15111F',
      ink: '#ECE6FA',
      pink: '#A894F0',
      cobalt: '#EE8FB0',
      sun: '#F2C75C',
      kelly: '#45B784',
      tomato: '#F06D5E',
      correct: '#3FAE7A',
      present: '#F2C75C',
      absent: '#3B3550',
      shadow: '#06040B',
    },
  },
  {
    key: 'teamo',
    name: 'Te amo',
    // Rose is the accent and the correct tile; errors are burnt orange and the
    // highlight is amber, so none of the three blur into the rose.
    light: {
      ...NEWSPRINT_LIGHT,
      paper: '#F6EDEF',
      ink: '#3B1A2E',
      pink: '#B03C68',
      cobalt: '#5E5A9C',
      sun: '#E9A23B',
      kelly: '#2F8A66',
      tomato: '#B3511A',
      correct: '#A53A62',
      present: '#E9A23B',
      absent: '#A08E98',
    },
    dark: {
      ...NEWSPRINT_DARK,
      paper: '#1C1118',
      ink: '#F5E6EC',
      pink: '#E07A9C',
      cobalt: '#9C98E0',
      sun: '#EEAD55',
      kelly: '#4FAE86',
      tomato: '#F08446',
      correct: '#C85A82',
      present: '#EEAD55',
      absent: '#4A3943',
      shadow: '#070306',
    },
  },
];

export const THEME_BY_KEY = new Map(THEMES.map((t) => [t.key, t]));

/* ── colour maths ──────────────────────────────────────────────────────── */

type RGB = [number, number, number];

const hexToRgb = (hex: string): RGB => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
};

const rgbToHex = ([r, g, b]: RGB): Hex =>
  `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}` as Hex;

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

export const mix = (a: string, b: string, t: number): Hex => {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t) as RGB);
};

/** "h s% l%" triplet for `hsl(var(--x) / a)`. */
export const toHslTriplet = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
};

/** The more readable of two candidate text colours on `bg`. */
const readableOn = (bg: string, a: string, b: string) => {
  // Prefer the theme's own pale/deep ink; fall back to a deeper version only when needed.
  const best = contrast(bg, a) >= contrast(bg, b) ? a : b;
  if (contrast(bg, best) >= 4.5) return best;
  const deeper = best === a ? mix(a, luminance(a) > 0.5 ? '#FFFFFF' : '#000000', 0.6) : mix(b, luminance(b) > 0.5 ? '#FFFFFF' : '#000000', 0.6);
  const alt = mix(best === a ? b : a, luminance(best === a ? b : a) > 0.5 ? '#FFFFFF' : '#000000', 0.6);
  return [best, deeper, alt].sort((x, y) => contrast(bg, y) - contrast(bg, x))[0];
};

/** Nudge `color` toward `toward` until it reaches `target` contrast against `bg`. */
const ensureContrast = (color: string, bg: string, toward: string, target: number): Hex => {
  let c = color as Hex;
  for (let t = 0.05; contrast(c, bg) < target && t <= 1; t += 0.05) c = mix(color, toward, t);
  return c;
};

/* ── derivation ───────────────────────────────────────────────────────── */

export interface Derived {
  isDark: boolean;
  tokens: Record<string, string>; // hex values keyed by CSS var name (without --)
}

export function derive(inks: Inks, boldLines = false): Derived {
  const isDark = luminance(inks.paper) < luminance(inks.ink);
  const white = isDark ? '#FFFFFF' : '#FFFFFF';
  const raised = inks.raised ?? (isDark ? mix(inks.paper, inks.ink, 0.05) : mix(inks.paper, white, 0.55));
  const sunk = inks.sunk ?? (isDark ? mix(inks.paper, inks.ink, 0.1) : mix(inks.paper, inks.ink, 0.07));
  const inkSoft = ensureContrast(mix(inks.ink, inks.paper, 0.4), sunk, inks.ink, 4.6);
  const light = isDark ? inks.ink : raised; // the pale ink of this pair
  const dark = isDark ? inks.paper : inks.ink; // the deep ink of this pair
  const on = (bg: string) => readableOn(bg, light, dark);
  // Tile letters are large and bold, so 3:1 is enough; keep the pale letter when it clears that.
  const onTile = (bg: string) => (contrast(bg, light) >= 3.2 ? light : on(bg));
  const asText = (c: string) => ensureContrast(c, inks.paper, inks.ink, 4.5);

  const tokens: Record<string, string> = {
    paper: inks.paper,
    'paper-raised': raised,
    'paper-sunk': sunk,
    ink: inks.ink,
    'ink-soft': inkSoft,
    // Borders and rules. Light mode keeps the ink; dark mode softens it so
    // cream keylines don't glare, unless the theme asks for bold lines.
    line: isDark && !boldLines ? mix(inks.ink, inks.paper, 0.58) : inks.ink,
    pink: inks.pink,
    cobalt: inks.cobalt,
    sun: inks.sun,
    kelly: inks.kelly,
    tomato: inks.tomato,
    'on-pink': on(inks.pink),
    'on-cobalt': on(inks.cobalt),
    'on-sun': on(inks.sun),
    'on-kelly': on(inks.kelly),
    'on-tomato': on(inks.tomato),
    'on-ink': isDark ? inks.paper : raised,
    'pink-text': asText(inks.pink),
    'cobalt-text': asText(inks.cobalt),
    'kelly-text': asText(inks.kelly),
    'tomato-text': asText(inks.tomato),
    'sun-text': asText(inks.sun),
    'tile-correct': inks.correct,
    'tile-present': inks.present,
    'tile-absent': inks.absent,
    'tile-correct-ink': onTile(inks.correct),
    'tile-present-ink': onTile(inks.present),
    'tile-absent-ink': ensureContrast(on(inks.absent), inks.absent, on(inks.absent), 3),
    'tile-blank': raised,
    'primary-foreground': on(inks.pink),
    'accent-foreground': on(inks.cobalt),
    'destructive-foreground': on(inks.tomato),
  };
  return { isDark, tokens };
}

const TILE_KEYS = new Set(['tile-correct', 'tile-present', 'tile-absent', 'tile-correct-ink', 'tile-present-ink', 'tile-absent-ink']); // emitted last

function block(selector: string, inks: Inks, fallbackShadowDark: boolean, boldLines = false) {
  const { tokens, isDark } = derive(inks, boldLines);
  const lines: string[] = [];
  const tiles: string[] = [];
  for (const [k, v] of Object.entries(tokens)) {
    (TILE_KEYS.has(k) ? tiles : lines).push(`--${k}: ${toHslTriplet(v)};`);
  }
  const shadow = inks.shadow ?? (isDark || fallbackShadowDark ? '#05060C' : inks.ink);
  lines.push(`--shadow-ink: ${shadow};`, `--shadow-pop: hsl(${toHslTriplet(inks.pink)});`);
  // Tile colours always come from the theme. Shape-only tile skins keep them;
  // the few colour skins (candy, teamo) override them in globals.css with a
  // light and a dark set of their own, at higher specificity.
  return `${selector} { ${lines.join(' ')} ${tiles.join(' ')} }`;
}

/** The CSS for every theme, light and dark. Rendered once into <head>. */
export function themeCss() {
  const out: string[] = [];
  for (const t of THEMES) {
    const light = t.key === 'classic' ? 'html' : `html.theme-${t.key}`;
    const dark = t.key === 'classic' ? 'html.dark' : `html.dark.theme-${t.key}`;
    out.push(block(light, t.light, false));
    out.push(block(dark, t.dark, true, t.boldLines));
    if (t.css) out.push(t.css.trim());
  }
  return out.join('\n');
}

/* ── audit ────────────────────────────────────────────────────────────── */

export interface AuditRow {
  theme: string;
  mode: 'light' | 'dark';
  check: string;
  ratio: number;
  min: number;
  ok: boolean;
}

export function auditThemes(): AuditRow[] {
  const rows: AuditRow[] = [];
  for (const t of THEMES) {
    for (const mode of ['light', 'dark'] as const) {
      const { tokens: k } = derive(t[mode]);
      const push = (check: string, a: string, b: string, min: number) => {
        const ratio = contrast(a, b);
        rows.push({ theme: t.key, mode, check, ratio: Math.round(ratio * 100) / 100, min, ok: ratio >= min });
      };
      push('ink on paper', k.ink, k.paper, 7);
      push('ink on sunk', k.ink, k['paper-sunk'], 7);
      push('soft ink on paper', k['ink-soft'], k.paper, 4.5);
      push('soft ink on sunk', k['ink-soft'], k['paper-sunk'], 4.5);
      for (const a of ['pink', 'cobalt', 'kelly', 'tomato', 'sun']) {
        push(`text on ${a}`, k[`on-${a}`], k[a], 4.5);
        push(`${a} as text`, k[`${a}-text`], k.paper, 4.5);
      }
      for (const m of ['correct', 'present', 'absent']) push(`${m} tile letter`, k[`tile-${m}-ink`], k[`tile-${m}`], 3);
      // Tiles must differ in lightness, not just hue, so they survive colour blindness.
      push('correct vs present', k['tile-correct'], k['tile-present'], t.key === 'mono' ? 2 : 1.4);
      push('correct vs absent', k['tile-correct'], k['tile-absent'], 1.15);
      push('present vs absent', k['tile-present'], k['tile-absent'], 1.15);
      push('filled tile edge', k.ink, k['tile-blank'], 7);
    }
  }
  return rows;
}
