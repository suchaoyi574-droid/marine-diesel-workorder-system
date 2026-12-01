/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,ts,jsx,tsx}'],
  safelist: ['bg-steel-50', 'text-slate-800', 'antialiased'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#07111f',
          900: '#0c1b33',
          800: '#13294b',
          700: '#1d3c6a',
          600: '#27538e',
        },
        steel: {
          50: '#f5f7fa',
          100: '#eaeef4',
          200: '#d5dde8',
          300: '#b3c1d4',
          400: '#8498b4',
          500: '#5d7393',
          600: '#475a77',
          700: '#37465e',
          800: '#253143',
        },
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Microsoft YaHei"',
          '"Noto Sans SC"',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
        mono: ['"JetBrains Mono"', 'Consolas', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
