import type { Config } from 'tailwindcss';

const display = ['var(--font-display)', 'Georgia', 'serif'];
const body = ['var(--font-body)', 'system-ui', 'sans-serif'];

export default {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      screens: {
        // Desktop windows that aren't very tall (laptops): the home page tightens up to fit.
        short: { raw: '(min-width: 1024px) and (max-height: 840px)' },
        // A raw screen above switches off Tailwind's generated max-* variants, so spell this one out.
        'max-sm': { raw: '(max-width: 639px)' },
      },
      fontFamily: {
        body,
        sans: body,
        headline: display,
        display,
        masthead: ['var(--font-masthead)', 'serif'],
        code: ['ui-monospace', 'monospace'],
        // Legacy families now resolve to the Gazette display face.
        comic: display,
        moms: display,
        digital: display,
      },
      colors: {
        background: 'hsl(var(--background) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',
        paper: {
          DEFAULT: 'hsl(var(--paper) / <alpha-value>)',
          raised: 'hsl(var(--paper-raised) / <alpha-value>)',
          sunk: 'hsl(var(--paper-sunk) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'hsl(var(--ink) / <alpha-value>)',
          soft: 'hsl(var(--ink-soft) / <alpha-value>)',
        },
        pink: 'hsl(var(--pink) / <alpha-value>)',
        cobalt: 'hsl(var(--cobalt) / <alpha-value>)',
        sun: 'hsl(var(--sun) / <alpha-value>)',
        kelly: 'hsl(var(--kelly) / <alpha-value>)',
        tomato: 'hsl(var(--tomato) / <alpha-value>)',
        // Accent foregrounds adjusted for legibility on paper.
        'pink-text': 'hsl(var(--pink-text) / <alpha-value>)',
        'cobalt-text': 'hsl(var(--cobalt-text) / <alpha-value>)',
        'kelly-text': 'hsl(var(--kelly-text) / <alpha-value>)',
        'tomato-text': 'hsl(var(--tomato-text) / <alpha-value>)',
        'sun-text': 'hsl(var(--sun-text) / <alpha-value>)',
        // Readable text on each accent; derived per theme in src/lib/themes.ts.
        on: {
          pink: 'hsl(var(--on-pink) / <alpha-value>)',
          cobalt: 'hsl(var(--on-cobalt) / <alpha-value>)',
          sun: 'hsl(var(--on-sun) / <alpha-value>)',
          kelly: 'hsl(var(--on-kelly) / <alpha-value>)',
          tomato: 'hsl(var(--on-tomato) / <alpha-value>)',
          ink: 'hsl(var(--on-ink) / <alpha-value>)',
        },
        card: {
          DEFAULT: 'hsl(var(--card) / <alpha-value>)',
          foreground: 'hsl(var(--card-foreground) / <alpha-value>)',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover) / <alpha-value>)',
          foreground: 'hsl(var(--popover-foreground) / <alpha-value>)',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary) / <alpha-value>)',
          foreground: 'hsl(var(--primary-foreground) / <alpha-value>)',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary) / <alpha-value>)',
          foreground: 'hsl(var(--secondary-foreground) / <alpha-value>)',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted) / <alpha-value>)',
          foreground: 'hsl(var(--muted-foreground) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent) / <alpha-value>)',
          foreground: 'hsl(var(--accent-foreground) / <alpha-value>)',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive) / <alpha-value>)',
          foreground: 'hsl(var(--destructive-foreground) / <alpha-value>)',
        },
        border: 'hsl(var(--border) / <alpha-value>)',
        input: 'hsl(var(--input) / <alpha-value>)',
        ring: 'hsl(var(--ring) / <alpha-value>)',
        chart: {
          '1': 'hsl(var(--chart-1))',
          '2': 'hsl(var(--chart-2))',
          '3': 'hsl(var(--chart-3))',
          '4': 'hsl(var(--chart-4))',
          '5': 'hsl(var(--chart-5))',
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          primary: 'hsl(var(--sidebar-primary))',
          'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
          accent: 'hsl(var(--sidebar-accent))',
          'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
          border: 'hsl(var(--sidebar-border))',
          ring: 'hsl(var(--sidebar-ring))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      // Borders and dividers drawn in "ink" use the line token, which dark mode
      // softens per theme (see `line` in src/lib/themes.ts).
      borderColor: ({ theme }: { theme: (path: string) => Record<string, unknown> }) => ({
        ...theme('colors'),
        ink: { DEFAULT: 'hsl(var(--line) / <alpha-value>)', soft: 'hsl(var(--ink-soft) / <alpha-value>)' },
      }),
      divideColor: ({ theme }: { theme: (path: string) => Record<string, unknown> }) => ({
        ...theme('colors'),
        ink: { DEFAULT: 'hsl(var(--line) / <alpha-value>)', soft: 'hsl(var(--ink-soft) / <alpha-value>)' },
      }),
      boxShadow: {
        print: '4px 4px 0 var(--shadow-ink)',
        'print-sm': '2px 2px 0 var(--shadow-ink)',
        'print-pink': '4px 4px 0 hsl(var(--pink))',
        'print-cobalt': '4px 4px 0 hsl(var(--cobalt))',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        'shake-periodic': {
          '0%, 70%, 100%': { transform: 'rotate(0)' },
          '75%': { transform: 'rotate(-12deg)' },
          '80%': { transform: 'rotate(10deg)' },
          '85%': { transform: 'rotate(-6deg)' },
          '90%': { transform: 'rotate(4deg)' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'shake-periodic': 'shake-periodic 3.2s ease-in-out infinite',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config;
