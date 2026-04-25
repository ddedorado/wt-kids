import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{vue,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        wol: {
          blue: '#0b5ea8',
          'blue-dark': '#083e70',
          'blue-light': '#e6f0fa',
          paper: '#fbfaf7',
          ink: '#1a1a1a',
        },
      },
      fontFamily: {
        reading: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
        ui: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      maxWidth: {
        article: '72ch',
      },
    },
  },
  plugins: [],
} satisfies Config;
