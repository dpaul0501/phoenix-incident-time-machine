import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        bg:     'var(--bg)',
        panel:  'var(--panel)',
        panel2: 'var(--panel-2)',
        line:   'var(--line)',
        line2:  'var(--line-2)',
        fire:   'var(--fire)',
        teal:   'var(--teal)',
        red:    'var(--red)',
        amber:  'var(--amber)',
        blue:   'var(--blue)',
        purple: 'var(--purple)',
        ink:    'var(--ink)',
        ink2:   'var(--ink-2)',
        ink3:   'var(--ink-3)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      fontSize: {
        '2xs': ['10px', '14px'],
        xs:    ['11px', '16px'],
        sm:    ['12px', '18px'],
        base:  ['13px', '20px'],
        lg:    ['15px', '22px'],
        xl:    ['18px', '26px'],
        '2xl': ['22px', '30px'],
        '3xl': ['28px', '36px'],
      },
      animation: {
        'pulse-slow': 'pulse 2.5s ease-in-out infinite',
        'fade-in':    'fadeIn 180ms ease-out',
        'slide-up':   'slideUp 200ms ease-out',
      },
      keyframes: {
        fadeIn:  { from: { opacity: '0' },                              to: { opacity: '1' } },
        slideUp: { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
}

export default config
