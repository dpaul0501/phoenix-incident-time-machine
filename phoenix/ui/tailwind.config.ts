import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // PHOENIX design system
        'phoenix-bg': '#0a0a0f',
        'phoenix-surface': '#12121a',
        'phoenix-surface-2': '#1a1a24',
        'phoenix-border': '#2a2a3a',
        'phoenix-fire': '#ff6b2b',       // primary accent — phoenix flame
        'phoenix-fire-dim': '#ff6b2b33', // transparent fire
        'phoenix-teal': '#00d4aa',        // safe/verified state
        'phoenix-error': '#ff3366',       // active failure
        'phoenix-warn': '#f59e0b',        // warning
        'phoenix-info': '#3b82f6',        // informational
        'phoenix-muted': '#6b7280',
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-fire': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-in-right': 'slideInRight 200ms ease-out',
        'fade-in': 'fadeIn 150ms ease-out',
      },
      keyframes: {
        slideInRight: {
          from: { transform: 'translateX(20px)', opacity: '0' },
          to: { transform: 'translateX(0)', opacity: '1' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
      boxShadow: {
        'fire-glow': '0 0 20px rgba(255, 107, 43, 0.3)',
        'teal-glow': '0 0 20px rgba(0, 212, 170, 0.3)',
        'error-glow': '0 0 20px rgba(255, 51, 102, 0.3)',
      },
    },
  },
  plugins: [],
}

export default config
