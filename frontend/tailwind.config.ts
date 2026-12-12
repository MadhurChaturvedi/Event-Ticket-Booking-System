import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0f172a',
          active: '#1e293b',
          disabled: '#cbd5e1',
          tint: '#f1f5f9',
        },
        accent: {
          DEFAULT: '#2563eb',
          active: '#1d4ed8',
          tint: '#eff6ff',
        },
        ink: {
          DEFAULT: '#0f172a',
          body: '#334155',
          muted: '#64748b',
          soft: '#94a3b8',
        },
        surface: {
          canvas: '#ffffff',
          soft: '#f8fafc',
          strong: '#f1f5f9',
        },
        hairline: {
          DEFAULT: '#e2e8f0',
          soft: '#f1f5f9',
          strong: '#cbd5e1',
        },
        danger: {
          DEFAULT: '#dc2626',
          hover: '#b91c1c',
          tint: '#fef2f2',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      borderRadius: {
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.05)',
        'card-hover': '0 4px 12px rgba(15, 23, 42, 0.08)',
        pill: '0 1px 3px rgba(15, 23, 42, 0.06)',
        modal: '0 12px 32px rgba(15, 23, 42, 0.16)',
      },
    },
  },
  plugins: [],
} satisfies Config;
