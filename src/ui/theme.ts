import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const colors = {
  cream: '#FFF8EE',
  surface: '#FFFFFF',
  surfaceAlt: '#F6EBDD',
  ink: '#2B1D14',
  inkMuted: '#6E5A4B',
  line: '#E7D8C6',
  primary: '#8A3B12',
  primaryPressed: '#6B2D0D',
  accent: '#E0A030',
  accentSoft: '#FBE9C2',
  sage: '#5F7F5B',
  sageSoft: '#E3EEDF',
  danger: '#B3261E',
  dangerSoft: '#FBE4E2',
  white: '#FFFFFF',
} as const;

export const fonts = {
  display: 'Fraunces_700Bold',
  displaySemi: 'Fraunces_600SemiBold',
  body: 'NunitoSans_400Regular',
  bodySemi: 'NunitoSans_600SemiBold',
  bodyBold: 'NunitoSans_700Bold',
  mono: 'JetBrainsMono_600SemiBold',
} as const;

export const radius = { card: 16, input: 12, button: 12, pill: 999 } as const;
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, color: colors.ink },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.ink },
  section: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 24, color: colors.ink },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.ink },
  bodyStrong: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 24, color: colors.ink },
  caption: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  eyebrow: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.primary,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  code: { fontFamily: fonts.mono, fontSize: 28, lineHeight: 32, letterSpacing: 3.4, color: colors.ink },
} satisfies Record<string, TextStyle>;

export const shadow: ViewStyle = Platform.select<ViewStyle>({
  web: { boxShadow: '0px 2px 12px rgba(43, 29, 20, 0.08)' } as ViewStyle,
  default: {
    shadowColor: '#2B1D14',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
}) as ViewStyle;

export const MOTION_MS = 200;
