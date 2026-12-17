/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Core utilitarian dark & light tokens + requested Phase 1 theme tokens
        canvas: {
          DEFAULT: '#09090B',
          legacy: '#0B0F19',
          light: '#FAFAFA',
        },
        surface: {
          DEFAULT: '#121215',
          legacy: '#111827',
          elevated: '#18181B',
          light: '#FFFFFF',
        },
        hairline: {
          DEFAULT: 'rgba(255, 255, 255, 0.06)',
          legacy: '#1F2937',
          light: '#E5E7EB',
        },
        accent: {
          DEFAULT: '#F4F4F5',
          cyan: '#06B6D4',
          emerald: '#10B981',
          amber: '#F59E0B',
          red: '#FB7185',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"Plus Jakarta Sans"', '"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
