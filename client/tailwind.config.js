/** @type {import('tailwindcss').Config} */
/*
 * FarmChain Trace design tokens.
 *   brand  - Deep Forest Green (#145C3D, brand-700) and Natural Green (#218B55, brand-500)
 *   leaf   - Fresh Leaf Green accent
 *   slate  - re-tuned to green-tinted neutrals so every existing slate-* class follows the
 *            new identity: text #17231D (slate-900), muted #68756D (slate-500),
 *            background #F8FAF8 (slate-50).
 */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#EEF7F1',
          100: '#D7EDDF',
          200: '#AFDAC0',
          300: '#7EC29B',
          400: '#4BA675',
          500: '#218B55',
          600: '#1A7548',
          700: '#145C3D',
          800: '#0F4A31',
          900: '#0B3A26',
          950: '#062216',
        },
        leaf: {
          50: '#F2FAEB',
          100: '#E1F3D2',
          300: '#A9DC80',
          400: '#86C95A',
          500: '#6CB33F',
          600: '#559331',
        },
        harvest: {
          50: '#FDF8EC',
          100: '#F9ECC9',
          400: '#E6B84A',
          500: '#D99D2B',
          600: '#BF7C20',
        },
        slate: {
          50: '#F8FAF8',
          100: '#F0F3F1',
          200: '#E2E8E4',
          300: '#CAD3CD',
          400: '#97A39B',
          500: '#68756D',
          600: '#4E5A53',
          700: '#36423B',
          800: '#243029',
          900: '#17231D',
          950: '#0D1611',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'ui-sans-serif', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(23, 35, 29, 0.04), 0 1px 3px rgba(23, 35, 29, 0.05)',
        lift: '0 16px 40px -18px rgba(20, 92, 61, 0.28)',
        soft: '0 8px 24px -12px rgba(23, 35, 29, 0.14)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.45s ease-out both',
      },
    },
  },
  plugins: [],
};
