/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: { 50: '#f4f4fb', 100: '#e8e9f6', 300: '#bfc1e0', 500: '#6267ad', 600: '#4d5299', 700: '#444990', 800: '#3b4088', 900: '#303572', 950: '#20244f' },
        sand: { 50: '#faf9f6', 100: '#f3efe7', 200: '#e7decd', 400: '#c4aa78' },
      },
      fontFamily: { sans: ['Inter', 'Noto Sans Arabic', 'system-ui', 'sans-serif'] },
      boxShadow: { soft: '0 20px 60px rgba(59, 64, 136, 0.12)' },
    },
  },
  plugins: [],
}
