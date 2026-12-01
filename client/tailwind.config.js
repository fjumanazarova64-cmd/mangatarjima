/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#fff1f3',
          100: '#ffe0e6',
          200: '#ffc6d1',
          300: '#ff9aad',
          400: '#fb6180',
          500: '#e11d48',
          600: '#be123c',
          700: '#9f1239',
          800: '#881337',
          900: '#6b0f26',
          950: '#3b0614',
        },
        neon: {
          crimson: '#ff1e56',
          bordeaux: '#881337',
          ruby: '#dc2626',
          rose: '#fb7185',
          gold: '#f59e0b',
          // Aliaslar eski komponentlar buzilmasligi uchun qizil-bardovi gammasiga yo'naltirildi
          purple: '#9f1239',
          cyan: '#fb7185',
          pink: '#ff1e56',
          amber: '#f59e0b',
          blue: '#be123c',
        },
        dark: {
          bg: '#070205',
          card: '#12060b',
          cardHover: '#1d0a12',
          border: '#421222',
          hover: '#240b15',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        manga: ['Anime Ace', 'Bangers', 'Comic Neue', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 28px -4px rgba(225, 29, 72, 0.5)',
        'glow-lg': '0 0 52px -8px rgba(159, 18, 57, 0.68)',
        'glow-cyan': '0 0 38px -6px rgba(255, 30, 86, 0.55)',
        'glow-crimson': '0 0 40px -6px rgba(255, 30, 86, 0.6)',
        'glow-bordeaux': '0 0 45px -8px rgba(136, 19, 55, 0.75)',
        'glow-pink': '0 0 36px -8px rgba(251, 113, 133, 0.5)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'cyber-grid': 'linear-gradient(to right, rgba(225, 29, 72, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(225, 29, 72, 0.05) 1px, transparent 1px)',
      }
    },
  },
  plugins: [],
}
