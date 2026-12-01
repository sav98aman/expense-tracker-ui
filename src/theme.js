/**
 * Matched directly to the two themes from paper-trade (Stock Finder Pro):
 * 1. Light Theme: Crisp Sage-White (#F4F7F5) + Pure White cards (#FFFFFF) + Emerald (#059669)
 * 2. Dark Trading Theme: Deep Slate (#0F172A) + Card (#111827) + Surface-1 (#1E293B) + Blue (#2563EB) + Green/Red (#22C55E/#EF4444)
 */
export const LIGHT_THEME = {
  mode: 'light',
  bg: '#F4F7F5',
  surface: '#FFFFFF',
  surfaceAlt: '#ECF3EF',
  surfaceSoft: '#EAF2ED',
  border: '#DCE5DF',
  borderMuted: '#E5ECE7',
  heroBg: '#FFFFFF',
  heroSurface: '#ECF3EF',
  heroText: '#0F172A',
  heroMuted: '#475569',
  text: '#0F172A',
  textMuted: '#475569',
  textSubtle: '#64748B',
  primary: '#059669',
  primarySoft: '#ECFDF5',
  emerald: '#059669',
  emeraldSoft: '#ECFDF5',
  indigo: '#0284C7',
  indigoSoft: '#E0F2FE',
  amber: '#D97706',
  amberSoft: '#FFF7ED',
  rose: '#DC2626',
  roseSoft: '#FEF2F2',
  shadow: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
};

export const DARK_THEME = {
  mode: 'dark',
  bg: '#0F172A',
  surface: '#111827',
  surfaceAlt: '#1E293B',
  surfaceSoft: '#273449',
  border: '#334155',
  borderMuted: '#1E293B',
  heroBg: '#111827',
  heroSurface: '#1E293B',
  heroText: '#F8FAFC',
  heroMuted: '#94A3B8',
  text: '#F8FAFC',
  textMuted: '#94A3B8',
  textSubtle: '#64748B',
  primary: '#2563EB',
  primarySoft: 'rgba(37, 99, 235, 0.16)',
  emerald: '#22C55E',
  emeraldSoft: 'rgba(34, 197, 94, 0.16)',
  indigo: '#60A5FA',
  indigoSoft: 'rgba(96, 165, 250, 0.16)',
  amber: '#F59E0B',
  amberSoft: 'rgba(245, 158, 11, 0.16)',
  rose: '#EF4444',
  roseSoft: 'rgba(239, 68, 68, 0.16)',
  shadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 4,
  },
};

export function getTheme(mode) {
  return mode === 'dark' ? DARK_THEME : LIGHT_THEME;
}

export const CHART_PALETTE = ['#059669', '#2563EB', '#D97706', '#0284C7', '#8B5CF6', '#EF4444', '#22C55E'];
