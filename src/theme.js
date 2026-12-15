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
  sm: 6,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const TYPO = {
  hero: { fontSize: 32, fontWeight: '800', letterSpacing: -0.7, fontVariant: ['tabular-nums'] },
  h1: { fontSize: 22, fontWeight: '800', letterSpacing: -0.4 },
  h2: { fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  cardTitle: { fontSize: 15, fontWeight: '700', letterSpacing: -0.1 },
  body: { fontSize: 14, fontWeight: '500', lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '600', lineHeight: 17 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase' },
  monoNum: { fontVariant: ['tabular-nums'] },
};

export const LIGHT_THEME = {
  mode: 'light',
  bg: '#F4F8F6',
  sidebarBg: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF3F0',
  surfaceContainer: '#E5EDE8',
  surfaceContainerHigh: '#DCE5DD',
  surfaceHover: '#EDF3F0',
  border: '#D6E2DB',
  borderStrong: '#6F7A71',
  text: '#14231D',
  textMuted: '#455950',
  textSubtle: '#6F7A71',
  primary: '#103A30',
  primaryDark: '#0B2B23',
  primarySoft: '#D8F5E6',
  onPrimarySoft: '#103A30',
  brandSoft: '#D8F5E6',
  brandDeep: '#103A30',
  heroSurface: '#103A30',
  heroBorder: '#1E4F42',
  heroPanel: '#16493D',
  heroText: '#F4FCF8',
  heroMuted: '#C6E2D7',
  heroPositive: '#A1F0C8',
  heroNegative: '#FFC1BD',
  secondary: '#456552',
  secondarySoft: '#D8F5E6',
  emerald: '#103A30',
  emeraldSoft: '#D8F5E6',
  rose: '#BA1A1A',
  roseSoft: '#FFDAD6',
  onRoseSoft: '#93000A',
  amber: '#A15C07',
  amberSoft: '#FEF3C7',
  info: '#1D68B8',
  infoSoft: '#E3F0FF',
  indigo: '#1D68B8',
  indigoSoft: '#E3F0FF',
  sky: '#1D68B8',
  skySoft: '#E3F0FF',
  overlay: 'rgba(20, 35, 29, 0.54)',
  shadow:
    Platform.OS === 'web'
      ? { boxShadow: '0 1px 2px rgba(24,29,25,0.04), 0 6px 18px -8px rgba(24,29,25,0.06)' }
      : {
          shadowColor: '#181D19',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
          elevation: 2,
        },
  shadowStrong:
    Platform.OS === 'web'
      ? { boxShadow: '0 10px 28px -8px rgba(24,29,25,0.14)' }
      : {
          shadowColor: '#181D19',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.12,
          shadowRadius: 16,
          elevation: 5,
        },
};

export const getTheme = () => LIGHT_THEME;

export const CHART_PALETTE = [
  '#103A30',
  '#1D68B8',
  '#A15C07',
  '#BA1A1A',
  '#456552',
  '#185244',
  '#6F7A71',
  '#0F766E',
];

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isSmallMobile = width < 380;
  const isDesktop = width >= 1024;
  const isLargeDesktop = width >= 1400;
  const isTablet = width >= 720 && width < 1024;
  const isMobile = width < 720;
  return {
    width,
    height,
    isSmallMobile,
    isDesktop,
    isLargeDesktop,
    isTablet,
    isMobile,
    isWide: isDesktop || isTablet,
    padX: isDesktop ? 28 : isTablet ? 20 : isSmallMobile ? 12 : 14,
    gridGap: isDesktop ? 16 : 12,
  };
}

export const webCursor = Platform.OS === 'web' ? { cursor: 'pointer' } : null;
