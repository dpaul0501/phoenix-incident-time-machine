import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
    './lib/**/*.{js,ts,jsx,tsx}',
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
        '2xs': ['11px', '16px'],
        xs:    ['12px', '17px'],
        sm:    ['13px', '19px'],
        base:  ['15px', '22px'],
        lg:    ['17px', '24px'],
        xl:    ['20px', '28px'],
        '2xl': ['24px', '32px'],
        '3xl': ['30px', '38px'],
      },
      animation: {
        'pulse-slow': 'pulse 2.5s ease-in-out infinite',
        'fade-in':    'fadeIn 200ms ease-out',
        'slide-up':   'slideUp 220ms ease-out',
        'spin-slow':  'spin 3s linear infinite',
      },
      keyframes: {
        fadeIn:  { from: { opacity: '0' },                               to: { opacity: '1' } },
        slideUp: { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
}

export default config
