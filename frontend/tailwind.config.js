/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        canvas: '#F8FAFC',
        surface: '#FFFFFF',
        ink: '#0F172A',
        teal: {
          700: '#0F766E',
          800: '#115E59',
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
        },
        crimson: {
          700: '#B91C1C',
          50: '#FEF2F2',
          200: '#FECACA',
        },
        amber: {
          700: '#B45309',
          50: '#FFFBEB',
          200: '#FDE68A',
        },
        emerald: {
          700: '#15803D',
          50: '#F0FDF4',
          200: '#BBF7D0',
        },
      },
    },
  },
  plugins: [],
};
