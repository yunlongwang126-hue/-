/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f7ff',
          100: '#e0eff9',
          200: '#bae3f3',
          300: '#7cd4ed',
          400: '#38c3e2',
          500: '#0ca5d4',
          600: '#0585b3',
          700: '#066a91',
          800: '#0a556e',
          900: '#0c465c',
        },
        dashboard: {
          bg: '#ffffff',
          border: '#e5e7eb',
          text: '#1f2937',
          subtext: '#6b7280',
        }
      },
      spacing: {
        '128': '32rem',
        '144': '36rem',
      },
    },
  },
  plugins: [],
}
