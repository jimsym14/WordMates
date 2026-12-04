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
html.theme-mono:not([class*="tiles-"]) .tile[data-state='present'],
html.theme-mono:not([class*="tiles-"]) .key[data-state='present'] {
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
    key: 'terracotta',
    name: 'Terracotta Press',
    light: {
      paper: '#F5EAE0',
      ink: '#2E1912',
      pink: '#C4422B',
      cobalt: '#186E78',
      sun: '#E6A82E',
      kelly: '#287D52',
      tomato: '#B82E22',
      correct: '#287D52',
      present: '#E6A82E',
      absent: '#8C7C73',
    },
    dark: {
      paper: '#1B120E',
      ink: '#F5E9DE',
      pink: '#F27257',
      cobalt: '#52C1CA',
      sun: '#F2BA49',
      kelly: '#42B478',
      tomato: '#F06452',
      correct: '#3CA86E',
      present: '#F2BA49',
      absent: '#4A3C35',
      shadow: '#080503',
    },
  },
  {
    key: 'citrus',
    name: 'Sunburst Zine',
    light: {
      paper: '#FAF6E6',
      ink: '#161E4A',
      pink: '#D84E10',
      cobalt: '#2154D6',
      sun: '#F5C71A',
      kelly: '#127E4E',
      tomato: '#D42A3F',
      correct: '#127E4E',
      present: '#F5C71A',
      absent: '#8C91AA',
    },
    dark: {
      paper: '#11152B',
      ink: '#FAF5E4',
      pink: '#FF8042',
      cobalt: '#6F98FF',
      sun: '#FFD23F',
      kelly: '#32BD7E',
      tomato: '#F55E6F',
      correct: '#2FB578',
      present: '#FFD23F',
      absent: '#3B4161',
      shadow: '#060812',
    },
  },
  {
    key: 'ukiyoe',
    name: 'Woodblock',
    light: {
      paper: '#F3EDE0',
      ink: '#1C2026',
      pink: '#C43A2B',
      cobalt: '#1E4D7B',
      sun: '#E0AD38',
      kelly: '#2C725A',
      tomato: '#A62C2B',
      correct: '#2C6B5C',
      present: '#E0AD38',
      absent: '#8D8980',
    },
    dark: {
      paper: '#12161C',
      ink: '#EFE8D9',
      pink: '#F06B5A',
      cobalt: '#6BA2D6',
      sun: '#ECC054',
      kelly: '#4EA886',
      tomato: '#EB635E',
      correct: '#48A08B',
      present: '#ECC054',
      absent: '#3B404A',
      shadow: '#05070A',
    },
  },
  {
    key: 'afterhours',
    name: 'After Hours',
    // A dark-only club-poster theme: velvet midnight stock in both modes.
    light: {
      paper: '#0F0D1A',
      ink: '#F2EEFF',
      pink: '#FF54A1',
      cobalt: '#38E0B8',
      sun: '#FFD447',
      kelly: '#32D583',
      tomato: '#FF6159',
      correct: '#25B87A',
      present: '#FFD447',
      absent: '#373352',
      shadow: '#040308',
    },
    dark: {
      paper: '#0F0D1A',
      ink: '#F2EEFF',
      pink: '#FF54A1',
      cobalt: '#38E0B8',
      sun: '#FFD447',
      kelly: '#32D583',
      tomato: '#FF6159',
      correct: '#25B87A',
      present: '#FFD447',
      absent: '#373352',
      shadow: '#040308',
    },
    css: `
html.theme-afterhours .masthead { text-shadow: 2px 2px 0 hsl(var(--pink) / 0.35); }`,
  },
  {
    key: 'herbarium',
    name: 'Herbarium',
    light: {
      paper: '#EBF0E6',
      ink: '#182B1E',
      pink: '#8E345A',
      cobalt: '#286B62',
      sun: '#DDA72E',
      kelly: '#327D44',
      tomato: '#BA4028',
      correct: '#327D44',
      present: '#DDA72E',
      absent: '#859285',
    },
    dark: {
      paper: '#101A13',
      ink: '#E6EFE0',
      pink: '#DC7AA4',
      cobalt: '#5CC2B3',
      sun: '#EBB94B',
      kelly: '#52B569',
      tomato: '#EE7058',
      correct: '#4CA962',
      present: '#EBB94B',
      absent: '#354539',
      shadow: '#040805',
    },
  },
  {
    key: 'espresso',
    name: 'Morning Roast',
    light: {
      paper: '#F4EDE2',
      ink: '#261A12',
      pink: '#A85124',
      cobalt: '#366078',
      sun: '#E5AE35',
      kelly: '#387B4C',
      tomato: '#BF3A28',
      correct: '#387B4C',
      present: '#E5AE35',
      absent: '#91857A',
    },
    dark: {
      paper: '#18110C',
      ink: '#F2E8D8',
      pink: '#E5834E',
      cobalt: '#7CA8BF',
      sun: '#F0BE4F',
      kelly: '#5AAE72',
      tomato: '#EC6B59',
      correct: '#52A369',
      present: '#F0BE4F',
      absent: '#453A32',
      shadow: '#070503',
    },
  },
  {
    key: 'porcelain',
    name: 'Delft Blue',
    light: {
      paper: '#EEF3F9',
      ink: '#11224D',
      pink: '#1E4ED8',
      cobalt: '#A45B0E',
      sun: '#F0BD35',
      kelly: '#16845F',
      tomato: '#C93B32',
      correct: '#16845F',
      present: '#F0BD35',
      absent: '#8390A8',
    },
    dark: {
      paper: '#0B1329',
      ink: '#E8F0FA',
      pink: '#6B98FF',
      cobalt: '#E8A64E',
      sun: '#F5CB54',
      kelly: '#3BC092',
      tomato: '#F06E65',
      correct: '#35B588',
      present: '#F5CB54',
      absent: '#334061',
      shadow: '#03060F',
    },
  },
  {
    key: 'artdeco',
    boldLines: true,
    name: 'Deco Brass',
    light: {
      paper: '#F7F1E1',
      ink: '#152420',
      pink: '#A67712',
      cobalt: '#126E5B',
      sun: '#EBB834',
      kelly: '#1A7F56',
      tomato: '#BC392B',
      correct: '#126E5B',
      present: '#EBB834',
      absent: '#8E8A7B',
    },
    dark: {
      paper: '#0C1412',
      ink: '#F5ECD4',
      pink: '#E0B446',
      cobalt: '#3DC4A5',
      sun: '#F2C954',
      kelly: '#38BA85',
      tomato: '#EC6C5D',
      correct: '#32B093',
      present: '#F2C954',
      absent: '#35423E',
      shadow: '#030605',
    },
    css: `
html.theme-artdeco .masthead { text-shadow: 2px 2px 0 hsl(var(--pink) / 0.28); }`,
  },
  {
    key: 'riviera',
    name: 'Riviera',
    light: {
      paper: '#F6F0E4',
      ink: '#122947',
      pink: '#D14032',
      cobalt: '#0E7C86',
      sun: '#F2BE38',
      kelly: '#158068',
      tomato: '#C4322B',
      correct: '#158068',
      present: '#F2BE38',
      absent: '#8792A0',
    },
    dark: {
      paper: '#0D192B',
      ink: '#F4EDE0',
      pink: '#FA7466',
      cobalt: '#42C8D4',
      sun: '#F7CB54',
      kelly: '#34B094',
      tomato: '#F2635B',
      correct: '#34B094',
      present: '#F7CB54',
      absent: '#33435C',
      shadow: '#04080F',
    },
  },
  {
    key: 'sunday',
    boldLines: true,
    name: 'Sunday Funnies',
    light: {
      paper: '#FBF6E8',
      ink: '#14141A',
      pink: '#D62878',
      cobalt: '#0073B8',
      sun: '#F7C618',
      kelly: '#158048',
      tomato: '#D43526',
      correct: '#158048',
      present: '#F7C618',
      absent: '#90929F',
    },
    dark: {
      paper: '#13141C',
      ink: '#FBF5E6',
      pink: '#FF62AA',
      cobalt: '#42B4F5',
      sun: '#FFD43B',
      kelly: '#38BC74',
      tomato: '#F56558',
      correct: '#32B36C',
      present: '#FFD43B',
      absent: '#3D3F4F',
      shadow: '#050508',
    },
    css: `
html.theme-sunday .masthead { text-shadow: 2px 2px 0 hsl(var(--sun) / 0.55); }`,
  },
  {
    key: 'alpine',
    name: 'Alpine Map',
    light: {
      paper: '#EDF2F4',
      ink: '#16242E',
      pink: '#CE4518',
      cobalt: '#1D5F9E',
      sun: '#EBB62D',
      kelly: '#1E8255',
      tomato: '#C42E2E',
      correct: '#1E8255',
      present: '#EBB62D',
      absent: '#818F99',
    },
    dark: {
      paper: '#0F1820',
      ink: '#EAF1F5',
      pink: '#FA7A4D',
      cobalt: '#67A7E8',
      sun: '#F5C74C',
      kelly: '#3FB37D',
      tomato: '#F06464',
      correct: '#39A874',
      present: '#F5C74C',
      absent: '#364652',
      shadow: '#04070A',
    },
  },
  {
    key: 'bordeaux',
    name: 'Bordeaux Press',
    light: {
      paper: '#F5EFEA',
      ink: '#2E1420',
      pink: '#9E2448',
      cobalt: '#2D5D7B',
      sun: '#DFAB30',
      kelly: '#2D7D54',
      tomato: '#BF3426',
      correct: '#2D7D54',
      present: '#DFAB30',
      absent: '#8F8287',
    },
    dark: {
      paper: '#190E14',
      ink: '#F5EBE6',
      pink: '#E8648B',
      cobalt: '#6FA6C9',
      sun: '#ECC04C',
      kelly: '#4CAE7B',
      tomato: '#F06759',
      correct: '#45A372',
      present: '#ECC04C',
      absent: '#46363E',
      shadow: '#070305',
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
  {
    key: 'aero',
    name: 'Frutiger Aero',
    light: {
      paper: '#EDF6FC',
      ink: '#0B2A42',
      pink: '#0073CC',
      cobalt: '#1E9B4B',
      sun: '#F2B818',
      kelly: '#1E9B4B',
      tomato: '#D43B3B',
      correct: '#1C9146',
      present: '#F2B818',
      absent: '#8BA4B8',
    },
    dark: {
      paper: '#0A1926',
      ink: '#E8F5FC',
      pink: '#4AB6FF',
      cobalt: '#4CD47A',
      sun: '#FAD03C',
      kelly: '#3FC76F',
      tomato: '#F56E6E',
      correct: '#34B862',
      present: '#FAD03C',
      absent: '#2F4659',
      shadow: '#030A10',
    },
    css: `
html.theme-aero body {
  background-image:
    radial-gradient(95% 42% at 22% 4%, hsl(204 100% 56% / 0.2) 0%, transparent 66%),
    radial-gradient(85% 42% at 84% 94%, hsl(142 74% 48% / 0.18) 0%, transparent 65%);
  background-size: 100% 100%;
}
html.theme-aero .sheet,
html.theme-aero .home-daily,
html.theme-aero .home-top-players,
html.theme-aero .home-mode-card {
  border-radius: 0.85rem;
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.82), 0 6px 18px hsl(var(--pink) / 0.14), 3px 3px 0 var(--shadow-ink);
}
html.theme-aero .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0 0 56% 0;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.04) 100%);
}
html.dark.theme-aero .sheet,
html.dark.theme-aero .home-daily,
html.dark.theme-aero .home-top-players,
html.dark.theme-aero .home-mode-card {
  border-color: rgba(120, 210, 255, 0.42);
  box-shadow: inset 0 1px 0 rgba(175, 232, 255, 0.28), 0 8px 20px rgba(0, 0, 0, 0.42), 3px 3px 0 var(--shadow-ink);
}
html.dark.theme-aero .home-mode-card::after {
  background: linear-gradient(180deg, rgba(195,238,255,0.12) 0%, rgba(195,238,255,0.01) 100%);
}
html.theme-aero .home-mode-icon {
  border-radius: 999px;
  background-image: linear-gradient(180deg, rgba(255,255,255,0.52) 0%, transparent 50%, rgba(0,0,0,0.08) 100%);
}
html.theme-aero .masthead {
  text-shadow: 0 2px 12px hsl(var(--pink) / 0.3), 2px 2px 0 hsl(var(--cobalt) / 0.45);
}
html.theme-aero .btn-press,
html.theme-aero:not([class*="tiles-"]) .tile[data-state='correct'],
html.theme-aero:not([class*="tiles-"]) .tile[data-state='present'] {
  background-image: linear-gradient(180deg, hsl(0 0% 100% / 0.42) 0%, hsl(0 0% 100% / 0.14) 46%, transparent 50%, hsl(var(--ink) / 0.06) 100%);
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.65), 3px 3px 0 var(--shadow-ink);
}
html.theme-aero .tile[data-filled='true']:not([data-state]) {
  background-image: linear-gradient(180deg, hsl(0 0% 100% / 0.55) 0%, transparent 52%);
}
html.dark.theme-aero .btn-press,
html.dark.theme-aero:not([class*="tiles-"]) .tile[data-state='correct'],
html.dark.theme-aero:not([class*="tiles-"]) .tile[data-state='present'] {
  background-image: linear-gradient(180deg, hsl(0 0% 100% / 0.24) 0%, hsl(0 0% 100% / 0.06) 46%, transparent 50%, hsl(0 0% 0% / 0.12) 100%);
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.35), 3px 3px 0 var(--shadow-ink);
}
html.theme-aero .btn-press:active:not(:disabled),
html.theme-aero .btn-press[data-pressed='true'] {
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.3), 0 0 0 var(--shadow-ink);
}`,
  },
  {
    key: 'win98',
    boldLines: true,
    name: 'Windows 98',
    light: {
      paper: '#D4D0C8',
      raised: '#ECEAE4',
      sunk: '#C0C0C0',
      ink: '#000000',
      pink: '#000080',
      cobalt: '#007676',
      sun: '#E8B818',
      kelly: '#008040',
      tomato: '#C02020',
      correct: '#008040',
      present: '#E8B818',
      absent: '#808080',
      shadow: '#000000',
    },
    dark: {
      paper: '#131A20',
      raised: '#1D2630',
      sunk: '#0E1419',
      ink: '#EAF0F4',
      pink: '#68A4FF',
      cobalt: '#3CC4BE',
      sun: '#F5C83D',
      kelly: '#3DC478',
      tomato: '#F56666',
      correct: '#32B36A',
      present: '#F5C83D',
      absent: '#3A4652',
      shadow: '#04070A',
    },
    css: `
html.theme-win98 body {
  background-color: hsl(var(--paper));
  background-image: linear-gradient(180deg, hsl(var(--cobalt) / 0.14) 0%, transparent 32%), radial-gradient(hsl(var(--ink) / 0.08) 0.5px, transparent 0.5px);
  background-size: 100% 100%, 4px 4px;
}
html.theme-win98 .sheet,
html.theme-win98 .btn-press,
html.theme-win98 .tile,
html.theme-win98 .home-banner,
html.theme-win98 .home-mode-icon {
  border-radius: 0 !important;
}
html.theme-win98 .sheet {
  border: 2px solid #000000;
  box-shadow: inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #808080, 3px 3px 0 #000000;
}
html.theme-win98 .home-daily,
html.theme-win98 .home-top-players {
  border-top: 8px solid #000080;
  box-shadow: inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #808080, 3px 3px 0 #000000;
}
html.theme-win98 .home-mode-card {
  border-top: 6px solid #000080;
  box-shadow: inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #808080, 2px 2px 0 #000000;
}
html.theme-win98 .home-mode-card:hover {
  border-top-color: #1084D0;
  box-shadow: inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #808080, 4px 4px 0 #000000;
}
html.theme-win98 .home-mode-card:active {
  box-shadow: inset 2px 2px 0 #808080, inset -2px -2px 0 #FFFFFF;
}
html.theme-win98 .btn-press {
  border: 2px solid #000000;
  box-shadow: inset 1.5px 1.5px 0 rgba(255,255,255,0.75), inset -1.5px -1.5px 0 rgba(0,0,0,0.35), 2px 2px 0 #000000;
}
html.theme-win98 .btn-press:active:not(:disabled),
html.theme-win98 .btn-press[data-pressed='true'] {
  box-shadow: inset 2px 2px 0 rgba(0,0,0,0.45), inset -1.5px -1.5px 0 rgba(255,255,255,0.5);
}
html.theme-win98 .masthead {
  text-shadow: 2px 2px 0 #808080, 4px 4px 0 #008080;
}
html.dark.theme-win98 .sheet {
  border-color: #6B7D92;
  box-shadow: inset 1.5px 1.5px 0 rgba(210,230,255,0.22), inset -1.5px -1.5px 0 rgba(0,0,0,0.7), 3px 3px 0 #04070A;
}
html.dark.theme-win98 .home-daily,
html.dark.theme-win98 .home-top-players,
html.dark.theme-win98 .home-mode-card {
  border-top-color: #3A72C4;
  box-shadow: inset 1.5px 1.5px 0 rgba(210,230,255,0.2), inset -1.5px -1.5px 0 rgba(0,0,0,0.7), 3px 3px 0 #04070A;
}
html.dark.theme-win98 .btn-press {
  border-color: #7D95B0;
  box-shadow: inset 1.5px 1.5px 0 rgba(210,230,255,0.28), inset -1.5px -1.5px 0 rgba(0,0,0,0.6), 2px 2px 0 #04070A;
}`,
  },
  {
    key: 'luna',
    name: 'Windows XP',
    light: {
      paper: '#ECE9D8',
      raised: '#F7F5EC',
      sunk: '#DFDAC6',
      ink: '#0C234B',
      pink: '#0055EA',
      cobalt: '#2B8E27',
      sun: '#F0B624',
      kelly: '#2B8E27',
      tomato: '#CC411A',
      correct: '#2B8E27',
      present: '#F0B624',
      absent: '#8C92A1',
    },
    dark: {
      paper: '#131824',
      raised: '#1B2336',
      sunk: '#0E1320',
      ink: '#ECE9DC',
      pink: '#66A3FF',
      cobalt: '#5AC456',
      sun: '#F5C742',
      kelly: '#56BD52',
      tomato: '#F27850',
      correct: '#48AE44',
      present: '#F5C742',
      absent: '#3A4357',
      shadow: '#05070D',
    },
    css: `
html.theme-luna body {
  background-image:
    radial-gradient(120% 42% at 50% 0%, hsl(214 96% 56% / 0.14) 0%, transparent 72%),
    radial-gradient(120% 34% at 50% 100%, hsl(118 60% 42% / 0.14) 0%, transparent 75%);
  background-size: 100% 100%;
}
html.theme-luna .sheet {
  border-radius: 0.55rem 0.55rem 0.35rem 0.35rem;
  border-color: #0054E3;
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.8), inset 1px 0 0 hsl(0 0% 100% / 0.5), 4px 4px 0 var(--shadow-ink);
}
html.theme-luna .home-daily,
html.theme-luna .home-top-players {
  border-top: 10px solid #0055EA;
  box-shadow: inset 0 1.5px 0 rgba(190, 220, 255, 0.85), inset 0 -1px 0 rgba(0, 60, 116, 0.22), 4px 4px 0 var(--shadow-ink);
}
html.theme-luna .home-mode-card {
  border-color: #0054E3;
  border-top: 7px solid #0055EA;
  border-radius: 0.55rem 0.55rem 0.35rem 0.35rem;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85), inset 0 -2px 0 rgba(0, 60, 116, 0.15), 3px 3px 0 var(--shadow-ink);
}
html.theme-luna .home-mode-card:hover {
  border-color: #E68A00;
  border-top-color: #FF9C1A;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 0 0 1.5px rgba(255, 156, 26, 0.45), 5px 5px 0 var(--shadow-ink);
}
html.theme-luna .home-mode-icon {
  background-image: linear-gradient(180deg, rgba(255,255,255,0.42) 0%, transparent 48%, rgba(0,0,0,0.14) 100%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.75), 2px 2px 0 var(--shadow-ink);
}
html.theme-luna .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink) / 0.38), 0 3px 0 hsl(var(--cobalt) / 0.25);
}
html.theme-luna .btn-press,
html.theme-luna:not([class*='keys-']) .key:not([data-state='absent']) {
  background-image: linear-gradient(180deg, hsl(0 0% 100% / 0.38) 0%, transparent 46%, hsl(var(--ink) / 0.1) 100%);
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.72), inset 0 -1.5px 0 hsl(var(--ink) / 0.18), var(--press, 3px) var(--press, 3px) 0 var(--shadow-ink);
}
html.theme-luna:not([class*='keys-']) .key:not([data-state='absent']) {
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.65), inset 0 -1px 0 hsl(var(--ink) / 0.16), 0 2.5px 0 var(--shadow-ink);
}
html.dark.theme-luna .sheet {
  border-color: #3E6FD4;
  box-shadow: inset 0 1px 0 hsl(215 80% 85% / 0.24), 4px 4px 0 var(--shadow-ink);
}
html.dark.theme-luna .home-daily,
html.dark.theme-luna .home-top-players,
html.dark.theme-luna .home-mode-card {
  border-top-color: #2B62D6;
}
html.dark.theme-luna .home-mode-card:hover {
  border-color: #FFAE33;
  border-top-color: #FFAE33;
}
html.dark.theme-luna .btn-press,
html.dark.theme-luna:not([class*='keys-']) .key:not([data-state='absent']) {
  background-image: linear-gradient(180deg, hsl(215 80% 85% / 0.2) 0%, transparent 48%, hsl(0 0% 0% / 0.22) 100%);
}
html.theme-luna .btn-press:active:not(:disabled),
html.theme-luna .btn-press[data-pressed='true'] {
  box-shadow: inset 0 1px 2px hsl(var(--ink) / 0.25), 0 0 0 var(--shadow-ink);
}`,
  },
  {
    key: 'vista',
    name: 'Windows Vista',
    light: {
      paper: '#E4F0F4',
      raised: '#F2FAFC',
      sunk: '#CEE2EA',
      ink: '#0A1D2B',
      pink: '#00789C',
      cobalt: '#1E5CC8',
      sun: '#E8B222',
      kelly: '#12855C',
      tomato: '#C4363A',
      correct: '#12855C',
      present: '#E8B222',
      absent: '#7D93A3',
      shadow: '#091A26',
    },
    dark: {
      paper: '#0A1118',
      raised: '#111D28',
      sunk: '#070C12',
      ink: '#EBF6FA',
      pink: '#36D1E8',
      cobalt: '#6AA8FF',
      sun: '#F5C842',
      kelly: '#32D494',
      tomato: '#F5686C',
      correct: '#2AC486',
      present: '#F5C842',
      absent: '#2B3F52',
      shadow: '#020508',
    },
    css: `
html.theme-vista body {
  background-image:
    radial-gradient(95% 45% at 18% 8%, hsl(190 90% 48% / 0.2) 0%, transparent 65%),
    radial-gradient(85% 45% at 86% 18%, hsl(156 80% 45% / 0.18) 0%, transparent 62%),
    radial-gradient(110% 45% at 50% 100%, hsl(212 88% 48% / 0.16) 0%, transparent 70%);
  background-size: 100% 100%;
}
html.theme-vista .sheet {
  border-radius: 0.7rem;
  border-color: hsl(192 52% 38% / 0.65);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,0.82),
    inset 0 0 0 1px rgba(255,255,255,0.38),
    0 6px 18px rgba(0, 68, 92, 0.18),
    3px 3px 0 var(--shadow-ink);
}
html.theme-vista .home-daily,
html.theme-vista .home-top-players,
html.theme-vista .home-mode-card {
  border-radius: 0.75rem;
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,0.85),
    inset 0 -1px 0 rgba(0, 140, 175, 0.24),
    0 8px 20px rgba(0, 56, 78, 0.16),
    3px 3px 0 var(--shadow-ink);
}
html.theme-vista .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0 0 54% 0;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0.05) 100%);
}
html.theme-vista .home-mode-card:hover {
  border-color: hsl(var(--pink));
  box-shadow:
    inset 0 1.5px 0 rgba(255,255,255,0.92),
    0 0 16px hsl(var(--pink) / 0.32),
    4px 4px 0 var(--shadow-ink);
}
html.theme-vista .btn-press,
html.theme-vista .home-mode-icon {
  border-radius: 0.65rem;
  background-image: linear-gradient(180deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.14) 48%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.04) 100%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.75), 0 0 10px hsl(var(--pink) / 0.2), var(--press, 3px) var(--press, 3px) 0 var(--shadow-ink);
}
html.theme-vista .masthead {
  text-shadow: 0 0 18px hsl(var(--pink) / 0.35), 2px 2px 0 hsl(var(--kelly) / 0.38);
}
html.dark.theme-vista body {
  background-image:
    radial-gradient(90% 44% at 20% 6%, rgba(16, 210, 224, 0.22) 0%, transparent 65%),
    radial-gradient(80% 42% at 84% 20%, rgba(30, 214, 138, 0.18) 0%, transparent 62%),
    linear-gradient(180deg, #09121B 0%, #0C1822 50%, #070E14 100%);
}
html.dark.theme-vista .sheet,
html.dark.theme-vista .home-daily,
html.dark.theme-vista .home-top-players,
html.dark.theme-vista .home-mode-card {
  border-color: rgba(110, 226, 245, 0.42);
  box-shadow:
    inset 0 1px 0 rgba(210, 248, 255, 0.34),
    inset 0 0 0 1px rgba(120, 230, 245, 0.12),
    0 10px 24px rgba(0, 0, 0, 0.55),
    3px 3px 0 #020508;
}
html.dark.theme-vista .home-mode-card::after {
  background: linear-gradient(180deg, rgba(210, 248, 255, 0.16) 0%, rgba(210, 248, 255, 0.03) 100%);
}
html.dark.theme-vista .btn-press {
  background-image: linear-gradient(180deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.08) 48%, rgba(0,0,0,0.22) 50%, transparent 100%);
  box-shadow: inset 0 1px 0 rgba(210, 248, 255, 0.48), 0 0 14px hsl(var(--pink) / 0.24), var(--press, 3px) var(--press, 3px) 0 #020508;
}`,
  },
  {
    key: 'win7',
    name: 'Windows 7',
    light: {
      paper: '#E6F2FA',
      raised: '#F5FBFF',
      sunk: '#D0E6F5',
      ink: '#0B223B',
      pink: '#146FD1',
      cobalt: '#0E85A8',
      sun: '#F0B624',
      kelly: '#16804D',
      tomato: '#C93632',
      correct: '#16804D',
      present: '#F0B624',
      absent: '#8098AE',
      shadow: '#0D2A4A',
    },
    dark: {
      paper: '#0C1724',
      raised: '#132336',
      sunk: '#08101A',
      ink: '#EAF4FC',
      pink: '#64B5FF',
      cobalt: '#46D2E6',
      sun: '#F7CC48',
      kelly: '#3EC780',
      tomato: '#F56A66',
      correct: '#33B872',
      present: '#F7CC48',
      absent: '#2F455C',
      shadow: '#03080F',
    },
    css: `
html.theme-win7 body {
  background-image:
    linear-gradient(125deg, rgba(255,255,255,0.38) 0 18%, transparent 18% 32%, rgba(255,255,255,0.24) 32% 40%, transparent 40% 100%),
    radial-gradient(95% 45% at 50% 0%, hsl(204 95% 58% / 0.18) 0%, transparent 72%);
  background-size: 100% 100%;
}
html.theme-win7 .sheet {
  border-radius: 0.7rem;
  border-color: hsl(208 55% 45% / 0.65);
  box-shadow:
    inset 0 0 0 1.5px rgba(255,255,255,0.72),
    0 8px 20px rgba(20, 111, 209, 0.15),
    3px 3px 0 var(--shadow-ink);
}
html.theme-win7 .home-daily,
html.theme-win7 .home-top-players,
html.theme-win7 .home-mode-card {
  border-radius: 0.75rem;
}
html.theme-win7 .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(128deg, rgba(255,255,255,0.34) 0 26%, transparent 26% 36%, rgba(255,255,255,0.18) 36% 44%, transparent 44%);
}
html.theme-win7 .home-mode-card:hover {
  border-color: #146FD1;
  box-shadow:
    inset 0 0 0 1.5px rgba(255,255,255,0.9),
    0 0 18px rgba(70, 180, 255, 0.42),
    4px 4px 0 var(--shadow-ink);
}
html.theme-win7 .btn-press,
html.theme-win7 .home-mode-icon {
  border-radius: 0.65rem;
  background-image: linear-gradient(180deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.16) 49%, rgba(0,60,120,0.08) 51%, rgba(255,255,255,0.14) 100%);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.85), inset 0 0 0 1px rgba(255,255,255,0.35), var(--press, 3px) var(--press, 3px) 0 var(--shadow-ink);
}
html.theme-win7 .masthead {
  text-shadow: 0 2px 12px hsl(var(--pink) / 0.34), 2px 2px 0 hsl(var(--cobalt) / 0.4);
}
html.dark.theme-win7 body {
  background-image:
    linear-gradient(125deg, rgba(160,220,255,0.09) 0 18%, transparent 18% 32%, rgba(160,220,255,0.06) 32% 40%, transparent 40% 100%),
    radial-gradient(95% 45% at 50% 0%, rgba(56, 165, 255, 0.2) 0%, transparent 70%);
}
html.dark.theme-win7 .sheet,
html.dark.theme-win7 .home-daily,
html.dark.theme-win7 .home-top-players,
html.dark.theme-win7 .home-mode-card {
  border-color: rgba(120, 200, 255, 0.42);
  box-shadow:
    inset 0 0 0 1px rgba(185, 232, 255, 0.22),
    0 10px 24px rgba(0, 0, 0, 0.52),
    3px 3px 0 #03080F;
}
html.dark.theme-win7 .home-mode-card::after {
  background: linear-gradient(128deg, rgba(190,235,255,0.14) 0 26%, transparent 26% 36%, rgba(190,235,255,0.07) 36% 44%, transparent 44%);
}
html.dark.theme-win7 .btn-press {
  background-image: linear-gradient(180deg, rgba(210,240,255,0.28) 0%, rgba(210,240,255,0.06) 49%, rgba(0,0,0,0.2) 51%, transparent 100%);
}`,
  },
  {
    key: 'heian',
    name: 'Heian Court',
    light: {
      paper: '#F7EFF1',
      ink: '#2B1826',
      pink: '#A83258',
      cobalt: '#4B4394',
      sun: '#D9A62A',
      kelly: '#367E49',
      tomato: '#B8352E',
      correct: '#367E49',
      present: '#D9A62A',
      absent: '#9B8A94',
    },
    dark: {
      paper: '#180F16',
      ink: '#F7EDF0',
      pink: '#E87298',
      cobalt: '#9B94E6',
      sun: '#EBC04D',
      kelly: '#62B578',
      tomato: '#EE6D64',
      correct: '#52A367',
      present: '#EBC04D',
      absent: '#453440',
      shadow: '#070407',
    },
    css: `
html.theme-heian body {
  background-image: radial-gradient(85% 38% at 15% 0%, hsl(var(--pink) / 0.12) 0%, transparent 65%), radial-gradient(75% 38% at 88% 95%, hsl(var(--sun) / 0.14) 0%, transparent 68%);
  background-size: 100% 100%;
}
html.theme-heian .home-daily,
html.theme-heian .home-top-players,
html.theme-heian .home-mode-card {
  border-radius: 0.65rem;
  box-shadow: inset 0 0 0 3px hsl(var(--card)), inset 0 0 0 4.5px hsl(var(--sun) / 0.5), 4px 4px 0 var(--shadow-ink);
}
html.theme-heian .home-mode-icon {
  box-shadow: 0 0 0 1.5px hsl(var(--sun) / 0.7), 2px 2px 0 var(--shadow-ink);
}
html.theme-heian .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink) / 0.55), 4px 4px 0 hsl(var(--sun) / 0.35);
}`,
  },
  {
    key: 'samurai',
    name: 'Edo Bushido',
    light: {
      paper: '#F0EAE0',
      ink: '#1C1513',
      pink: '#B8291E',
      cobalt: '#2A486B',
      sun: '#D49C28',
      kelly: '#2F7350',
      tomato: '#A8241C',
      correct: '#2F7350',
      present: '#D49C28',
      absent: '#8C847A',
    },
    dark: {
      paper: '#110D0C',
      ink: '#F0E8DC',
      pink: '#F06354',
      cobalt: '#78A6DB',
      sun: '#E6B54A',
      kelly: '#50A87A',
      tomato: '#F06659',
      correct: '#459B6E',
      present: '#E6B54A',
      absent: '#3E3633',
      shadow: '#050303',
    },
    css: `
html.theme-samurai .home-daily,
html.theme-samurai .home-top-players,
html.theme-samurai .home-mode-card {
  border-radius: 0.25rem;
  border-top: 4px solid hsl(var(--pink));
  box-shadow: inset 0 1px 0 hsl(var(--sun) / 0.55), 4px 4px 0 var(--shadow-ink);
}
html.theme-samurai .home-mode-icon {
  border-radius: 0.25rem;
  border-color: hsl(var(--sun));
}
html.theme-samurai .masthead {
  text-shadow: 3px 2px 0 hsl(var(--pink) / 0.75);
}`,
  },
  {
    key: 'matrix',
    name: 'Phosphor Grid',
    // Dark-only P31 CRT terminal: obsidian phosphor stock in both modes.
    light: {
      paper: '#060D08',
      ink: '#C9FAD7',
      pink: '#16C65B',
      cobalt: '#24C4B4',
      sun: '#E8B82E',
      kelly: '#16C65B',
      tomato: '#F0605A',
      correct: '#159E4A',
      present: '#E8B82E',
      absent: '#253D2C',
      shadow: '#010402',
    },
    dark: {
      paper: '#060D08',
      ink: '#C9FAD7',
      pink: '#16C65B',
      cobalt: '#24C4B4',
      sun: '#E8B82E',
      kelly: '#16C65B',
      tomato: '#F0605A',
      correct: '#159E4A',
      present: '#E8B82E',
      absent: '#253D2C',
      shadow: '#010402',
    },
    css: `
html.theme-matrix body {
  background-image: repeating-linear-gradient(0deg, transparent 0 2px, hsl(142 78% 45% / 0.055) 2px 3px);
  background-size: 100% 3px;
}
html.theme-matrix .masthead {
  text-shadow: 0 0 16px hsl(var(--pink) / 0.58), 2px 2px 0 hsl(var(--pink) / 0.35);
}
html.theme-matrix .sheet,
html.theme-matrix .home-daily,
html.theme-matrix .home-top-players,
html.theme-matrix .home-mode-card {
  border-radius: 0.2rem;
  border-color: hsl(var(--pink) / 0.55);
  box-shadow: 0 0 14px hsl(var(--pink) / 0.16), 4px 4px 0 var(--shadow-ink);
}
html.theme-matrix .home-mode-card:hover {
  border-color: hsl(var(--pink));
  box-shadow: 0 0 20px hsl(var(--pink) / 0.32), 5px 5px 0 var(--shadow-ink);
}
html.theme-matrix .home-mode-icon {
  border-radius: 0.2rem;
  box-shadow: 0 0 10px hsl(var(--pink) / 0.35);
}`,
  },
  {
    key: 'royal',
    name: 'Imperial Velvet',
    light: {
      paper: '#F6F0E4',
      ink: '#221233',
      pink: '#6B2D8F',
      cobalt: '#1E4D9B',
      sun: '#D9A01C',
      kelly: '#1A7F55',
      tomato: '#B82E3A',
      correct: '#1A7F55',
      present: '#D9A01C',
      absent: '#92889E',
    },
    dark: {
      paper: '#160C1C',
      ink: '#F5EEE0',
      pink: '#BC84E6',
      cobalt: '#74A4F5',
      sun: '#EBC044',
      kelly: '#3CB580',
      tomato: '#F26B78',
      correct: '#32A673',
      present: '#EBC044',
      absent: '#3E304A',
      shadow: '#060309',
    },
    css: `
html.theme-royal body {
  background-image: radial-gradient(85% 40% at 50% 0%, hsl(var(--pink) / 0.14) 0%, transparent 68%);
  background-size: 100% 100%;
}
html.theme-royal .home-daily,
html.theme-royal .home-top-players,
html.theme-royal .home-mode-card {
  border-color: hsl(var(--sun) / 0.85);
  box-shadow: inset 0 0 0 3px hsl(var(--card)), inset 0 0 0 4.5px hsl(var(--sun) / 0.52), 4px 4px 0 var(--shadow-ink);
}
html.theme-royal .home-mode-icon {
  border-color: hsl(var(--sun));
  box-shadow: 0 0 10px hsl(var(--sun) / 0.25), 2px 2px 0 var(--shadow-ink);
}
html.theme-royal .masthead {
  text-shadow: 2px 2px 0 hsl(var(--sun) / 0.65);
}`,
  },
  {
    key: 'neumorph',
    name: 'Soft Clay',
    light: {
      paper: '#E6EAF0',
      ink: '#1F2937',
      pink: '#3666DC',
      cobalt: '#D9546E',
      sun: '#E8B228',
      kelly: '#198257',
      tomato: '#CE3D4B',
      correct: '#198257',
      present: '#E8B228',
      absent: '#9AA4B4',
      raised: '#ECEFF5',
      sunk: '#DCE1EA',
      shadow: '#C4CCD8',
    },
    dark: {
      paper: '#21252E',
      ink: '#EAEFF5',
      pink: '#7CA4FF',
      cobalt: '#F2889E',
      sun: '#F2C64D',
      kelly: '#45BD8B',
      tomato: '#F2707D',
      correct: '#3CAF7F',
      present: '#F2C64D',
      absent: '#454C5C',
      raised: '#262B36',
      sunk: '#1B1F27',
      shadow: '#13161C',
    },
    css: `
html.theme-neumorph body { background-image: none; }
html.theme-neumorph .sheet {
  border-color: hsl(var(--ink) / 0.12);
  border-radius: 0.85rem;
  box-shadow: 6px 6px 14px hsl(216 20% 66% / 0.58), -6px -6px 14px hsl(0 0% 100% / 0.88);
}
html.theme-neumorph .btn-press {
  border-color: hsl(var(--ink) / 0.14);
  border-radius: 0.7rem;
  box-shadow: 4px 4px 9px hsl(216 20% 66% / 0.56), -4px -4px 9px hsl(0 0% 100% / 0.86);
}
html.theme-neumorph .btn-press:active:not(:disabled),
html.theme-neumorph .btn-press[data-pressed='true'] {
  transform: translate(0, 0);
  box-shadow: inset 3px 3px 6px hsl(216 20% 66% / 0.55), inset -3px -3px 6px hsl(0 0% 100% / 0.8);
}
html.theme-neumorph .tile {
  border-radius: 0.6rem;
  box-shadow: 3px 3px 7px hsl(216 20% 66% / 0.5), -3px -3px 7px hsl(0 0% 100% / 0.82);
}
html.theme-neumorph .tile[data-state='absent'] {
  box-shadow: inset 2px 2px 5px hsl(216 20% 58% / 0.35), inset -2px -2px 5px hsl(0 0% 100% / 0.45);
}
html.theme-neumorph .key:not([data-state='absent']) {
  border-color: hsl(var(--ink) / 0.14);
  box-shadow: 3px 3px 6px hsl(216 20% 66% / 0.52), -3px -3px 6px hsl(0 0% 100% / 0.84);
}
html.dark.theme-neumorph .sheet {
  border-color: hsl(var(--ink) / 0.1);
  box-shadow: 6px 6px 14px hsl(220 26% 8% / 0.75), -5px -5px 12px hsl(222 18% 24% / 0.65);
}
html.dark.theme-neumorph .btn-press {
  border-color: hsl(var(--ink) / 0.12);
  box-shadow: 4px 4px 9px hsl(220 26% 8% / 0.75), -4px -4px 9px hsl(222 18% 24% / 0.6);
}
html.dark.theme-neumorph .btn-press:active:not(:disabled),
html.dark.theme-neumorph .btn-press[data-pressed='true'] {
  box-shadow: inset 3px 3px 6px hsl(220 26% 8% / 0.8), inset -3px -3px 6px hsl(222 18% 24% / 0.5);
}
html.dark.theme-neumorph .tile {
  box-shadow: 3px 3px 7px hsl(220 26% 8% / 0.7), -3px -3px 7px hsl(222 18% 24% / 0.55);
}
html.dark.theme-neumorph .tile[data-state='absent'] {
  box-shadow: inset 2px 2px 5px hsl(220 26% 8% / 0.65), inset -2px -2px 5px hsl(222 18% 24% / 0.35);
}
html.dark.theme-neumorph .key:not([data-state='absent']) {
  border-color: hsl(var(--ink) / 0.12);
  box-shadow: 3px 3px 6px hsl(220 26% 8% / 0.7), -3px -3px 6px hsl(222 18% 24% / 0.55);
}`,
  },
  {
    key: 'vectordelia',
    boldLines: true,
    name: 'Vectordelia',
    light: {
      paper: '#FAF8F2',
      ink: '#14141F',
      pink: '#D92073',
      cobalt: '#0082C8',
      sun: '#F5C018',
      kelly: '#219645',
      tomato: '#E86A14',
      correct: '#1D8A40',
      present: '#F5C018',
      absent: '#9092A4',
    },
    dark: {
      paper: '#11111B',
      ink: '#FAF8F0',
      pink: '#FF5AA2',
      cobalt: '#3BB8FF',
      sun: '#FFD038',
      kelly: '#3DC464',
      tomato: '#FF8A38',
      correct: '#30B358',
      present: '#FFD038',
      absent: '#3A3B50',
      shadow: '#05050A',
    },
    css: `
html.theme-vectordelia .home-daily,
html.theme-vectordelia .home-top-players {
  border-radius: 0.85rem;
  box-shadow: 3px 3px 0 hsl(var(--cobalt)), 6px 6px 0 hsl(var(--pink));
}
html.theme-vectordelia .home-mode-card {
  border-radius: 0.85rem;
  box-shadow: 3px 3px 0 hsl(var(--pink));
}
html.theme-vectordelia .home-mode-card:hover {
  box-shadow: 4px 4px 0 hsl(var(--cobalt)), 7px 7px 0 hsl(var(--pink));
}
html.theme-vectordelia .home-mode-icon {
  border-radius: 999px;
}
html.theme-vectordelia .masthead {
  text-shadow: 2px 2px 0 hsl(var(--cobalt) / 0.9), 4px 4px 0 hsl(var(--pink) / 0.55);
}`,
  },
  {
    key: 'morute',
    name: 'Morute Lace',
    light: {
      paper: '#F6EFEF',
      ink: '#231419',
      pink: '#A83B5B',
      cobalt: '#58637A',
      sun: '#D4A542',
      kelly: '#487A5C',
      tomato: '#A3323E',
      correct: '#487A5C',
      present: '#D6A640',
      absent: '#9C8E93',
    },
    dark: {
      paper: '#161215',
      ink: '#F2E8EA',
      pink: '#E07896',
      cobalt: '#98A6C2',
      sun: '#E4BC64',
      kelly: '#6FA885',
      tomato: '#E06B76',
      correct: '#609976',
      present: '#E4BC64',
      absent: '#42383F',
      shadow: '#070506',
    },
    css: `
html.theme-morute .home-daily,
html.theme-morute .home-top-players,
html.theme-morute .home-mode-card {
  border-radius: 0.95rem;
  border-style: dashed;
  box-shadow: inset 0 0 0 3px hsl(var(--card)), inset 0 0 0 4px hsl(var(--pink) / 0.35), 3px 3px 0 var(--shadow-ink);
}
html.theme-morute .home-mode-icon {
  border-radius: 999px;
  border-style: dotted;
}
html.theme-morute .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink) / 0.4);
}`,
  },
  {
    key: 'softclub',
    name: 'Soft Club 99',
    light: {
      paper: '#E5ECEF',
      ink: '#1B2832',
      pink: '#2E668A',
      cobalt: '#4A7A68',
      sun: '#DF9432',
      kelly: '#3A7D65',
      tomato: '#C24B3B',
      correct: '#3A7D65',
      present: '#E49D3A',
      absent: '#8F9FA8',
    },
    dark: {
      paper: '#12181E',
      ink: '#E2EAEE',
      pink: '#6EA8CC',
      cobalt: '#7FB5A0',
      sun: '#EDA94C',
      kelly: '#5BB092',
      tomato: '#EB7665',
      correct: '#4EA184',
      present: '#EDA94C',
      absent: '#35434F',
      shadow: '#05080A',
    },
    css: `
html.theme-softclub body {
  background-image: radial-gradient(85% 40% at 80% 8%, hsl(var(--sun) / 0.14) 0%, transparent 65%), radial-gradient(80% 45% at 18% 92%, hsl(var(--pink) / 0.14) 0%, transparent 68%);
  background-size: 100% 100%;
}
html.theme-softclub .sheet,
html.theme-softclub .home-daily,
html.theme-softclub .home-top-players,
html.theme-softclub .home-mode-card {
  border-radius: 0.9rem;
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.45), 0 6px 18px hsl(var(--ink) / 0.1), 3px 3px 0 var(--shadow-ink);
}
html.theme-softclub .home-mode-icon {
  border-radius: 0.75rem;
}`,
  },
  {
    key: 'weirdcore',
    name: 'Liminal Static',
    light: {
      paper: '#EBF2EC',
      ink: '#131F1B',
      pink: '#2248CC',
      cobalt: '#198276',
      sun: '#DFB020',
      kelly: '#198276',
      tomato: '#C43232',
      correct: '#198276',
      present: '#DFB020',
      absent: '#8E9C94',
    },
    dark: {
      paper: '#0F1413',
      ink: '#E4EFE6',
      pink: '#7498FF',
      cobalt: '#4CC4B6',
      sun: '#ECC33E',
      kelly: '#46B8AA',
      tomato: '#F06666',
      correct: '#3CA89B',
      present: '#ECC33E',
      absent: '#313E3B',
      shadow: '#040606',
    },
    css: `
html.theme-weirdcore body {
  background-image: repeating-linear-gradient(0deg, transparent 0 3px, hsl(var(--pink) / 0.04) 3px 4px);
  background-size: 100% 4px;
}
html.theme-weirdcore .masthead {
  text-shadow: -2px 0 0 hsl(var(--cobalt) / 0.75), 2px 1px 0 hsl(var(--tomato) / 0.65);
}
html.theme-weirdcore .home-daily,
html.theme-weirdcore .home-top-players,
html.theme-weirdcore .home-mode-card {
  border-radius: 0.15rem;
  box-shadow: -2px 2px 0 hsl(var(--cobalt) / 0.45), 4px 4px 0 var(--shadow-ink);
}`,
  },
  {
    key: 'vaporwave',
    name: 'Mallsoft 94',
    light: {
      paper: '#F5EEF8',
      ink: '#251642',
      pink: '#CE2C7D',
      cobalt: '#0C8C96',
      sun: '#EBA834',
      kelly: '#0C8C96',
      tomato: '#CC3655',
      correct: '#0C8C96',
      present: '#EEAE36',
      absent: '#9B8FB0',
    },
    dark: {
      paper: '#150F24',
      ink: '#F5ECFA',
      pink: '#FF6CB5',
      cobalt: '#3AD4DE',
      sun: '#F7BD52',
      kelly: '#36C7D1',
      tomato: '#FF708D',
      correct: '#2CB8C2',
      present: '#F7BD52',
      absent: '#3E3359',
      shadow: '#06040C',
    },
    css: `
html.theme-vaporwave body {
  background-image: linear-gradient(180deg, hsl(var(--pink) / 0.12) 0%, transparent 45%, hsl(var(--cobalt) / 0.14) 100%);
  background-size: 100% 100%;
}
html.theme-vaporwave .home-daily,
html.theme-vaporwave .home-top-players {
  box-shadow: 4px 4px 0 hsl(var(--cobalt) / 0.85);
}
html.theme-vaporwave .home-mode-card {
  box-shadow: 4px 4px 0 hsl(var(--pink) / 0.75);
}
html.theme-vaporwave .home-mode-card:hover {
  box-shadow: 5px 5px 0 hsl(var(--cobalt));
}
html.theme-vaporwave .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink) / 0.85), 4px 4px 0 hsl(var(--cobalt) / 0.65);
}`,
  },
  {
    key: 'cyberpunk',
    boldLines: true,
    name: 'Kowloon 2099',
    // Dark-only neo-noir HUD: midnight asphalt in both modes.
    light: {
      paper: '#0C0E16',
      ink: '#EEF2FF',
      pink: '#F02E6E',
      cobalt: '#14C8E8',
      sun: '#E8D21D',
      kelly: '#1AD18E',
      tomato: '#FF5266',
      correct: '#15AD77',
      present: '#E8D21D',
      absent: '#2E334A',
      shadow: '#030408',
    },
    dark: {
      paper: '#0C0E16',
      ink: '#EEF2FF',
      pink: '#F02E6E',
      cobalt: '#14C8E8',
      sun: '#E8D21D',
      kelly: '#1AD18E',
      tomato: '#FF5266',
      correct: '#15AD77',
      present: '#E8D21D',
      absent: '#2E334A',
      shadow: '#030408',
    },
    css: `
html.theme-cyberpunk body {
  background-image: linear-gradient(hsl(var(--cobalt) / 0.045) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--cobalt) / 0.045) 1px, transparent 1px);
  background-size: 28px 28px;
}
html.theme-cyberpunk .sheet,
html.theme-cyberpunk .btn-press,
html.theme-cyberpunk .tile,
html.theme-cyberpunk .home-mode-icon {
  border-radius: 0.15rem;
}
html.theme-cyberpunk .sheet,
html.theme-cyberpunk .home-daily,
html.theme-cyberpunk .home-top-players,
html.theme-cyberpunk .home-mode-card {
  border-top: 3px solid hsl(var(--cobalt) / 0.9);
  box-shadow: 3px 3px 0 hsl(var(--pink) / 0.65);
}
html.theme-cyberpunk .home-mode-card:hover {
  border-top-color: hsl(var(--sun));
  box-shadow: 0 0 14px hsl(var(--cobalt) / 0.3), 4px 4px 0 hsl(var(--pink));
}
html.theme-cyberpunk .masthead {
  text-shadow: 2px 0 0 hsl(var(--pink) / 0.85), -2px 2px 0 hsl(var(--cobalt) / 0.75);
}`,
  },
  {
    key: 'nihon',
    name: 'Kyoto Ink',
    light: {
      paper: '#F4EFE6',
      ink: '#1B1C20',
      pink: '#254A7C',
      cobalt: '#C83828',
      sun: '#D99E2C',
      kelly: '#3B7A4A',
      tomato: '#C83828',
      correct: '#3B7A4A',
      present: '#D99E2C',
      absent: '#8F8B83',
    },
    dark: {
      paper: '#131417',
      ink: '#F2ECE2',
      pink: '#78A6E3',
      cobalt: '#F07262',
      sun: '#E8B84E',
      kelly: '#5EB070',
      tomato: '#F06E5E',
      correct: '#52A364',
      present: '#E8B84E',
      absent: '#3C3D42',
      shadow: '#050507',
    },
    css: `
html.theme-nihon .home-daily,
html.theme-nihon .home-top-players {
  border-left: 4px solid hsl(var(--cobalt));
  border-radius: 0.25rem;
}
html.theme-nihon .home-mode-card {
  border-radius: 0.25rem;
  border-left: 3px solid hsl(var(--pink));
}
html.theme-nihon .home-mode-icon {
  border-radius: 0.25rem;
}
html.theme-nihon .masthead {
  text-shadow: 2px 2px 0 hsl(var(--cobalt) / 0.45);
}`,
  },
  {
    key: 'y2k',
    name: 'Y2K Chrome',
    light: {
      paper: '#EAEFF5',
      ink: '#152033',
      pink: '#1668E8',
      cobalt: '#7B42D8',
      sun: '#EAB41A',
      kelly: '#1C9468',
      tomato: '#D03057',
      correct: '#1C9468',
      present: '#EAB41A',
      absent: '#8D99AB',
    },
    dark: {
      paper: '#11161F',
      ink: '#EBF0F7',
      pink: '#62A4FF',
      cobalt: '#B58CFF',
      sun: '#F5C83D',
      kelly: '#3CC996',
      tomato: '#F5698D',
      correct: '#32BA89',
      present: '#F5C83D',
      absent: '#384254',
      shadow: '#05070B',
    },
    css: `
html.theme-y2k .sheet,
html.theme-y2k .home-daily,
html.theme-y2k .home-top-players,
html.theme-y2k .home-mode-card {
  border-radius: 0.9rem;
  box-shadow: inset 0 1.5px 0 hsl(0 0% 100% / 0.85), 0 6px 16px hsl(var(--cobalt) / 0.14), 4px 4px 0 var(--shadow-ink);
}
html.theme-y2k .home-mode-icon {
  border-radius: 999px;
  background-image: linear-gradient(145deg, rgba(255,255,255,0.5) 0%, transparent 55%);
}
html.theme-y2k .btn-press {
  border-radius: 999px;
  background-image: linear-gradient(160deg, hsl(0 0% 100% / 0.36) 0%, transparent 46%, hsl(220 50% 20% / 0.1) 100%);
}
html.dark.theme-y2k .sheet,
html.dark.theme-y2k .home-daily,
html.dark.theme-y2k .home-top-players,
html.dark.theme-y2k .home-mode-card {
  box-shadow: inset 0 1px 0 hsl(215 65% 85% / 0.28), 0 6px 18px hsl(var(--cobalt) / 0.18), 4px 4px 0 var(--shadow-ink);
}
html.theme-y2k .masthead {
  text-shadow: 2px 2px 0 hsl(var(--cobalt) / 0.55), 0 0 16px hsl(var(--pink) / 0.28);
}`,
  },
  {
    key: 'bauhaus',
    boldLines: true,
    name: 'Weimar 1919',
    light: {
      paper: '#F4F0E4',
      ink: '#121212',
      pink: '#C92A22',
      cobalt: '#1D49A8',
      sun: '#E8B71A',
      kelly: '#1D7A4F',
      tomato: '#C92A22',
      correct: '#1D7A4F',
      present: '#E8B71A',
      absent: '#8E8B82',
    },
    dark: {
      paper: '#111111',
      ink: '#F4F0E4',
      pink: '#F25E56',
      cobalt: '#709BF2',
      sun: '#F5C938',
      kelly: '#3FB37D',
      tomato: '#F25E56',
      correct: '#36A672',
      present: '#F5C938',
      absent: '#3D3C38',
      shadow: '#000000',
    },
    css: `
html.theme-bauhaus .sheet,
html.theme-bauhaus .btn-press,
html.theme-bauhaus .tile,
html.theme-bauhaus .home-mode-icon {
  border-radius: 0.1rem;
}
html.theme-bauhaus .home-daily {
  border-top: 6px solid hsl(var(--pink));
}
html.theme-bauhaus .home-top-players {
  border-top: 6px solid hsl(var(--cobalt));
}
html.theme-bauhaus .home-mode-card {
  border-top: 4px solid hsl(var(--sun));
}
html.theme-bauhaus .masthead {
  text-shadow: 3px 3px 0 hsl(var(--cobalt) / 0.9);
}`,
  },
  {
    key: 'solarpunk',
    name: 'Glasshouse',
    light: {
      paper: '#F4F3E6',
      ink: '#162E20',
      pink: '#19824D',
      cobalt: '#BA5628',
      sun: '#E2A322',
      kelly: '#19824D',
      tomato: '#BD3C28',
      correct: '#19824D',
      present: '#E2A322',
      absent: '#8C968A',
    },
    dark: {
      paper: '#101C15',
      ink: '#F0EFE0',
      pink: '#44C480',
      cobalt: '#E8885A',
      sun: '#F0BA44',
      kelly: '#44C480',
      tomato: '#F06E58',
      correct: '#39B573',
      present: '#F0BA44',
      absent: '#33453A',
      shadow: '#040A06',
    },
    css: `
html.theme-solarpunk body {
  background-image: radial-gradient(85% 38% at 20% 0%, hsl(var(--sun) / 0.16) 0%, transparent 65%), radial-gradient(80% 42% at 85% 100%, hsl(var(--pink) / 0.14) 0%, transparent 68%);
  background-size: 100% 100%;
}
html.theme-solarpunk .home-daily,
html.theme-solarpunk .home-top-players,
html.theme-solarpunk .home-mode-card {
  border-radius: 1rem 1rem 0.45rem 0.45rem;
  box-shadow: inset 0 0 0 1.5px hsl(var(--sun) / 0.55), 4px 4px 0 var(--shadow-ink);
}
html.theme-solarpunk .home-mode-icon {
  border-radius: 999px;
}
html.theme-solarpunk .masthead {
  text-shadow: 2px 2px 0 hsl(var(--sun) / 0.65);
}`,
  },
  {
    key: 'cassette',
    name: 'Braun 1978',
    light: {
      paper: '#EAE5D9',
      ink: '#22211E',
      pink: '#D94B14',
      cobalt: '#1F6E78',
      sun: '#DF9F1E',
      kelly: '#247E46',
      tomato: '#C43226',
      correct: '#247E46',
      present: '#E2A322',
      absent: '#8E8A80',
    },
    dark: {
      paper: '#191918',
      ink: '#ECE7DC',
      pink: '#F57C44',
      cobalt: '#5ABAC6',
      sun: '#F0B93C',
      kelly: '#48B872',
      tomato: '#F06559',
      correct: '#3EA866',
      present: '#F0B93C',
      absent: '#42413D',
      shadow: '#080807',
    },
    css: `
html.theme-cassette .home-daily,
html.theme-cassette .home-top-players,
html.theme-cassette .home-mode-card {
  border-radius: 0.45rem;
  border-top: 4px solid hsl(var(--pink));
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.42), 3px 3px 0 var(--shadow-ink);
}
html.theme-cassette .home-mode-icon {
  border-radius: 999px;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.4), 2px 2px 0 var(--shadow-ink);
}
html.theme-cassette .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink) / 0.55);
}`,
  },
  // ── Seasonal & Holiday Event Worlds ──────────────────────────────────────
  {
    key: 'christmas',
    name: 'North Pole Press',
    light: {
      paper: '#FBF7EE',
      raised: '#FFFDF8',
      sunk: '#EFE6D5',
      ink: '#1A2B20',
      pink: '#B81D24',
      cobalt: '#146B3A',
      sun: '#E6A817',
      kelly: '#146B3A',
      tomato: '#B81D24',
      correct: '#146B3A',
      present: '#E6A817',
      absent: '#7C877E',
      shadow: '#17281C',
    },
    dark: {
      paper: '#0E1B16',
      raised: '#152720',
      sunk: '#09120E',
      ink: '#FAF3E4',
      pink: '#FF6B6B',
      cobalt: '#4AD988',
      sun: '#F7C948',
      kelly: '#3ED17D',
      tomato: '#FF6B6B',
      correct: '#34BF70',
      present: '#F7C948',
      absent: '#334A40',
      shadow: '#040A07',
    },
    css: `
html.theme-christmas body {
  background-image:
    radial-gradient(circle at 12% 14%, rgba(255, 255, 255, 0.7) 0 2px, transparent 3px),
    radial-gradient(circle at 82% 24%, rgba(230, 168, 23, 0.25) 0 2.5px, transparent 4px),
    radial-gradient(circle at 46% 78%, rgba(184, 29, 36, 0.1) 0 40%, transparent 70%),
    radial-gradient(90% 42% at 50% 0%, hsl(146 68% 28% / 0.12) 0%, transparent 65%);
  background-size: 90px 90px, 120px 120px, 100% 100%, 100% 100%;
}
html.dark.theme-christmas body {
  background-image:
    radial-gradient(circle at 15% 18%, rgba(255, 250, 235, 0.35) 0 1.6px, transparent 2.6px),
    radial-gradient(circle at 75% 32%, rgba(247, 201, 72, 0.38) 0 1.8px, transparent 3px),
    radial-gradient(85% 45% at 50% 0%, rgba(184, 29, 36, 0.2) 0%, transparent 65%),
    radial-gradient(80% 45% at 85% 95%, rgba(20, 107, 58, 0.24) 0%, transparent 65%);
  background-size: 84px 84px, 110px 110px, 100% 100%, 100% 100%;
}
html.theme-christmas .home-daily,
html.theme-christmas .home-top-players,
html.theme-christmas .home-mode-card {
  border-radius: 0.7rem;
  box-shadow:
    inset 0 4px 0 #B81D24,
    inset 0 6px 0 #E6A817,
    3px 3px 0 var(--shadow-ink);
}
html.theme-christmas .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 7px;
  z-index: 2;
  pointer-events: none;
  background: repeating-linear-gradient(-45deg, #C62828 0 8px, #FFFDF8 8px 16px, #146B3A 16px 24px, #FFFDF8 24px 32px);
  border-bottom: 1.5px solid hsl(var(--ink) / 0.55);
}
html.theme-christmas .home-mode-card:hover {
  box-shadow:
    inset 0 0 0 1.5px #E6A817,
    0 0 18px rgba(230, 168, 23, 0.35),
    5px 5px 0 var(--shadow-ink);
}
html.theme-christmas .home-mode-icon {
  border-radius: 999px;
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.6), 0 0 0 2px #E6A817, 2px 2px 0 var(--shadow-ink);
}
html.theme-christmas .masthead {
  text-shadow: 2px 2px 0 #B81D24, 4px 4px 0 rgba(230, 168, 23, 0.55);
}`,
  },
  {
    key: 'halloween',
    name: 'Midnight Haunt',
    light: {
      paper: '#F7F1E6',
      raised: '#FDF9F2',
      sunk: '#E8DEC9',
      ink: '#1C1226',
      pink: '#B84600',
      cobalt: '#6B21A8',
      sun: '#E59500',
      kelly: '#247A3C',
      tomato: '#B84600',
      correct: '#247A3C',
      present: '#E59500',
      absent: '#8A7F94',
      shadow: '#170D21',
    },
    dark: {
      paper: '#120C1A',
      raised: '#1C1329',
      sunk: '#0A0610',
      ink: '#F7ECDC',
      pink: '#FF8A2B',
      cobalt: '#C084FC',
      sun: '#FBBF24',
      kelly: '#6EE768',
      tomato: '#FF6B4A',
      correct: '#2EB854',
      present: '#FBBF24',
      absent: '#3A2E4B',
      shadow: '#050208',
    },
    css: `
html.theme-halloween body {
  background-image:
    radial-gradient(65% 38% at 86% 6%, rgba(255, 138, 43, 0.2) 0%, transparent 62%),
    radial-gradient(75% 40% at 12% 92%, rgba(114, 9, 183, 0.22) 0%, transparent 65%);
  background-size: 100% 100%;
}
html.dark.theme-halloween body {
  background-image:
    radial-gradient(48% 34% at 84% 8%, rgba(255, 138, 43, 0.22) 0%, transparent 60%),
    radial-gradient(75% 44% at 14% 90%, rgba(168, 85, 247, 0.2) 0%, transparent 65%),
    radial-gradient(circle at 22% 18%, rgba(251, 191, 36, 0.22) 0 1.5px, transparent 2.5px);
  background-size: 100% 100%, 100% 100%, 110px 110px;
}
html.theme-halloween .home-daily,
html.theme-halloween .home-top-players,
html.theme-halloween .home-mode-card {
  border-radius: 0.55rem;
  box-shadow:
    inset 0 0 0 1.5px hsl(var(--cobalt) / 0.35),
    4px 4px 0 var(--shadow-ink);
}
html.theme-halloween .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background:
    radial-gradient(circle at 100% 0%, transparent 0 14px, hsl(var(--cobalt) / 0.2) 14.5px 15.5px, transparent 16px 26px, hsl(var(--cobalt) / 0.16) 26.5px 27.5px, transparent 28px),
    linear-gradient(180deg, hsl(var(--pink) / 0.12) 0%, transparent 28%);
}
html.theme-halloween .home-mode-card:hover {
  border-color: hsl(var(--pink));
  box-shadow:
    0 0 20px hsl(var(--pink) / 0.38),
    5px 5px 0 var(--shadow-ink);
}
html.theme-halloween .home-mode-icon {
  box-shadow: 0 0 12px hsl(var(--pink) / 0.28), 2px 2px 0 var(--shadow-ink);
}
html.theme-halloween .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink)), 4px 4px 0 hsl(var(--cobalt) / 0.7);
}`,
  },
  {
    key: 'summer',
    name: 'Solstice Beach Club',
    light: {
      paper: '#FFF8EB',
      raised: '#FFFDFA',
      sunk: '#F6E8CC',
      ink: '#102C42',
      pink: '#C94418',
      cobalt: '#0072A8',
      sun: '#F2B418',
      kelly: '#12855C',
      tomato: '#C94418',
      correct: '#12855C',
      present: '#F2B418',
      absent: '#8C9BA6',
      shadow: '#0E293D',
    },
    dark: {
      paper: '#0B1D2B',
      raised: '#122B3E',
      sunk: '#07141F',
      ink: '#FFF6E5',
      pink: '#FF8652',
      cobalt: '#46CCF5',
      sun: '#FAD046',
      kelly: '#3CD19B',
      tomato: '#FF7552',
      correct: '#32C28E',
      present: '#FAD046',
      absent: '#2E4A5E',
      shadow: '#030B12',
    },
    css: `
html.theme-summer body {
  background-image:
    radial-gradient(85% 42% at 85% 4%, rgba(242, 180, 24, 0.22) 0%, transparent 65%),
    radial-gradient(90% 45% at 15% 96%, rgba(0, 136, 194, 0.16) 0%, transparent 65%);
}
html.theme-summer .home-daily,
html.theme-summer .home-top-players,
html.theme-summer .home-mode-card {
  border-radius: 0.85rem;
  border-top: 6px solid hsl(var(--cobalt));
  box-shadow: 3px 3px 0 var(--shadow-ink);
}
html.theme-summer .home-mode-icon {
  border-radius: 999px;
}
html.theme-summer .masthead {
  text-shadow: 2px 2px 0 hsl(var(--sun)), 4px 4px 0 hsl(var(--cobalt) / 0.45);
}`,
  },
  {
    key: 'pascha',
    name: 'Greek Pascha',
    light: {
      paper: '#F7FAFE',
      raised: '#FFFFFF',
      sunk: '#E5EEF8',
      ink: '#0F2547',
      pink: '#B81E28',
      cobalt: '#0B5ED7',
      sun: '#DFA41A',
      kelly: '#1E7E4C',
      tomato: '#B81E28',
      correct: '#1E7E4C',
      present: '#DFA41A',
      absent: '#7E90A6',
      shadow: '#0D2140',
    },
    dark: {
      paper: '#0B1628',
      raised: '#13233D',
      sunk: '#070F1C',
      ink: '#F4F8FF',
      pink: '#FF6B73',
      cobalt: '#66AEFF',
      sun: '#F5C742',
      kelly: '#4CD188',
      tomato: '#FF6B73',
      correct: '#3EC27B',
      present: '#F5C742',
      absent: '#304361',
      shadow: '#030812',
    },
    css: `
html.theme-pascha body {
  background-image:
    radial-gradient(90% 38% at 50% 0%, hsl(216 90% 48% / 0.16) 0%, transparent 65%),
    radial-gradient(70% 40% at 88% 92%, hsl(42 82% 52% / 0.14) 0%, transparent 65%);
}
html.theme-pascha .home-daily,
html.theme-pascha .home-top-players,
html.theme-pascha .home-mode-card {
  border-radius: 0.75rem 0.75rem 0.35rem 0.35rem;
  border-top: 5px solid hsl(var(--cobalt));
  box-shadow: inset 0 2px 0 hsl(var(--sun) / 0.65), 3px 3px 0 var(--shadow-ink);
}
html.theme-pascha .masthead {
  text-shadow: 2px 2px 0 hsl(var(--cobalt) / 0.45), 4px 4px 0 hsl(var(--pink) / 0.35);
}`,
  },
  {
    key: 'apokries',
    name: 'Apokries Carnival',
    light: {
      paper: '#FCF7F0',
      raised: '#FFFDF9',
      sunk: '#F0E4D8',
      ink: '#241438',
      pink: '#B81D66',
      cobalt: '#6B21A8',
      sun: '#E89B0C',
      kelly: '#12825A',
      tomato: '#C83B1E',
      correct: '#12825A',
      present: '#E89B0C',
      absent: '#857894',
      shadow: '#211033',
    },
    dark: {
      paper: '#170E24',
      raised: '#221636',
      sunk: '#0F0818',
      ink: '#FAF2FF',
      pink: '#FF6BB5',
      cobalt: '#C084FC',
      sun: '#FACC15',
      kelly: '#3ED69E',
      tomato: '#FF7B54',
      correct: '#34C790',
      present: '#FACC15',
      absent: '#433359',
      shadow: '#07030D',
    },
    css: `
html.theme-apokries body {
  background-image:
    radial-gradient(circle at 14% 18%, hsl(var(--sun) / 0.28) 0 3px, transparent 4px),
    radial-gradient(circle at 82% 24%, hsl(var(--pink) / 0.24) 0 3px, transparent 4px),
    radial-gradient(85% 42% at 50% 0%, hsl(var(--cobalt) / 0.14) 0%, transparent 65%);
  background-size: 96px 96px, 116px 116px, 100% 100%;
}
html.theme-apokries .home-daily,
html.theme-apokries .home-top-players,
html.theme-apokries .home-mode-card {
  border-radius: 0.7rem;
  box-shadow: inset 0 3px 0 hsl(var(--sun)), 3px 3px 0 hsl(var(--cobalt));
}
html.theme-apokries .masthead {
  text-shadow: 2px 2px 0 hsl(var(--sun)), 4px 4px 0 hsl(var(--pink) / 0.55);
}`,
  },
  {
    key: 'muertos',
    name: 'Día de los Muertos',
    light: {
      paper: '#FCF6EE',
      raised: '#FFFBF5',
      sunk: '#F0E3D1',
      ink: '#211230',
      pink: '#B01686',
      cobalt: '#0B7A8C',
      sun: '#E87A14',
      kelly: '#188058',
      tomato: '#C83424',
      correct: '#188058',
      present: '#E87A14',
      absent: '#85778F',
      shadow: '#1C0E2B',
    },
    dark: {
      paper: '#140C21',
      raised: '#1F1333',
      sunk: '#0C0715',
      ink: '#FDF4E6',
      pink: '#FF66CC',
      cobalt: '#3ED8EB',
      sun: '#FF9E2C',
      kelly: '#42D499',
      tomato: '#FF6B57',
      correct: '#22A875',
      present: '#FFB53D',
      absent: '#3F3054',
      shadow: '#06030C',
    },
    css: `
html.theme-muertos body {
  background-image:
    radial-gradient(85% 40% at 18% 8%, rgba(232, 122, 20, 0.2) 0%, transparent 62%),
    radial-gradient(80% 42% at 84% 92%, rgba(176, 22, 134, 0.2) 0%, transparent 64%);
}
html.theme-muertos .home-daily,
html.theme-muertos .home-top-players,
html.theme-muertos .home-mode-card {
  border-radius: 0.65rem;
  box-shadow:
    inset 0 0 0 2px hsl(var(--sun) / 0.55),
    4px 4px 0 hsl(var(--pink));
}
html.theme-muertos .masthead {
  text-shadow: 2px 2px 0 hsl(var(--sun)), 4px 4px 0 hsl(var(--pink) / 0.65);
}`,
  },
  {
    key: 'vivamexico',
    name: 'Viva México',
    light: {
      paper: '#FBF7EE',
      raised: '#FFFDF8',
      sunk: '#EFE5D1',
      ink: '#17291E',
      pink: '#BF1D24',
      cobalt: '#0C7540',
      sun: '#E09A14',
      kelly: '#0C7540',
      tomato: '#BF1D24',
      correct: '#0C7540',
      present: '#E09A14',
      absent: '#7C877E',
      shadow: '#132419',
    },
    dark: {
      paper: '#0E1C15',
      raised: '#162B20',
      sunk: '#09130E',
      ink: '#FBF4E4',
      pink: '#FF6B70',
      cobalt: '#42D987',
      sun: '#F5C43D',
      kelly: '#42D987',
      tomato: '#FF6B70',
      correct: '#28AE66',
      present: '#F5C43D',
      absent: '#324A3E',
      shadow: '#040A07',
    },
    css: `
html.theme-vivamexico body {
  background-image:
    linear-gradient(180deg, rgba(12, 117, 64, 0.14) 0%, transparent 26%),
    radial-gradient(80% 40% at 88% 92%, rgba(191, 29, 36, 0.14) 0%, transparent 64%);
}
html.theme-vivamexico .home-daily,
html.theme-vivamexico .home-top-players,
html.theme-vivamexico .home-mode-card {
  border-radius: 0.6rem;
  box-shadow: 3px 3px 0 var(--shadow-ink);
}
html.theme-vivamexico .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 6px;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(90deg, #0C7540 0 33.3%, #FFFDF8 33.3% 66.6%, #BF1D24 66.6% 100%);
  border-bottom: 1.5px solid hsl(var(--ink) / 0.5);
}
html.theme-vivamexico .masthead {
  text-shadow: 2px 2px 0 #0C7540, 4px 4px 0 #BF1D24;
}`,
  },
  {
    key: 'americana',
    name: 'Star-Spangled Kitsch',
    light: {
      paper: '#FFF8F0',
      raised: '#FFFFFF',
      sunk: '#EFE7DC',
      ink: '#101F47',
      pink: '#C41825',
      cobalt: '#1242A8',
      sun: '#EAB308',
      kelly: '#157F52',
      tomato: '#C41825',
      correct: '#157F52',
      present: '#EAB308',
      absent: '#78849B',
      shadow: '#0C1736',
    },
    dark: {
      paper: '#0B132B',
      raised: '#132042',
      sunk: '#070C1C',
      ink: '#FFF8EE',
      pink: '#FF5C6C',
      cobalt: '#66A8FF',
      sun: '#FACC15',
      kelly: '#3ED693',
      tomato: '#FF5C6C',
      correct: '#34C484',
      present: '#FACC15',
      absent: '#304063',
      shadow: '#03060F',
    },
    css: `
html.theme-americana body {
  background-image:
    radial-gradient(circle at 18% 12%, rgba(234, 179, 8, 0.22) 0 3px, transparent 4px),
    radial-gradient(85% 42% at 15% 6%, rgba(18, 66, 168, 0.16) 0%, transparent 62%),
    radial-gradient(80% 42% at 88% 92%, rgba(196, 24, 37, 0.16) 0%, transparent 62%);
  background-size: 92px 92px, 100% 100%, 100% 100%;
}
html.theme-americana .home-daily,
html.theme-americana .home-top-players,
html.theme-americana .home-mode-card {
  border-radius: 0.75rem;
  box-shadow:
    inset 0 0 0 2px rgba(255, 255, 255, 0.72),
    3px 3px 0 #C41825,
    6px 6px 0 #1242A8;
}
html.dark.theme-americana .home-daily,
html.dark.theme-americana .home-top-players,
html.dark.theme-americana .home-mode-card {
  box-shadow:
    inset 0 0 0 1.5px rgba(102, 168, 255, 0.4),
    3px 3px 0 #FF5C6C,
    6px 6px 0 #1E4FBF;
}
html.theme-americana .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 7px;
  z-index: 2;
  pointer-events: none;
  background: repeating-linear-gradient(90deg, #1242A8 0 12px, #FFFFFF 12px 18px, #C41825 18px 30px, #FFFFFF 30px 36px);
  border-bottom: 1.5px solid hsl(var(--ink) / 0.55);
}
html.theme-americana .masthead {
  text-shadow: 2px 2px 0 #C41825, 4px 4px 0 #1242A8;
}`,
  },
  {
    key: 'newyear',
    name: 'Midnight Countdown',
    light: {
      paper: '#F9F6EE',
      raised: '#FFFDF8',
      sunk: '#ECE5D4',
      ink: '#171C36',
      pink: '#8A6105',
      cobalt: '#2B3E8C',
      sun: '#DFA616',
      kelly: '#187E56',
      tomato: '#C0362C',
      correct: '#187E56',
      present: '#DFA616',
      absent: '#7C8296',
      shadow: '#111529',
    },
    dark: {
      paper: '#0C0F1D',
      raised: '#151A30',
      sunk: '#070912',
      ink: '#FAF3DF',
      pink: '#F5C842',
      cobalt: '#7EA2FF',
      sun: '#F7D259',
      kelly: '#45D49B',
      tomato: '#FF7066',
      correct: '#39C28B',
      present: '#F7D259',
      absent: '#323A54',
      shadow: '#03040A',
    },
    css: `
html.theme-newyear body {
  background-image:
    radial-gradient(circle at 20% 16%, hsl(var(--sun) / 0.35) 0 1.8px, transparent 3px),
    radial-gradient(circle at 78% 28%, hsl(var(--sun) / 0.28) 0 2.2px, transparent 3.4px),
    radial-gradient(90% 42% at 50% 0%, hsl(var(--sun) / 0.14) 0%, transparent 65%);
  background-size: 90px 90px, 128px 128px, 100% 100%;
}
html.theme-newyear .home-daily,
html.theme-newyear .home-top-players,
html.theme-newyear .home-mode-card {
  border-radius: 0.4rem;
  box-shadow: inset 0 0 0 1.5px hsl(var(--sun) / 0.55), 3px 3px 0 var(--shadow-ink);
}
html.theme-newyear .masthead {
  text-shadow: 0 2px 14px hsl(var(--sun) / 0.45), 2px 2px 0 hsl(var(--cobalt) / 0.5);
}`,
  },
  {
    key: 'valentine',
    name: 'Sweetheart Press',
    light: {
      paper: '#FFF5F8',
      raised: '#FFFCFD',
      sunk: '#F7E2E9',
      ink: '#361322',
      pink: '#BD1E59',
      cobalt: '#8C2D7B',
      sun: '#E59A18',
      kelly: '#1B8258',
      tomato: '#C42838',
      correct: '#1B8258',
      present: '#E59A18',
      absent: '#997E8A',
      shadow: '#300F1D',
    },
    dark: {
      paper: '#1E0D15',
      raised: '#2C1420',
      sunk: '#14080E',
      ink: '#FFF0F5',
      pink: '#FF75A8',
      cobalt: '#E08CF0',
      sun: '#F7C448',
      kelly: '#48D49B',
      tomato: '#FF6B78',
      correct: '#2BB07B',
      present: '#F7C448',
      absent: '#4F3340',
      shadow: '#0A0307',
    },
    css: `
html.theme-valentine body {
  background-image:
    radial-gradient(85% 42% at 24% 6%, hsl(var(--pink) / 0.14) 0%, transparent 65%),
    radial-gradient(85% 42% at 80% 94%, hsl(var(--cobalt) / 0.12) 0%, transparent 65%);
}
html.theme-valentine .home-daily,
html.theme-valentine .home-top-players,
html.theme-valentine .home-mode-card {
  border-radius: 1rem;
  box-shadow: inset 0 0 0 2px hsl(var(--pink) / 0.26), 3px 3px 0 hsl(var(--pink));
}
html.theme-valentine .home-mode-icon {
  border-radius: 999px;
}
html.theme-valentine .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink) / 0.5);
}`,
  },
  {
    key: 'lunar',
    name: 'Lantern Festival',
    light: {
      paper: '#FDF6EB',
      raised: '#FFFBF3',
      sunk: '#F2E3CB',
      ink: '#2C1210',
      pink: '#B81C22',
      cobalt: '#9A6B08',
      sun: '#E5A214',
      kelly: '#187D4C',
      tomato: '#B81C22',
      correct: '#187D4C',
      present: '#E5A214',
      absent: '#8C7A72',
      shadow: '#260E0C',
    },
    dark: {
      paper: '#1C0B0B',
      raised: '#2B1212',
      sunk: '#120606',
      ink: '#FDF2DC',
      pink: '#FF6B6B',
      cobalt: '#F5C442',
      sun: '#FAD046',
      kelly: '#45D18D',
      tomato: '#FF6B6B',
      correct: '#39C27F',
      present: '#FAD046',
      absent: '#4F3030',
      shadow: '#090202',
    },
    css: `
html.theme-lunar body {
  background-image:
    radial-gradient(80% 38% at 50% 0%, rgba(184, 28, 34, 0.16) 0%, transparent 65%),
    radial-gradient(70% 40% at 85% 92%, rgba(229, 162, 20, 0.16) 0%, transparent 65%);
}
html.theme-lunar .home-daily,
html.theme-lunar .home-top-players,
html.theme-lunar .home-mode-card {
  border-radius: 0.45rem;
  box-shadow: inset 0 0 0 2px #E5A214, 3px 3px 0 #B81C22;
}
html.theme-lunar .masthead {
  text-shadow: 2px 2px 0 #B81C22, 4px 4px 0 rgba(229, 162, 20, 0.55);
}`,
  },
  {
    key: 'spring',
    name: 'Spring Equinox',
    light: {
      paper: '#F6FBF4',
      raised: '#FDFFFC',
      sunk: '#E5F2E1',
      ink: '#1A2E22',
      pink: '#B83B68',
      cobalt: '#227C54',
      sun: '#E5A818',
      kelly: '#227C54',
      tomato: '#C84232',
      correct: '#227C54',
      present: '#E5A818',
      absent: '#7E9486',
      shadow: '#16291E',
    },
    dark: {
      paper: '#0E1C15',
      raised: '#162A20',
      sunk: '#09120D',
      ink: '#F2FAF2',
      pink: '#FF85B3',
      cobalt: '#52D998',
      sun: '#F7CC48',
      kelly: '#52D998',
      tomato: '#FF786B',
      correct: '#42C788',
      present: '#F7CC48',
      absent: '#324A3E',
      shadow: '#040A06',
    },
    css: `
html.theme-spring body {
  background-image:
    radial-gradient(85% 42% at 20% 8%, rgba(255, 133, 179, 0.16) 0%, transparent 64%),
    radial-gradient(85% 42% at 84% 92%, rgba(82, 217, 152, 0.16) 0%, transparent 64%);
}
html.theme-spring .home-daily,
html.theme-spring .home-top-players,
html.theme-spring .home-mode-card {
  border-radius: 0.9rem;
  box-shadow: inset 0 1.5px 0 rgba(255, 255, 255, 0.72), 3px 3px 0 hsl(var(--kelly) / 0.85);
}
html.theme-spring .home-mode-icon {
  border-radius: 999px;
}
html.theme-spring .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink) / 0.45);
}`,
  },
  // ── Minecraft / Voxel Craft UI World ─────────────────────────────────────
  {
    key: 'minecraft',
    boldLines: true,
    name: 'Voxel Craft',
    light: {
      paper: '#C6C6C6',
      raised: '#DCDCDC',
      sunk: '#A8A8A8',
      ink: '#1A1A1A',
      pink: '#2E7D22',
      cobalt: '#127082',
      sun: '#DDA210',
      kelly: '#2E7D22',
      tomato: '#B82820',
      correct: '#2E7D22',
      present: '#DDA210',
      absent: '#7C7C7C',
      shadow: '#1A1A1A',
    },
    dark: {
      paper: '#1B1C22',
      raised: '#272932',
      sunk: '#121318',
      ink: '#F2F4F8',
      pink: '#4CE080',
      cobalt: '#4CE0F5',
      sun: '#F7C948',
      kelly: '#4CE080',
      tomato: '#FF645A',
      correct: '#34BF64',
      present: '#F7C948',
      absent: '#454854',
      shadow: '#08090C',
    },
    css: `
html.theme-minecraft body {
  background-color: hsl(var(--paper));
  /* Classic Minecraft Java menu backdrop: subtle pixel dirt/stone panorama atmosphere */
  background-image:
    linear-gradient(180deg, rgba(110, 168, 255, 0.2) 0%, rgba(242, 140, 62, 0.16) 46%, rgba(44, 82, 28, 0.18) 100%),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Crect width='8' height='8' fill='none'/%3E%3Crect x='0' y='0' width='1' height='1' fill='rgba(0,0,0,0.035)'/%3E%3Crect x='4' y='3' width='2' height='1' fill='rgba(0,0,0,0.035)'/%3E%3Crect x='2' y='6' width='1' height='1' fill='rgba(255,255,255,0.04)'/%3E%3C/svg%3E");
  background-size: 100% 100%, 32px 32px;
  image-rendering: pixelated;
}
html.dark.theme-minecraft body {
  background-image:
    linear-gradient(180deg, rgba(24, 34, 62, 0.5) 0%, rgba(168, 86, 36, 0.16) 52%, rgba(22, 34, 20, 0.45) 100%),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Crect width='8' height='8' fill='none'/%3E%3Crect x='0' y='0' width='1' height='1' fill='rgba(255,255,255,0.03)'/%3E%3Crect x='4' y='3' width='2' height='1' fill='rgba(0,0,0,0.12)'/%3E%3C/svg%3E");
  background-size: 100% 100%, 32px 32px;
}
html.theme-minecraft .sheet,
html.theme-minecraft .btn-press,
html.theme-minecraft .tile,
html.theme-minecraft .key,
html.theme-minecraft .home-daily,
html.theme-minecraft .home-top-players,
html.theme-minecraft .home-mode-card,
html.theme-minecraft .home-mode-icon,
html.theme-minecraft .home-banner {
  border-radius: 0 !important;
}
html.theme-minecraft .sheet,
html.theme-minecraft .home-daily,
html.theme-minecraft .home-top-players {
  border: 2px solid #000000;
  box-shadow:
    inset 3px 3px 0 #FFFFFF,
    inset -3px -3px 0 #555555,
    3px 3px 0 rgba(0, 0, 0, 0.45);
}
html.dark.theme-minecraft .sheet,
html.dark.theme-minecraft .home-daily,
html.dark.theme-minecraft .home-top-players {
  border: 2px solid #000000;
  box-shadow:
    inset 2px 2px 0 rgba(255, 255, 255, 0.16),
    inset -3px -3px 0 rgba(0, 0, 0, 0.65),
    3px 3px 0 #000000;
}
/* Exact Minecraft Java Edition stone button style on every homepage game button */
html.theme-minecraft .home-mode-card {
  border: 2px solid #000000;
  background-color: #747474;
  color: #FFFFFF;
  text-shadow: 2px 2px 0 #3F3F3F;
  box-shadow:
    inset 2px 2px 0 rgba(255, 255, 255, 0.36),
    inset -2px -3px 0 rgba(0, 0, 0, 0.42);
}
html.theme-minecraft .home-mode-card .home-mode-body {
  color: #E6E6E6;
  text-shadow: 1.5px 1.5px 0 #383838;
}
html.theme-minecraft .home-mode-card::before {
  background: none !important;
}
html.theme-minecraft .home-mode-card:hover {
  transform: none;
  background-color: #7E88B8;
  color: #FFFFA0;
  border-color: #FFFFFF;
  box-shadow:
    inset 2px 2px 0 rgba(255, 255, 255, 0.44),
    inset -2px -3px 0 rgba(0, 0, 0, 0.38),
    0 0 0 2px #000000;
}
html.theme-minecraft .home-mode-card:hover .home-mode-body {
  color: #FFFFC8;
}
html.theme-minecraft .home-mode-card:active {
  transform: translateY(1px);
  box-shadow: inset 2px 2px 0 rgba(0, 0, 0, 0.48), inset -2px -2px 0 rgba(255, 255, 255, 0.2);
}
/* Recessed Minecraft hotbar / inventory slot square for the mode icon */
html.theme-minecraft .home-mode-icon {
  border: 2px solid #000000;
  box-shadow: inset 2px 2px 0 rgba(255, 255, 255, 0.38), inset -2px -2px 0 rgba(0, 0, 0, 0.42);
}
/* Exact Minecraft Java Edition menu buttons ("Singleplayer", "Multiplayer", "Options...") */
html.theme-minecraft .btn-press {
  border: 2px solid #000000;
  background-color: #747474;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8' shape-rendering='crispEdges'%3E%3Crect width='8' height='8' fill='none'/%3E%3Crect x='0' y='1' width='3' height='1' fill='rgba(255,255,255,0.08)'/%3E%3Crect x='4' y='3' width='3' height='1' fill='rgba(0,0,0,0.1)'/%3E%3Crect x='1' y='6' width='4' height='1' fill='rgba(255,255,255,0.06)'/%3E%3C/svg%3E");
  background-size: 32px 32px;
  color: #FFFFFF;
  text-shadow: 2px 2px 0 #3F3F3F;
  box-shadow:
    inset 2px 2px 0 rgba(255, 255, 255, 0.36),
    inset -2px -3px 0 rgba(0, 0, 0, 0.42);
  letter-spacing: 0.02em;
}
html.theme-minecraft .btn-press:hover:not(:disabled) {
  background-color: #7E88B8;
  color: #FFFFA0;
  border-color: #FFFFFF;
  box-shadow:
    inset 2px 2px 0 rgba(255, 255, 255, 0.42),
    inset -2px -3px 0 rgba(0, 0, 0, 0.36),
    0 0 0 2px #000000;
}
html.theme-minecraft .btn-press:active:not(:disabled),
html.theme-minecraft .btn-press[data-pressed='true'] {
  box-shadow: inset 2px 2px 0 rgba(0, 0, 0, 0.48), inset -2px -2px 0 rgba(255, 255, 255, 0.22);
}
/* Iconic 3D blocky stone MINECRAFT masthead + yellow splash text kickers */
html.theme-minecraft .masthead {
  color: #D6D6D6;
  letter-spacing: 0.04em;
  -webkit-text-stroke: 2px #000000;
  paint-order: stroke fill;
  text-shadow:
    0 3px 0 #5C5C5C,
    0 6px 0 #262626,
    3px 6px 0 #000000;
}
html.theme-minecraft .kicker {
  color: #FFFF00 !important;
  text-shadow: 2px 2px 0 #3F3F00;
}`,
  },
  // ── Cat Café World ───────────────────────────────────────────────────────
  {
    key: 'cat',
    name: 'Cat Café',
    light: {
      paper: '#FFF7F0',
      raised: '#FFFDFA',
      sunk: '#F4E4D8',
      ink: '#2B1D24',
      pink: '#BD2E64',
      cobalt: '#B8541A',
      sun: '#E8A317',
      kelly: '#1D8054',
      tomato: '#C4382A',
      correct: '#1D8054',
      present: '#E8A317',
      absent: '#8C8088',
      shadow: '#26171F',
    },
    dark: {
      paper: '#18121B',
      raised: '#241B29',
      sunk: '#100C13',
      ink: '#FAF0EA',
      pink: '#FF7EB3',
      cobalt: '#F79D5C',
      sun: '#F7C448',
      kelly: '#4CD495',
      tomato: '#FF7066',
      correct: '#30B578',
      present: '#F7C448',
      absent: '#433A4A',
      shadow: '#08050A',
    },
    css: `
html.theme-cat body {
  background-image:
    radial-gradient(85% 42% at 18% 6%, hsl(var(--pink) / 0.14) 0%, transparent 64%),
    radial-gradient(85% 42% at 84% 94%, hsl(var(--cobalt) / 0.13) 0%, transparent 64%);
}
html.theme-cat .home-daily,
html.theme-cat .home-top-players,
html.theme-cat .home-mode-card {
  border-radius: 1.05rem;
  box-shadow:
    inset 0 1.5px 0 rgba(255, 255, 255, 0.72),
    3px 3px 0 var(--shadow-ink);
}
html.dark.theme-cat .home-daily,
html.dark.theme-cat .home-top-players,
html.dark.theme-cat .home-mode-card {
  box-shadow:
    inset 0 1px 0 rgba(255, 190, 220, 0.22),
    3px 3px 0 var(--shadow-ink);
}
html.theme-cat .home-mode-icon {
  border-radius: 999px;
}
html.theme-cat .masthead {
  text-shadow: 2px 2px 0 hsl(var(--pink) / 0.48), 4px 4px 0 hsl(var(--sun) / 0.42);
}`,
  },
  // ── Alito el Macho: Sonoran Desert Cactus & Sierra Madre Sunset ──────────
  {
    key: 'alitomacho',
    name: 'Alito el Macho',
    light: {
      paper: '#FBF2E3',
      raised: '#FFFBF3',
      sunk: '#EFE0C6',
      ink: '#261710',
      pink: '#BF225B',
      cobalt: '#0D756D',
      sun: '#E69B14',
      kelly: '#1E7D46',
      tomato: '#C43B24',
      correct: '#1E7D46',
      present: '#E69B14',
      absent: '#8C7A6B',
      shadow: '#24140D',
    },
    dark: {
      paper: '#14101D',
      raised: '#1F182D',
      sunk: '#0C0914',
      ink: '#FBF2E2',
      pink: '#FF6B9C',
      cobalt: '#46D6C8',
      sun: '#F7C440',
      kelly: '#3EC978',
      tomato: '#FF7058',
      correct: '#2EB369',
      present: '#F7C440',
      absent: '#433852',
      shadow: '#06040A',
    },
    css: `
html.theme-alitomacho body {
  background-color: hsl(var(--paper));
  background-image:
    radial-gradient(95% 48% at 50% 0%, rgba(242, 166, 64, 0.28) 0%, rgba(214, 92, 98, 0.14) 44%, transparent 74%),
    radial-gradient(85% 42% at 12% 94%, rgba(30, 125, 70, 0.14) 0%, transparent 62%),
    radial-gradient(85% 42% at 88% 94%, rgba(191, 34, 91, 0.13) 0%, transparent 62%);
  background-size: 100% 100%;
  background-attachment: fixed;
}
html.dark.theme-alitomacho body {
  background-image:
    radial-gradient(95% 52% at 50% 6%, rgba(88, 56, 138, 0.36) 0%, rgba(186, 68, 92, 0.16) 46%, transparent 76%),
    radial-gradient(85% 40% at 15% 96%, rgba(46, 179, 105, 0.14) 0%, transparent 64%),
    radial-gradient(85% 40% at 85% 96%, rgba(255, 107, 156, 0.14) 0%, transparent 64%);
  background-size: 100% 100%;
  background-attachment: fixed;
}
html.theme-alitomacho .sheet,
html.theme-alitomacho .home-daily,
html.theme-alitomacho .home-top-players,
html.theme-alitomacho .home-mode-card {
  border-radius: 0.8rem;
  box-shadow:
    inset 0 1.5px 0 rgba(255, 251, 240, 0.82),
    inset 0 0 0 1.5px rgba(230, 155, 20, 0.22),
    3px 3px 0 var(--shadow-ink);
}
html.dark.theme-alitomacho .sheet,
html.dark.theme-alitomacho .home-daily,
html.dark.theme-alitomacho .home-top-players,
html.dark.theme-alitomacho .home-mode-card {
  border-color: rgba(247, 196, 64, 0.44);
  box-shadow:
    inset 0 1px 0 rgba(255, 224, 158, 0.2),
    inset 0 0 0 1px rgba(255, 107, 156, 0.2),
    3px 3px 0 var(--shadow-ink);
}
html.theme-alitomacho .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 6px;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(90deg, #1E7D46 0 22%, #E69B14 22% 44%, #BF225B 44% 72%, #0D756D 72% 100%);
  border-bottom: 1.5px solid hsl(var(--ink) / 0.45);
}
html.theme-alitomacho .home-mode-icon {
  border-radius: 0.75rem;
}
html.theme-alitomacho .masthead {
  text-shadow: 2px 2px 0 hsl(var(--sun) / 0.7), 4px 4px 0 hsl(var(--pink) / 0.42);
}`,
  },
  // ── Alito el Mago (Secret): Psychedelic Alebrije Sonoran Desert Mirage ───
  {
    key: 'alitomago',
    name: 'Alito el Mago',
    light: {
      paper: '#FDF0F8',
      raised: '#FFF8FD',
      sunk: '#F2D8EC',
      ink: '#1E0C33',
      pink: '#C41078',
      cobalt: '#087A8C',
      sun: '#E58E0B',
      kelly: '#0E8558',
      tomato: '#D42A3F',
      correct: '#0E8558',
      present: '#E58E0B',
      absent: '#927EA8',
      shadow: '#24083D',
    },
    dark: {
      paper: '#0D061C',
      raised: '#190D33',
      sunk: '#070312',
      ink: '#FFF3FB',
      pink: '#FF52C4',
      cobalt: '#2EEBFF',
      sun: '#FFD036',
      kelly: '#30ED98',
      tomato: '#FF5C6C',
      correct: '#1EC97C',
      present: '#FFD036',
      absent: '#3A2A57',
      shadow: '#04010A',
    },
    css: `
@keyframes alito-mago-aurora {
  0%, 100% { background-position: 0% 50%, 100% 50%, 50% 0%; }
  50% { background-position: 100% 50%, 0% 50%, 50% 100%; }
}
@keyframes alito-mago-sarape {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}
@keyframes alito-mago-glow {
  0%, 100% { text-shadow: 2px 2px 0 #FFD036, 4px 4px 0 #FF52C4, 0 0 18px rgba(46, 235, 255, 0.55); }
  50% { text-shadow: 2px 2px 0 #2EEBFF, 4px 4px 0 #FF52C4, 0 0 26px rgba(255, 82, 196, 0.72); }
}
html.theme-alitomago body {
  background-color: hsl(var(--paper));
  background-image:
    radial-gradient(95% 52% at 18% 8%, rgba(255, 82, 196, 0.26) 0%, transparent 62%),
    radial-gradient(90% 52% at 84% 16%, rgba(46, 235, 255, 0.24) 0%, transparent 62%),
    linear-gradient(155deg, rgba(255, 208, 54, 0.22) 0%, rgba(196, 16, 120, 0.16) 46%, rgba(14, 133, 88, 0.18) 100%);
  background-size: 160% 160%, 160% 160%, 100% 100%;
  background-attachment: fixed;
  animation: alito-mago-aurora 16s ease-in-out infinite;
}
html.dark.theme-alitomago body {
  background-image:
    radial-gradient(95% 55% at 20% 8%, rgba(255, 56, 192, 0.34) 0%, transparent 60%),
    radial-gradient(95% 55% at 82% 14%, rgba(30, 224, 255, 0.28) 0%, transparent 60%),
    linear-gradient(160deg, rgba(130, 38, 220, 0.32) 0%, rgba(255, 148, 38, 0.14) 52%, rgba(22, 196, 124, 0.22) 100%);
  background-size: 160% 160%, 160% 160%, 100% 100%;
  background-attachment: fixed;
  animation: alito-mago-aurora 14s ease-in-out infinite;
}
html.theme-alitomago .sheet,
html.theme-alitomago .home-daily,
html.theme-alitomago .home-top-players,
html.theme-alitomago .home-mode-card {
  border-radius: 0.9rem;
  border-color: #C41078;
  box-shadow:
    inset 0 1.5px 0 rgba(255, 255, 255, 0.85),
    inset 0 0 0 1.5px rgba(255, 208, 54, 0.55),
    3px 3px 0 #C41078,
    6px 6px 0 #087A8C;
}
html.dark.theme-alitomago .sheet,
html.dark.theme-alitomago .home-daily,
html.dark.theme-alitomago .home-top-players,
html.dark.theme-alitomago .home-mode-card {
  border-color: rgba(46, 235, 255, 0.72);
  box-shadow:
    inset 0 1px 0 rgba(255, 220, 248, 0.28),
    inset 0 0 0 1px rgba(255, 82, 196, 0.38),
    0 0 18px rgba(255, 82, 196, 0.22),
    3px 3px 0 #FF52C4,
    6px 6px 0 #00C8DF;
}
html.theme-alitomago .home-mode-card::after {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 7px;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(90deg, #FF52C4, #FFD036, #30ED98, #2EEBFF, #A855F7, #FF52C4);
  background-size: 200% 100%;
  animation: alito-mago-sarape 5s linear infinite;
  border-bottom: 1.5px solid hsl(var(--ink) / 0.5);
}
html.theme-alitomago .home-mode-icon {
  border-radius: 0.85rem;
  box-shadow: 0 0 12px hsl(var(--pink) / 0.38), 2px 2px 0 var(--shadow-ink);
}
html.theme-alitomago .btn-press {
  box-shadow:
    inset 0 1.5px 0 rgba(255, 255, 255, 0.42),
    0 0 12px hsl(var(--pink) / 0.26),
    3px 3px 0 var(--shadow-ink);
}
html.theme-alitomago .masthead {
  animation: alito-mago-glow 4.5s ease-in-out infinite;
}
@media (prefers-reduced-motion: reduce) {
  html.theme-alitomago body,
  html.theme-alitomago .home-mode-card::after,
  html.theme-alitomago .masthead {
    animation: none;
  }
}`,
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
