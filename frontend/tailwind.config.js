const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Semantic tokens backed by CSS variables in src/index.css
        canvas: token('canvas'),
        surface: {
          DEFAULT: token('surface'),
          2: token('surface-2'),
        },
        sidebar: token('sidebar'),
        modal: token('modal'),
        line: {
          DEFAULT: token('line'),
          strong: token('line-strong'),
        },
        ink: token('ink'),
        muted: token('muted'),
        subtle: token('subtle'),
        accent: {
          DEFAULT: token('accent-500'),
          50: token('accent-50'),
          100: token('accent-100'),
          200: token('accent-200'),
          300: token('accent-300'),
          400: token('accent-400'),
          500: token('accent-500'),
          600: token('accent-600'),
          700: token('accent-700'),
          800: token('accent-800'),
          900: token('accent-900'),
          950: token('accent-950'),
        },
        success: token('success'),
        warning: token('warning'),
        danger: token('danger'),

        // Legacy palettes point at the same tokens so existing utility classes
        // resolve through the single design system.
        slate: {
          50: 'rgb(248 250 252 / <alpha-value>)',
          100: token('ink'),
          200: 'rgb(226 232 240 / <alpha-value>)',
          300: 'rgb(203 213 225 / <alpha-value>)',
          400: token('muted'),
          500: token('subtle'),
          600: 'rgb(71 85 105 / <alpha-value>)',
          700: token('line-strong'),
          800: token('line'),
          900: token('surface'),
          950: token('canvas'),
        },
        indigo: {
          50: token('accent-50'),
          100: token('accent-100'),
          200: token('accent-200'),
          300: token('accent-300'),
          400: token('accent-400'),
          500: token('accent-500'),
          600: token('accent-600'),
          700: token('accent-700'),
          800: token('accent-800'),
          900: token('accent-900'),
          950: token('accent-950'),
        },
      },
      fontFamily: {
        sans: [
          '"Inter Tight"',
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
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.35s ease-out both',
      },
    },
  },
  plugins: [],
};
