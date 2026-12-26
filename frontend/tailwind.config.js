/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        pitch: '#132018',
        lime: '#c4f36a',
        paper: '#f5f7f4',
      },
    },
  },
  plugins: [],
}
