import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#080BFF', 2: '#026692', accent: '#00C2FF', dark: '#7C7CFF', indigo: '#4F46E5', cyan: '#22d3ee' },
        ink: { DEFAULT: '#0f172a', 2: '#475569', 3: '#94a3b8', dark: '#e6ebf5', dark2: '#a3b0c7', dark3: '#6b7a94' },
        surface: { light: '#ffffff', dark: '#161b2e', dark2: '#1a2034' },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: { soft: '0 10px 30px rgba(15,23,42,.10)', xs: '0 1px 3px rgba(15,23,42,.06)' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(6px)' }, '100%': { opacity: '1', transform: 'none' } },
        blink: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.2' } },
      },
      animation: { 'fade-up': 'fade-up .25s ease-out both', blink: 'blink 1s ease-in-out infinite' },
    },
  },
  plugins: [],
};
export default config;
