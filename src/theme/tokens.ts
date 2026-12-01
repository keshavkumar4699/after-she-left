/**
 * "Bamboo Night" design tokens: a panda's world after dark. Dark-first; the light theme
 * ("rice paper") is its own set of steps, not an automatic inversion.
 *
 * Colour means something (never decoration):
 *  - primary (jade)  = done / good / progress
 *  - accent (ember)  = wins, streaks, Premium
 *  - spirit (moon)   = the prayer and the panda's magic
 *  - danger (coral)  = a warning or a slip
 * The panda's armor metal (see `league.ts`) is the one material the app owns.
 *
 * Contrast (WCAG): text on bg/surface ≥ 7:1, textMuted ≥ 6:1, textSubtle (placeholders and
 * disabled only) ≥ 3:1, chart marks ≥ 3:1 against the surface, buttons use primaryStrong +
 * onPrimary (≥ 4.5:1).
 */

export type Scheme = 'dark' | 'light';

export interface Palette {
  bg: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  /** Chart marks, ring fills, selected states. */
  primary: string;
  /** Filled buttons and jade text. */
  primaryStrong: string;
  onPrimary: string;
  primarySoft: string;
  /** Ring/meter track: a quiet step of the same jade ramp. */
  track: string;
  /** Earlier-period chart marks: same ramp, still ≥ 3:1 against the surface. */
  primaryMuted: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  spirit: string;
  spiritSoft: string;
  danger: string;
  dangerSoft: string;
  rest: string;
  scrim: string;
  shadow: string;
  heroGradient: [string, string, string];
  prayerGradient: [string, string, string];
  tabBar: string;
}

export const palettes: Record<Scheme, Palette> = {
  dark: {
    bg: '#0A0F0D',
    surface: '#121A17',
    surfaceRaised: '#19231F',
    surfaceSunken: '#0D1411',
    border: '#24312B',
    borderStrong: '#33443C',
    text: '#EEF3EF',
    textMuted: '#9DAEA5',
    textSubtle: '#6A7B72',
    primary: '#3FD68C',
    primaryStrong: '#3FD68C',
    onPrimary: '#062214',
    primarySoft: 'rgba(63, 214, 140, 0.14)',
    track: '#1C3328',
    primaryMuted: '#2A8A5F',
    accent: '#FF9F45',
    onAccent: '#2A1402',
    accentSoft: 'rgba(255, 159, 69, 0.14)',
    spirit: '#8FC8FF',
    spiritSoft: 'rgba(143, 200, 255, 0.14)',
    danger: '#FF7A7A',
    dangerSoft: 'rgba(255, 122, 122, 0.14)',
    rest: '#22302A',
    scrim: 'rgba(3, 7, 5, 0.7)',
    shadow: '#000000',
    heroGradient: ['#14271F', '#11211D', '#0C1A18'],
    prayerGradient: ['#0F2433', '#0E1E22', '#0A1512'],
    tabBar: '#0D1411',
  },
  light: {
    bg: '#F6F7F2',
    surface: '#FFFFFF',
    surfaceRaised: '#FFFFFF',
    surfaceSunken: '#ECEFE6',
    border: '#DFE5DA',
    borderStrong: '#C9D2C3',
    text: '#0E1A14',
    textMuted: '#55655C',
    textSubtle: '#87958C',
    primary: '#16A266',
    primaryStrong: '#0E7F4F',
    onPrimary: '#FFFFFF',
    primarySoft: 'rgba(22, 162, 102, 0.12)',
    track: '#D5EEDF',
    primaryMuted: '#3E9670',
    accent: '#C2630F',
    onAccent: '#FFFFFF',
    accentSoft: 'rgba(255, 159, 69, 0.18)',
    spirit: '#2F6FB0',
    spiritSoft: 'rgba(47, 111, 176, 0.12)',
    danger: '#D14343',
    dangerSoft: 'rgba(209, 67, 67, 0.1)',
    rest: '#E3E8DF',
    scrim: 'rgba(14, 26, 20, 0.42)',
    shadow: '#2B3A32',
    heroGradient: ['#E4F2E9', '#EDF4EC', '#F3F6EC'],
    prayerGradient: ['#E2EEF8', '#EDF4F3', '#F6F7F0'],
    tabBar: '#FFFFFF',
  },
};

/** One spacing scale (4-pt grid), used everywhere. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

/** Rounded shapes: people prefer curves, and so do pandas. */
export const radius = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/** One font family: Nunito (rounded terminals, friendly at every weight). */
export const fonts = {
  regular: 'Nunito_500Medium',
  medium: 'Nunito_600SemiBold',
  semibold: 'Nunito_700Bold',
  bold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
  italic: 'Nunito_500Medium_Italic',
} as const;

export const typography = {
  display: { fontFamily: fonts.black, fontSize: 34, lineHeight: 40, letterSpacing: -0.4 },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  h2: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  h3: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  overline: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase' as const },
  number: { fontFamily: fonts.black, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  hero: { fontFamily: fonts.black, fontSize: 48, lineHeight: 52, letterSpacing: -1 },
  /** Long-form reading: the prayer. */
  reading: { fontFamily: fonts.regular, fontSize: 19, lineHeight: 30 },
  /** Quotes and gentle asides. */
  quote: { fontFamily: fonts.italic, fontSize: 17, lineHeight: 26 },
} as const;

export type TypeVariant = keyof typeof typography;

/** Habit / circumstance color swatches (identity colors, always paired with emoji/icon + name). */
export const SWATCHES = ['#3FD68C', '#8FC8FF', '#FF9F45', '#FF7A7A', '#F2C94C', '#F472B6', '#A3E635', '#5EC8C0'] as const;

/** Motion settles like real objects: springs for things that move, short fades for the rest. */
export const motion = {
  fast: 160,
  base: 240,
  slow: 420,
  spring: { damping: 16, stiffness: 180, mass: 1 },
} as const;
