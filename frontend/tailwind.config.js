/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#ff385c',
          active: '#e61e4d',
          disabled: '#fda0b2',
        },
        ink: {
          DEFAULT: '#222222',
          muted: '#717171',
          soft: '#b0b0b0',
        },
        hairline: '#dddddd',
        surface: {
          canvas: '#ffffff',
          soft: '#f7f7f7',
        },
        danger: {
          DEFAULT: '#c13515',
          tint: '#fff8f6',
        },
      },
      boxShadow: {
        card: '0 8px 28px rgba(0, 0, 0, 0.08)',
      },
    },
  },
  plugins: [],
};
