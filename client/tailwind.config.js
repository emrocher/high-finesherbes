/** @type {import('tailwindcss').Config} */

/**
 * Charte « club privé » : noir mat + un seul vert.
 * Les anciennes teintes (néon, rose, jaune, violet…) sont redirigées vers
 * cette palette pour que tout le code reste cohérent sans couleur parasite.
 */
const GREEN = {
  50: '#ecfbf3', 100: '#d2f5e2', 200: '#a6ebc6', 300: '#6fdca3', 400: '#3ccf86',
  500: '#2bb571', 600: '#1f8f5a', 700: '#196f47', 800: '#13472f', 900: '#0d2b1d', 950: '#08170f',
};
const GREY = {
  50: '#f5f5f5', 100: '#ececec', 200: '#d4d4d4', 300: '#b5b5b5', 400: '#8c8c8c',
  500: '#6b6b6b', 600: '#4a4a4a', 700: '#333333', 800: '#222222', 900: '#161616', 950: '#0b0b0b',
};

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Inter Tight"', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
      },
      colors: {
        night: { 950: '#050505', 900: '#0a0a0a', 800: '#111111', 700: '#181818', 600: '#222222' },
        club: { green: '#3ccf86', deep: '#1f8f5a', line: '#222222', muted: '#8c8c8c' },
        neon: { purple: '#3ccf86', green: '#3ccf86', pink: '#ececec', cyan: '#ececec', yellow: '#ececec' },
        emerald: GREEN,
        lime: GREEN,
        green: GREEN,
        rose: GREY,
        yellow: GREY,
        amber: GREY,
        orange: GREY,
        fuchsia: GREY,
        purple: GREY,
        pink: GREY,
        cyan: GREY,
        slate: GREY,
      },
      boxShadow: { neon: 'none', 'neon-green': 'none' },
      animation: { pulse: 'none' },
      letterSpacing: { club: '0.35em' },
    },
  },
  plugins: [],
};
