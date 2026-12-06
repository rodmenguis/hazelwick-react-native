import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion, Pill } from './Components';
import { BunGlyph } from './Glyphs';
import { Icon } from './Icon';
import { colors, fonts, radius, shadow, type } from './theme';

function columnsFor(total: number): number {
  if (total <= 6) return total;
  if (total % 6 === 0) return 6;
  if (total % 5 === 0) return 5;
  return 6;
}

function Slot({ filled, size, drop, delay }: { filled: boolean; size: number; drop: boolean; delay: number }) {
  const anim = useRef(new Animated.Value(drop ? 0 : 1)).current;
  useEffect(() => {
    if (!drop) {
      anim.setValue(1);
      return;
    }
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 350,
      delay,
      easing: Easing.out(Easing.back(1.8)),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [drop, anim, delay]);

  if (!filled) {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <View style={{ opacity: 0.35 }}>
          <BunGlyph size={Math.round(size * 0.9)} color={colors.line} discFill={false} />
        </View>
      </View>
    );
  }
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        opacity: anim.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
        transform: [
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-26, 0] }) },
          { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1.7, 1] }) },
        ],
      }}
    >
      <BunGlyph size={size} bleed />
    </Animated.View>
  );
}

export function StampCard({ filled, total, rewardName }: { filled: number; total: number; rewardName: string }) {
  const reduced = useReducedMotion();
  const unlocked = filled >= total && total > 0;
  const prev = useRef<number | null>(null);
  const [dropFrom, setDropFrom] = useState<number | null>(null);
  const pulse = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (prev.current !== null && filled > prev.current && !reduced) {
      setDropFrom(prev.current);
      if (filled >= total) {
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1, duration: 280, delay: 380, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }),
          Animated.timing(pulse, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }),
        ]).start();
      }
    } else {
      setDropFrom(null);
    }
    prev.current = filled;
  }, [filled, total, reduced, pulse]);

  const cols = columnsFor(total);
  const gap = 10;
  const inner = Math.max(0, width - 2 * 20 - 2);
  const size = inner > 0 ? Math.min(52, Math.floor((inner - gap * (cols - 1)) / cols)) : 40;
  const rows: number[][] = [];
  for (let i = 0; i < total; i += cols) rows.push(Array.from({ length: Math.min(cols, total - i) }, (_, j) => i + j));

  return (
    <Animated.View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Stamp card, ${Math.min(filled, total)} of ${total}. ${unlocked ? 'Reward ready.' : ''} ${rewardName}`}
      style={[
        styles.card,
        unlocked && styles.cardUnlocked,
        { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }] },
      ]}
    >
      <View style={styles.head}>
        <Text style={type.eyebrow}>Your stamp card</Text>
        {unlocked ? <Pill tone="primary" label="Reward ready" icon="check" /> : null}
      </View>
      <View style={{ gap, alignItems: 'center', marginVertical: 18 }}>
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row', gap }}>
            {row.map((i) => (
              <Slot key={i} size={size} filled={i < filled} drop={dropFrom !== null && i >= dropFrom && i < filled} delay={(i - (dropFrom ?? 0)) * 90} />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.foot}>
        <View style={{ flex: 1 }}>
          <Text style={[type.title, { fontSize: 28, lineHeight: 32 }]}>
            {Math.min(filled, total)} <Text style={{ fontFamily: fonts.body, fontSize: 18, color: colors.inkMuted }}>of {total}</Text>
          </Text>
        </View>
        <View style={styles.reward}>
          <Icon name="gift" size={16} color={colors.primary} />
          <Text style={[type.caption, { color: colors.primaryPressed }]} numberOfLines={1}>
            {rewardName}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  },
  cardUnlocked: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: '#FFFBF2',
    ...Platform.select({
      web: { boxShadow: '0px 0px 28px rgba(224, 160, 48, 0.45)' } as object,
      default: { shadowColor: colors.accent, shadowOpacity: 0.55, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
    }),
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 24 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accentSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, maxWidth: '62%' },
});
