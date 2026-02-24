/**
 * ResabAI Design System
 * Palette: #16A34A medical green, #16161B dark, #DDDDDD border, #FFFFFF white
 * Typography: DM Sans
 */

export const Colors = {
    // ── Brand ──────────────────────────────────────────
    primary: '#16A34A',        // Medical green (Tailwind green-600)
    primaryDark: '#15803D',    // Pressed / darker state
    primaryDeep: '#14532D',    // Very dark green for contrast
    primaryLight: '#DCFCE7',   // Tint background (green-100)
    primaryMid: '#BBF7D0',     // Slightly richer tint (green-200)

    secondary: '#7C3AED',      // Violet 600 — complements green
    secondaryLight: '#EDE9FE', // Violet tint

    // ── Surface ────────────────────────────────────────
    bg: '#FFFFFF',             // Pure white
    surface: '#F8FAFB',        // Off-white page background
    surfaceElevated: '#FFFFFF',// Cards, modals
    overlay: 'rgba(22,22,27,0.45)', // Modal overlay

    // ── Borders ────────────────────────────────────────
    border: '#E2E8F0',         // Default border
    borderLight: '#F1F5F9',    // Subtle divider
    borderDark: '#DDDDDD',     // Stronger border

    // ── Text ───────────────────────────────────────────
    fg: '#16161B',             // Near-black primary text
    fgMuted: '#64748B',        // Slate-500 secondary text
    fgLight: '#94A3B8',        // Slate-400 placeholder/disabled

    // ── Status ─────────────────────────────────────────
    success: '#16A34A',
    error: '#DC2626',
    warning: '#D97706',
    info: '#2563EB',

    // ── Tab bar ────────────────────────────────────────
    tabActive: '#16A34A',
    tabInactive: '#94A3B8',
    tabBg: '#FFFFFF',
} as const;

export const FontFamily = {
    regular: 'DMSans_400Regular',
    medium: 'DMSans_500Medium',
    bold: 'DMSans_700Bold',
} as const;

export const FontSize = {
    xs: 11,
    sm: 13,
    base: 15,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    xxxl: 30,
} as const;

export const Radius = {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 999,
} as const;

export const Shadow = {
    sm: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
        elevation: 2,
    },
    md: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 4,
    },
    green: {
        shadowColor: '#16A34A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 12,
        elevation: 6,
    },
} as const;
