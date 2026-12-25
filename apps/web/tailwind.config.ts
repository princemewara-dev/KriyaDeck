import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: '#0b0d0f',
        foreground: '#f8fafc',
        card: '#13161a',
        'card-foreground': '#f8fafc',
        primary: {
          DEFAULT: '#0d9488',
          foreground: '#ffffff',
          hover: '#0f766e',
        },
        secondary: {
          DEFAULT: '#262a31',
          foreground: '#f8fafc',
        },
        accent: {
          DEFAULT: '#059669',
          foreground: '#ffffff',
        },
        muted: {
          DEFAULT: '#262a31',
          foreground: '#94a3b8',
        },
        border: '#262a31',
        success: '#10b981',
        warning: '#f59e0b',
        danger: '#ef4444',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
