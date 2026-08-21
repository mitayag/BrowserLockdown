import type { Config } from 'tailwindcss';

/**
 * BrowserLockdown design tokens — a HAU-inspired modern institutional theme.
 *
 * The maroon ("brand") and gold ("gold") scales are placeholders inspired by
 * Holy Angel University's visual identity and must be reconciled with the
 * institution's official brand colors before production rollout.
 */
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#FBF5F7',
          100: '#F6E9EE',
          200: '#EBC8D4',
          300: '#DCA0B3',
          400: '#C46A86',
          500: '#A53D60',
          600: '#8C2444',
          700: '#7A1E3C',
          800: '#61162F',
          900: '#4A1124',
          950: '#320B18',
        },
        gold: {
          DEFAULT: '#C9A227',
          light: '#E3C25B',
          dark: '#9C7C1E',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(15 23 42 / 0.05), 0 1px 3px 0 rgb(15 23 42 / 0.08)',
        'card-hover': '0 6px 16px -4px rgb(15 23 42 / 0.12)',
      },
    },
  },
  plugins: [],
};

export default config;
