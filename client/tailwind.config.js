/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#0B0D12',
        foreground: '#F5F6F8',
        secondary: '#9CA3AF',
        tertiary: '#6B7280',
        surface: '#13161D',
        'surface-raised': '#1B1F29',
        'border-subtle': '#242832',
        accent: '#6366F1',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
