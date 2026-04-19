import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'bg-base': 'var(--bg-base)',
        'bg-surface': 'var(--bg-surface)',
        'bg-subtle': 'var(--bg-subtle)',
        border: 'var(--border)',
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'text-muted': 'var(--text-muted)',
        accent: 'var(--accent)',
        'accent-hover': 'var(--accent-hover)',
        violet: 'var(--violet)',
        cyan: 'var(--cyan)',
      },
      fontFamily: {
        inter: ['Inter', 'sans-serif'],
      },
      keyframes: {
        liquidFloat: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(20px, -15px) scale(1.05)' },
          '66%': { transform: 'translate(-10px, 10px) scale(0.97)' },
        },
      },
      animation: {
        liquidFloat: 'liquidFloat 8s ease-in-out infinite',
      },
    },
  },
  plugins: [
    plugin(function ({ addComponents }) {
      addComponents({
        '.glass-card': {
          background: 'rgba(255,255,255,0.12)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          border: '1px solid rgba(255,255,255,0.20)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.10), inset 0 1px 0 rgba(255,255,255,0.25)',
          borderRadius: '16px',
        },
        '.glass-card-dark': {
          background: 'rgba(10,10,10,0.45)',
          backdropFilter: 'blur(24px) saturate(160%)',
          WebkitBackdropFilter: 'blur(24px) saturate(160%)',
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,255,255,0.06)',
          borderRadius: '16px',
        },
        '.glass-nav': {
          background: 'rgba(250,250,248,0.80)',
          backdropFilter: 'blur(12px) saturate(200%)',
          WebkitBackdropFilter: 'blur(12px) saturate(200%)',
          borderBottom: '1px solid rgba(229,229,227,0.60)',
        },
        '.clay-card': {
          background: 'linear-gradient(145deg, #ffffff, #f0f0ee)',
          borderRadius: '24px',
          boxShadow:
            '8px 8px 20px rgba(0,0,0,0.10), -4px -4px 12px rgba(255,255,255,0.90), inset 0 1px 0 rgba(255,255,255,1), inset 0 -1px 0 rgba(0,0,0,0.04)',
          border: '1px solid rgba(255,255,255,0.70)',
        },
        '.clay-button': {
          background: 'linear-gradient(145deg, #1a1a1a, #0a0a0a)',
          borderRadius: '12px',
          boxShadow:
            '4px 4px 10px rgba(0,0,0,0.25), -2px -2px 6px rgba(255,255,255,0.05), inset 0 1px 0 rgba(255,255,255,0.10)',
          transition: 'all 0.15s ease',
        },
        '.clay-button:hover': {
          boxShadow:
            '6px 6px 14px rgba(0,0,0,0.30), -3px -3px 8px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.12)',
          transform: 'translateY(-1px)',
        },
        '.clay-button:active': {
          boxShadow: '2px 2px 6px rgba(0,0,0,0.20), inset 0 2px 4px rgba(0,0,0,0.15)',
          transform: 'translateY(1px)',
        },
        '.clay-violet': {
          background: 'linear-gradient(145deg, #8b5cf6, #7c3aed)',
          boxShadow:
            '4px 4px 12px rgba(124,58,237,0.35), -2px -2px 6px rgba(167,139,250,0.20), inset 0 1px 0 rgba(255,255,255,0.20)',
        },
        '.liquid-orb': {
          borderRadius: '9999px',
          filter: 'blur(60px)',
          opacity: '0.35',
          animation: 'liquidFloat 8s ease-in-out infinite',
          width: '320px',
          height: '320px',
        },
        '.liquid-orb-violet': {
          background: 'radial-gradient(circle, #7c3aed, #4c1d95)',
        },
        '.liquid-orb-cyan': {
          background: 'radial-gradient(circle, #06b6d4, #0e7490)',
        },
        '.liquid-orb-cream': {
          background: 'radial-gradient(circle, #fbbf24, #f59e0b)',
        },
        '.sku-input': {
          background: '#FAFAF8',
          border: '1px solid #E5E5E3',
          borderRadius: '10px',
          boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05), inset 0 1px 2px rgba(0,0,0,0.03)',
          transition: 'box-shadow 0.2s, border-color 0.2s',
        },
        '.sku-input:focus': {
          borderColor: '#7C3AED',
          boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05), 0 0 0 3px rgba(124,58,237,0.12)',
          outline: 'none',
        },
        '.hero-dot-grid': {
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.40) 1px, transparent 0)',
          backgroundSize: '24px 24px',
          opacity: '0.04',
        },
        '@media (max-width: 640px)': {
          '.clay-card': {
            borderRadius: '16px',
          },
          '.liquid-orb': {
            width: '200px',
            height: '200px',
          },
        },
      });
    }),
  ],
};