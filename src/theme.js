import { Platform, useWindowDimensions } from 'react-native';

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const TYPO = {
  hero: { fontSize: 32, fontWeight: '900', letterSpacing: -0.7, fontVariant: ['tabular-nums'] },
  h1: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  h2: { fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  cardTitle: { fontSize: 15, fontWeight: '800', letterSpacing: -0.1 },
  body: { fontSize: 14, fontWeight: '500', lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '600', lineHeight: 17 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' },
  monoNum: { fontVariant: ['tabular-nums'] },
};

export const LIGHT_THEME = {
  mode: 'light',
  bg: '#F5F7F6',
  sidebarBg: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF2F0',
  surfaceHover: '#F8FAF9',
  border: '#E2E8E5',
  borderStrong: '#CBD5D1',
  text: '#0C1612',
  textMuted: '#475569',
  textSubtle: '#64748B',
  primary: '#059669',
  primaryDark: '#047857',
  primarySoft: '#ECFDF5',
  emerald: '#059669',
  emeraldSoft: '#ECFDF5',
  rose: '#E11D48',
  roseSoft: '#FFF1F2',
  amber: '#D97706',
  amberSoft: '#FFFBEB',
  indigo: '#4F46E5',
  indigoSoft: '#EEF2FF',
  sky: '#0284C7',
  skySoft: '#E0F2FE',
  overlay: 'rgba(12, 22, 18, 0.55)',
  shadow:
    Platform.OS === 'web'
      ? { boxShadow: '0 1px 3px rgba(12,22,18,0.05), 0 8px 24px -10px rgba(12,22,18,0.08)' }
      : {
          shadowColor: '#0C1612',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 3,
        },
  shadowStrong:
    Platform.OS === 'web'
      ? { boxShadow: '0 10px 30px -8px rgba(12,22,18,0.14)' }
      : {
          shadowColor: '#0C1612',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.14,
          shadowRadius: 18,
          elevation: 6,
        },
};

export const getTheme = () => LIGHT_THEME;

export const CHART_PALETTE = [
  '#059669',
  '#3B82F6',
  '#F59E0B',
  '#8B5CF6',
  '#E11D48',
  '#06B6D4',
  '#EC4899',
  '#14B8A6',
];

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 720 && width < 1024;
  const isMobile = width < 720;
  return {
    width,
    height,
    isDesktop,
    isTablet,
    isMobile,
    isWide: isDesktop || isTablet,
    padX: isDesktop ? 28 : isTablet ? 20 : 14,
    gridGap: isDesktop ? 16 : 12,
  };
}

export const webCursor = Platform.OS === 'web' ? { cursor: 'pointer' } : null;
