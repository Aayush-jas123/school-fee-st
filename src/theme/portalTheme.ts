/**
 * Centralized Design System & Theme Tokens
 * Monochrome proportions (by painted area):
 * - ~60% Grey  (surfaces #141416 / #1c1c1f / #26262a, hairlines #2a2a2f)
 * - ~20% Black (canvas #0b0b0c)
 * - ~20% White (ink #f4f4f5, primary action plate #fafafa)
 * Hue is never decorative: only --color-ok / --color-warn / --color-danger,
 * which are reserved for fee status, success and error messaging.
 * Token class names are stable; the views consume them via PORTAL_THEME.classes.
 */

export const PORTAL_THEME = {
  colors: {
    canvas: '#0b0b0c',
    surface: '#141416',
    surfaceRaised: '#1c1c1f',
    surfaceActive: '#26262a',
    line: '#2a2a2f',
    lineStrong: '#3c3c42',
    ink: '#f4f4f5',
    accent: '#fafafa',
    accentFg: '#0b0b0c',
  },
  classes: {
    // Layout & Backgrounds
    pageWrapper: 'min-h-screen bg-canvas text-ink-2 flex flex-col justify-center items-center relative overflow-hidden',
    ambientGlow: 'bg-white/[0.04]',

    // Cards & Containers
    card: 'bg-surface border border-line rounded-[26px] p-8 md:p-9 shadow-[0_18px_50px_rgba(0,0,0,0.55)]',
    cardHover: 'hover:border-line-strong hover:-translate-y-0.5 transition-all duration-300 cursor-pointer',
    loginCard: 'relative bg-surface border border-line rounded-[26px] p-8 md:p-10 shadow-[0_24px_60px_rgba(0,0,0,0.6)]',

    // Badges & Pills
    iconBadge: 'w-11 h-11 rounded-[14px] flex items-center justify-center bg-white/[0.06] border border-line text-ink',
    pillBadge: 'inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface-2 border border-line text-xs font-medium backdrop-blur-sm',
    tagBadge: 'px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-surface-2 text-ink-3 border border-line',

    // Buttons
    primaryBtn: 'w-full py-3.5 px-4 rounded-2xl font-semibold text-sm tracking-tight flex items-center justify-center gap-2 transition-all duration-300 shadow-[0_6px_20px_rgba(0,0,0,0.4)] bg-accent hover:bg-white text-accent-fg active:scale-[0.99] cursor-pointer disabled:opacity-50',
    courseBtn: 'w-full py-3.5 px-4 rounded-2xl font-semibold text-xs tracking-tight flex items-center justify-center gap-2 transition-all duration-300 shadow-[0_6px_20px_rgba(0,0,0,0.4)] bg-accent hover:bg-white text-accent-fg active:scale-[0.99]',
    secondaryPillBtn: 'inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong text-ink text-xs font-semibold transition-all cursor-pointer shadow-[0_4px_18px_rgba(0,0,0,0.35)]',

    // Inputs & Forms
    input: 'login-input w-full pl-11 pr-11 py-3.5 bg-surface-2 border border-line rounded-2xl text-ink placeholder-muted text-sm focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/10 transition-all selection:bg-white/15 selection:text-ink',
    inputLabel: 'block text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-3 mb-2',
    checkbox: 'w-4 h-4 rounded border border-line bg-surface-2 accent-white cursor-pointer',
    link: 'text-ink-3 hover:text-ink font-medium hover:underline flex items-center gap-1 transition-colors cursor-pointer',

    // Typography
    pageTitle: 'font-bold tracking-tight text-ink',
    cardTitle: 'text-lg font-semibold tracking-tight text-ink group-hover:text-white transition-colors duration-300',
    subtitle: 'text-ink-3 font-medium',
    mutedText: 'text-muted font-medium',
  },
} as const;
