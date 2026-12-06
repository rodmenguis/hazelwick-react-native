import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

interface GlyphProps {
  size?: number;
  color?: string;
  accent?: string;
}

/** Bun glyph: a disc with a spiral on top. */
export function BunGlyph({ size = 24, color = colors.primary, accent = colors.accent, bleed = false, discFill = true }: GlyphProps & { bleed?: boolean; discFill?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {discFill ? <Circle cx={12} cy={12} r={bleed ? 12 : 10} fill={accent} /> : null}
      <Path
        d="M12 12.2c0-.9.8-1.5 1.6-1.2.9.3 1.2 1.5.6 2.4-.8 1.2-2.7 1.3-3.9.3-1.4-1.2-1.4-3.5 0-4.9 1.7-1.7 4.6-1.5 6.1.5"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

export function CupGlyph({ size = 24, color = colors.primary }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M4 10h12v4.5A4.5 4.5 0 0 1 11.5 19h-3A4.5 4.5 0 0 1 4 14.5V10z" fill={color} fillOpacity={0.12} />
      <Path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H15.6" />
      <Path d="M7 3.5c0 1.2 1.2 1.3 1.2 2.5M11 3.5c0 1.2 1.2 1.3 1.2 2.5" />
    </Svg>
  );
}

export function WheatGlyph({ size = 24, color = colors.primary }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 22V9" />
      <Path d="M12 9c-2.2-.2-3.5-1.7-3.5-3.8 2.2.2 3.5 1.7 3.5 3.8z" fill={color} fillOpacity={0.15} />
      <Path d="M12 9c2.2-.2 3.5-1.7 3.5-3.8-2.2.2-3.5 1.7-3.5 3.8z" fill={color} fillOpacity={0.15} />
      <Path d="M12 14c-2.2-.2-3.5-1.7-3.5-3.8 2.2.2 3.5 1.7 3.5 3.8z" fill={color} fillOpacity={0.15} />
      <Path d="M12 14c2.2-.2 3.5-1.7 3.5-3.8-2.2.2-3.5 1.7-3.5 3.8z" fill={color} fillOpacity={0.15} />
      <Path d="M12 4.2V2" />
    </Svg>
  );
}

export function CookieGlyph({ size = 24, color = colors.primary }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 3a9 9 0 1 0 9 9 4 4 0 0 1-4-4 4 4 0 0 1-5-5z" fill={color} fillOpacity={0.12} />
      <Circle cx={8.5} cy={11} r={1} fill={color} />
      <Circle cx={12} cy={16} r={1} fill={color} />
      <Circle cx={15.5} cy={13} r={1} fill={color} />
      <Circle cx={9} cy={15.5} r={0.6} fill={color} />
    </Svg>
  );
}

export function BrunchGlyph({ size = 24, color = colors.primary }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Rect x={3} y={10} width={18} height={10} rx={2} fill={color} fillOpacity={0.12} />
      <Path d="M7 10a5 5 0 0 1 10 0" />
      <Path d="M12 10v10M3 15h18" />
    </Svg>
  );
}

/** Flat colour tile with a glyph, standing in for the special-*.svg images named in seed.json. */
export function SpecialArt({ imagePath, height = 96 }: { imagePath: string | null; height?: number }) {
  const key = imagePath ?? '';
  const spec = key.includes('coffee')
    ? { bg: colors.sageSoft, ink: colors.sage, Glyph: CupGlyph }
    : key.includes('cookie')
      ? { bg: colors.surfaceAlt, ink: colors.primary, Glyph: CookieGlyph }
      : key.includes('brunch')
        ? { bg: colors.dangerSoft, ink: colors.danger, Glyph: BrunchGlyph }
        : { bg: colors.accentSoft, ink: colors.primary, Glyph: BunGlyph };
  const disc = Math.round(height * 0.62);
  const Glyph = spec.Glyph;
  return (
    <View style={{ height, backgroundColor: spec.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: -18, top: -22, width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.45)' }} />
      <View style={{ position: 'absolute', right: -24, bottom: -34, width: 100, height: 100, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.4)' }} />
      <View style={{ width: disc, height: disc, borderRadius: disc / 2, backgroundColor: 'rgba(255,255,255,0.78)', alignItems: 'center', justifyContent: 'center' }}>
        <Glyph size={Math.round(disc * 0.55)} color={spec.ink} />
      </View>
    </View>
  );
}
