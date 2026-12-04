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
html.theme-aero .btn-press,
html.theme-aero:not(.tiles-candy):not(.tiles-teamo) .tile[data-state='correct'],
html.theme-aero:not(.tiles-candy):not(.tiles-teamo) .tile[data-state='present'] {
  background-image: linear-gradient(180deg, hsl(0 0% 100% / 0.42) 0%, hsl(0 0% 100% / 0.14) 46%, transparent 50%, hsl(var(--ink) / 0.06) 100%);
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.65), 3px 3px 0 var(--shadow-ink);
}
html.theme-aero .tile[data-filled='true'] {
  background-image: linear-gradient(180deg, hsl(0 0% 100% / 0.55) 0%, transparent 52%);
}
html.dark.theme-aero .btn-press,
html.dark.theme-aero:not(.tiles-candy):not(.tiles-teamo) .tile[data-state='correct'],
html.dark.theme-aero:not(.tiles-candy):not(.tiles-teamo) .tile[data-state='present'] {
  background-image: linear-gradient(180deg, hsl(0 0% 100% / 0.24) 0%, hsl(0 0% 100% / 0.06) 46%, transparent 50%, hsl(0 0% 0% / 0.12) 100%);
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.35), 3px 3px 0 var(--shadow-ink);
}
html.theme-aero .btn-press:active:not(:disabled),
html.theme-aero .btn-press[data-pressed='true'] {
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.3), 0 0 0 var(--shadow-ink);
}`,
  },
  {
    key: 'luna',
    name: 'Luna XP',
    light: {
      paper: '#ECE9D8',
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
html.theme-luna .sheet {
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.72), inset 1px 0 0 hsl(0 0% 100% / 0.45), 4px 4px 0 var(--shadow-ink);
}
html.theme-luna .btn-press,
html.theme-luna:not([class*='keys-']) .key:not([data-state='absent']) {
  background-image: linear-gradient(180deg, hsl(0 0% 100% / 0.32) 0%, transparent 45%, hsl(var(--ink) / 0.08) 100%);
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.65), inset 0 -1px 0 hsl(var(--ink) / 0.16), var(--press, 3px) var(--press, 3px) 0 var(--shadow-ink);
}
html.theme-luna:not([class*='keys-']) .key:not([data-state='absent']) {
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.65), inset 0 -1px 0 hsl(var(--ink) / 0.16), 0 2.5px 0 var(--shadow-ink);
}
html.dark.theme-luna .sheet {
  box-shadow: inset 0 1px 0 hsl(215 80% 85% / 0.2), 4px 4px 0 var(--shadow-ink);
}
html.dark.theme-luna .btn-press,
html.dark.theme-luna:not([class*='keys-']) .key:not([data-state='absent']) {
  background-image: linear-gradient(180deg, hsl(215 80% 85% / 0.16) 0%, transparent 48%, hsl(0 0% 0% / 0.18) 100%);
}
html.theme-luna .btn-press:active:not(:disabled),
html.theme-luna .btn-press[data-pressed='true'] {
  box-shadow: inset 0 1px 2px hsl(var(--ink) / 0.25), 0 0 0 var(--shadow-ink);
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
  background-image: repeating-linear-gradient(0deg, transparent 0 2px, hsl(142 78% 45% / 0.045) 2px 3px);
  background-size: 100% 3px;
}
html.theme-matrix .masthead {
  text-shadow: 0 0 12px hsl(var(--pink) / 0.45), 2px 2px 0 hsl(var(--pink) / 0.35);
}
html.theme-matrix .sheet {
  box-shadow: 0 0 0 1px hsl(var(--pink) / 0.16), 4px 4px 0 var(--shadow-ink);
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
html.theme-cyberpunk .sheet,
html.theme-cyberpunk .btn-press,
html.theme-cyberpunk .tile {
  border-radius: 0.15rem;
}
html.theme-cyberpunk .sheet {
  border-top: 2px solid hsl(var(--cobalt) / 0.85);
  box-shadow: 3px 3px 0 hsl(var(--pink) / 0.55);
}
html.theme-cyberpunk .masthead {
  text-shadow: 2px 0 0 hsl(var(--pink) / 0.75), -1px 2px 0 hsl(var(--cobalt) / 0.65);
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
html.theme-y2k .sheet {
  background-image: linear-gradient(135deg, hsl(0 0% 100% / 0.45) 0%, transparent 45%, hsl(215 45% 75% / 0.16) 100%);
  box-shadow: inset 0 1px 0 hsl(0 0% 100% / 0.8), 4px 4px 0 var(--shadow-ink);
}
html.theme-y2k .btn-press {
  background-image: linear-gradient(160deg, hsl(0 0% 100% / 0.36) 0%, transparent 46%, hsl(220 50% 20% / 0.1) 100%);
}
html.dark.theme-y2k .sheet {
  background-image: linear-gradient(135deg, hsl(215 65% 85% / 0.12) 0%, transparent 48%, hsl(255 60% 70% / 0.08) 100%);
  box-shadow: inset 0 1px 0 hsl(215 65% 85% / 0.24), 4px 4px 0 var(--shadow-ink);
}
html.theme-y2k .masthead {
  text-shadow: 2px 2px 0 hsl(var(--cobalt) / 0.45);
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
html.theme-bauhaus .tile {
  border-radius: 0.15rem;
}
html.theme-bauhaus .masthead {
  text-shadow: 2px 2px 0 hsl(var(--cobalt) / 0.88);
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
