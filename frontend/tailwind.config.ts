import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#ff385c',
          active: '#e00b41',
          disabled: '#ffd1da',
          tint: '#fff1f4',
        },
        ink: {
          DEFAULT: '#222222',
          body: '#3f3f3f',
          muted: '#6a6a6a',
          soft: '#929292',
        },
        surface: {
          canvas: '#ffffff',
          soft: '#f7f7f7',
          strong: '#f2f2f2',
        },
        hairline: {
          DEFAULT: '#dddddd',
          soft: '#ebebeb',
          strong: '#c1c1c1',
        },
        danger: {
          DEFAULT: '#c13515',
          hover: '#b32505',
          tint: '#fef2f2',
        },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      borderRadius: {
        sm: '8px',
        md: '14px',
        lg: '20px',
        xl: '32px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(0, 0, 0, 0.06), 0 4px 12px rgba(0, 0, 0, 0.04)',
        'card-hover': '0 6px 20px rgba(0, 0, 0, 0.10)',
        pill: '0 3px 12px 0 rgba(0, 0, 0, 0.08), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
        modal: '0 8px 28px rgba(0, 0, 0, 0.20)',
      },
    },
  },
  plugins: [],
} satisfies Config;
