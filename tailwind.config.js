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
          DEFAULT: '#111114',
          legacy: '#111827',
          elevated: '#18181B',
          light: '#FFFFFF',
        },
        hairline: {
          DEFAULT: '#22262E',
          legacy: '#1F2937',
          light: '#E5E7EB',
        },
        accent: {
          DEFAULT: '#10B981', // Restrained muted emerald primary accent
          cyan: '#06B6D4',
          emerald: '#10B981',
          amber: '#F59E0B',
          red: '#EF4444',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
