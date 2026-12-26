/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}', // keep for safety
  ],
  theme: {
    extend: {
      colors: {
        // Brand palette (sampled from the OGMJ BRANDS dashboard design, Dec 2026)
        ink: {
          950: '#0A0C0C', // page background
          900: '#0E100F', // sidebar, panels
          800: '#131514', // cards
          700: '#181A19', // raised cards
          600: '#222423', // hover surfaces
          500: '#2C302F', // strong borders
        },
        crimson: {
          50: '#FCECEB',
          100: '#F8D0CE',
          200: '#F2A6A3',
          300: '#EF7A75',
          400: '#E05A55', // links and red text on dark backgrounds
          500: '#C1272D', // hover for primary buttons
          DEFAULT: '#951B1A', // primary buttons
          600: '#951B1A',
          700: '#6A1816',
          800: '#5A1313', // active navigation
          900: '#3A0D0D',
          950: '#1E0707',
        },
        obsidian: {
          DEFAULT: '#0A0C0C',
          soft: '#0E100F',
          panel: '#131514',
          elevated: '#181A19',
          high: '#2C302F',
        },
        emerald: {
          DEFAULT: '#5FA65F',
          bright: '#7BC47B',
          neon: '#9BD89B',
          deep: '#1D3B20',
          glow: 'rgba(95, 166, 95, 0.15)',
        },
        surface: {
          glass: 'rgba(255, 255, 255, 0.04)',
          border: 'rgba(255, 255, 255, 0.1)',
          bright: '#3A3939',
          variant: '#353534',
        },
        content: {
          DEFAULT: '#E5E2E1',
          muted: '#A3A4A6',
          inverse: '#313030',
        },
        landing: {
          surface: 'rgba(255,255,255,0.10)',
          'surface-hover': 'rgba(255,255,255,0.16)',
          border: 'rgba(255,255,255,0.10)',
          'border-strong': 'rgba(255,255,255,0.20)',
          text: 'rgba(255,255,255,0.80)',
          'text-muted': 'rgba(255,255,255,0.60)',
        },
        gold: {
          50: '#FBF6E6',
          100: '#F6EACB',
          200: '#F1DB9E',
          300: '#EBCB75',
          400: '#E5C164',
          DEFAULT: '#E1B854', // brand gold: crest, highlights, focus
          500: '#E1B854',
          600: '#C6A255',
          700: '#A17C2B',
          800: '#7B540D', // premium button fill
          900: '#4F3809',
          950: '#1E1B10', // premium card background
        },
        brand: {
          bg:      '#0A0C0C',
          surface: '#0E100F',
          surface2:'#131514',
          surface3:'#181A19',
          border:  '#2C302F',
        },
        heritage: {
          DEFAULT: '#C1272D',
          deep: '#5A1313',
          glow: 'rgba(193, 39, 45, 0.15)',
        },
      },
      fontFamily: {
        sans: ['DM Sans', 'Inter', 'Segoe UI', 'sans-serif'],
        body: ['DM Sans', 'Inter', 'Segoe UI', 'sans-serif'],
        display: ['Syne', 'DM Sans', 'Inter', 'sans-serif'],
        // Classic serif for the OGMJ wordmark and website headings (from the brand crest).
        brand: ['Cinzel', 'Georgia', 'Times New Roman', 'serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      animation: {
        // Existing
        'spin-slow': 'spin 3s linear infinite',
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'fade-in':   'fadeIn 0.4s ease forwards',
        'slide-up':  'slideUp 0.4s ease forwards',

        // Premium animations
        'float': 'float 3s ease-in-out infinite',
        'float-delayed': 'float 3s ease-in-out 0.5s infinite',
        'glow-pulse': 'glowPulse 2.5s ease-in-out infinite',
        'shimmer': 'shimmer 3s ease-in-out infinite',
        'bounce-slow': 'bounce 2s ease-in-out infinite',
        'rotate-slow': 'rotate 20s linear infinite',
        'scale-pulse': 'scalePulse 2s ease-in-out infinite',
        'gradient-shift': 'gradientShift 3s ease infinite',
        'slide-in-right': 'slideInRight 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        'slide-in-left': 'slideInLeft 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards',
        'reveal-text': 'revealText 0.8s cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' }
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to: { opacity: '1', transform: 'translateY(0)' }
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        glowPulse: {
          '0%, 100%': {
            opacity: '0.5',
            boxShadow: '0 0 20px rgba(225, 184, 84, 0.15)',
          },
          '50%': {
            opacity: '1',
            boxShadow: '0 0 40px rgba(225, 184, 84, 0.3)',
          },
        },
        shimmer: {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' },
        },
        scalePulse: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.05)' },
        },
        gradientShift: {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' },
        },
        slideInRight: {
          from: { opacity: '0', transform: 'translateX(40px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        slideInLeft: {
          from: { opacity: '0', transform: 'translateX(-40px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        revealText: {
          from: { opacity: '0', filter: 'blur(10px)' },
          to: { opacity: '1', filter: 'blur(0)' },
        },
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
        snappy: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        luxe: 'cubic-bezier(0.43, 0.13, 0.23, 0.96)',
      },
      boxShadow: {
        'gold-glow': '0 0 20px rgba(225, 184, 84, 0.15)',
        'gold-glow-lg': '0 0 40px rgba(225, 184, 84, 0.25)',
        'emerald-glow': '0 0 20px rgba(95, 166, 95, 0.15)',
        'blue-glow': '0 0 20px rgba(59, 130, 246, 0.15)',
        'crimson-glow': '0 0 20px rgba(149, 27, 26, 0.25)',
      },
      backdropFilter: {
        'blur-sm': 'blur(4px)',
        'blur-md': 'blur(12px)',
        'blur-lg': 'blur(20px)',
      },
    },
  },
  plugins: [],
}


