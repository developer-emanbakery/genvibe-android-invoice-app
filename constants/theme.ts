import type { TextStyle, ViewStyle } from 'react-native';
import { Easing } from 'react-native-reanimated';

/**
 * Eman design tokens — a monochrome, editorial system.
 * Every screen reads from here; no hardcoded colours, radii or durations elsewhere.
 */

export const colors = {
  // Neutrals (slightly warm so greys never read as dead)
  black: '#0A0A0A',
  ink: '#121212',
  graphite: '#1E1E1D',
  slate: '#8A8A86',
  muted: '#62625E',
  stone: '#BDBDB8',
  line: '#E8E8E4',
  mist: '#F2F2EF',
  paper: '#FAFAF8',
  white: '#FFFFFF',

  // On-photo text
  onImage: '#FFFFFF',
  onImageMuted: 'rgba(255,255,255,0.74)',
  onImageFaint: 'rgba(255,255,255,0.18)',

  scrim: 'rgba(10,10,10,0.48)',

  // Semantic — kept separate from the monochrome brand
  danger: '#C8261B',
  dangerSoft: '#FCEBE9',
  warning: '#9A5B0B',
  warningSoft: '#FBF1DD',
  success: '#146C43',
  successSoft: '#E4F3EA',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = {
  sheet: 28,
  card: 24,
  field: 18,
  key: 20,
  pill: 999,
} as const;

/** Minimum touch target for one-handed field use. */
export const HIT = 44;

export const fonts = {
  light: 'Outfit_300Light',
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const;

export const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

export const type = {
  display: { fontFamily: fonts.bold, fontSize: 44, lineHeight: 48, letterSpacing: -1.2 },
  displayLight: { fontFamily: fonts.light, fontSize: 44, lineHeight: 48, letterSpacing: -1.2 },
  displayMd: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 38, letterSpacing: -0.9 },
  displayMdLight: { fontFamily: fonts.light, fontSize: 34, lineHeight: 38, letterSpacing: -0.9 },
  title: { fontFamily: fonts.semibold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  headline: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  eyebrow: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 1.4, textTransform: 'uppercase' },
  keypad: { fontFamily: fonts.medium, fontSize: 26, lineHeight: 30 },
  amount: { fontFamily: fonts.bold, fontSize: 48, lineHeight: 54, letterSpacing: -1.4 },
} as const satisfies Record<string, TextStyle>;

export const shadows = {
  soft: { boxShadow: '0 6px 22px rgba(10,10,10,0.08)' },
  float: { boxShadow: '0 12px 34px rgba(10,10,10,0.20)' },
  sheet: { boxShadow: '0 -10px 30px rgba(10,10,10,0.14)' },
} as const satisfies Record<string, ViewStyle>;

/** Soft, slow, damped — no spring bounce. */
export const motion = {
  fast: 140,
  base: 300,
  slow: 440,
  easeOut: Easing.out(Easing.cubic),
  easeInOut: Easing.inOut(Easing.cubic),
} as const;
