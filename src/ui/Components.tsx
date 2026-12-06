import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from './Icon';
import { colors, fonts, MOTION_MS, radius, shadow, space, type } from './theme';

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => live && setReduced(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

// ------------------------------------------------------------------ layout

export function Screen({
  children,
  scroll = true,
  onRefresh,
  refreshing = false,
  bottom,
  header,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  bottom?: ReactNode;
  header?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {header}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, contentStyle]}>{children}</View>
      )}
      {bottom}
    </SafeAreaView>
  );
}

export function Card({ children, style, tone = 'surface' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'surface' | 'alt' }) {
  return <View style={[styles.card, tone === 'alt' && { backgroundColor: colors.surfaceAlt, borderColor: colors.line }, style]}>{children}</View>;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text accessibilityRole="header" style={type.section}>
        {children}
      </Text>
      {right}
    </View>
  );
}

export function TopBar({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <View style={styles.topBar}>
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={onBack} style={styles.roundBtn}>
          <Icon name="chevronLeft" size={22} />
        </Pressable>
      ) : null}
      <View style={styles.flex}>
        <Text style={[type.title, { fontSize: 22, lineHeight: 28 }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={type.caption} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function TextLink({ label, onPress, icon, tone = 'primary' }: { label: string; onPress: () => void; icon?: IconName; tone?: 'primary' | 'muted' }) {
  const color = tone === 'primary' ? colors.primary : colors.inkMuted;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.textLink, pressed && { opacity: 0.6 }]}
    >
      {icon ? <Icon name={icon} size={18} color={color} /> : null}
      <Text style={[type.bodyStrong, { color, fontSize: 15 }]}>{label}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------------ buttons

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && { backgroundColor: pressed ? colors.primaryPressed : colors.primary },
        variant === 'secondary' && {
          backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
          borderWidth: 1.5,
          borderColor: colors.primary,
        },
        variant === 'ghost' && { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' },
        variant === 'danger' && { backgroundColor: pressed ? colors.dangerSoft : colors.surface, borderWidth: 1.5, borderColor: colors.danger },
        off && { opacity: 0.45 },
        pressed && { transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.white : colors.primary} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={20} color={variant === 'primary' ? colors.white : variant === 'danger' ? colors.danger : colors.primary} /> : null}
          <Text
            style={[
              styles.buttonLabel,
              { color: variant === 'primary' ? colors.white : variant === 'danger' ? colors.danger : colors.primary },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function SmallButton({ label, onPress, tone = 'primary' }: { label: string; onPress: () => void; tone?: 'primary' | 'light' }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.smallButton,
        tone === 'primary' ? { backgroundColor: pressed ? colors.primaryPressed : colors.primary } : { backgroundColor: pressed ? colors.line : colors.surfaceAlt },
      ]}
    >
      <Text style={[styles.smallButtonLabel, { color: tone === 'primary' ? colors.white : colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------------ small pieces

export function Pill({ label, tone = 'accent', icon }: { label: string; tone?: 'accent' | 'sage' | 'muted' | 'danger' | 'primary'; icon?: IconName }) {
  const map = {
    accent: { bg: colors.accentSoft, fg: colors.primaryPressed },
    sage: { bg: colors.sageSoft, fg: '#3F5C3B' },
    muted: { bg: colors.surfaceAlt, fg: colors.inkMuted },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    primary: { bg: colors.primary, fg: colors.white },
  }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: map.bg }]}>
      {icon ? <Icon name={icon} size={13} color={map.fg} strokeWidth={2.4} /> : null}
      <Text style={[styles.pillText, { color: map.fg }]}>{label}</Text>
    </View>
  );
}

export function Notice({ tone, children }: { tone: 'error' | 'success' | 'info'; children: ReactNode }) {
  const map = {
    error: { bg: colors.dangerSoft, fg: colors.danger, icon: 'close' as IconName },
    success: { bg: colors.sageSoft, fg: '#3F5C3B', icon: 'check' as IconName },
    info: { bg: colors.accentSoft, fg: colors.primaryPressed, icon: 'star' as IconName },
  }[tone];
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: map.bg }]}>
      <View style={[styles.noticeIcon, { backgroundColor: map.fg }]}>
        <Icon name={map.icon} size={12} color={colors.white} strokeWidth={3} />
      </View>
      <Text style={[type.body, { color: map.fg, flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 21 }]}>{children}</Text>
    </View>
  );
}

export function StatTile({
  label,
  value,
  tone = 'plain',
  hero,
  caption,
  compact,
}: {
  label: string;
  value: string | number;
  tone?: 'plain' | 'highlight';
  hero?: boolean;
  caption?: string;
  compact?: boolean;
}) {
  return (
    <View
      style={[
        styles.tile,
        compact && { padding: space.m, minHeight: 92 },
        tone === 'highlight' && { backgroundColor: colors.accentSoft, borderColor: colors.accent },
        hero && { backgroundColor: colors.primary, borderColor: colors.primary, paddingVertical: space.xl },
      ]}
    >
      <Text numberOfLines={compact ? 1 : undefined} adjustsFontSizeToFit={compact} minimumFontScale={0.8} style={[type.caption, hero && { color: 'rgba(255,248,238,0.85)' }]}>
        {label}
      </Text>
      <Text
        style={[
          type.display,
          { fontSize: hero ? 52 : 30, lineHeight: hero ? 58 : 36, marginTop: 2 },
          hero && { color: colors.cream },
        ]}
        accessibilityLabel={`${label}: ${value}`}
      >
        {value}
      </Text>
      {caption ? <Text style={[type.caption, hero && { color: 'rgba(255,248,238,0.85)' }]}>{caption}</Text> : null}
    </View>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityLabel={label}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View>
      <Text style={[type.caption, { marginBottom: 6 }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#9C8878"
        {...props}
        onFocus={(e) => {
          setFocus(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          props.onBlur?.(e);
        }}
        style={[styles.input, focus && { borderColor: colors.primary, backgroundColor: colors.surface }, style]}
      />
    </View>
  );
}

export function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const btn = (name: IconName, delta: number, label: string, off: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={off}
      onPress={() => onChange(Math.min(max, Math.max(min, value + delta)))}
      style={({ pressed }) => [styles.stepBtn, pressed && { backgroundColor: colors.line }, off && { opacity: 0.35 }]}
    >
      <Icon name={name} size={20} color={colors.primary} strokeWidth={2.4} />
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      {btn('minus', -1, 'One fewer', value <= min)}
      <Text style={[type.title, { minWidth: 44, textAlign: 'center' }]} accessibilityLabel={`Quantity ${value}`}>
        {value}
      </Text>
      {btn('plus', 1, 'One more', value >= max)}
    </View>
  );
}

// ------------------------------------------------------------------ sheet

export function Sheet({ visible, onClose, children, title }: { visible: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: reduced ? 0 : MOTION_MS + 60,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    } else if (mounted) {
      Animated.timing(progress, {
        toValue: 0,
        duration: reduced ? 0 : MOTION_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start(({ finished }) => finished && setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduced]);

  if (!mounted) return null;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(43,29,20,0.45)', opacity: progress }]}>
          <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <View style={styles.sheetWrap} pointerEvents="box-none">
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 12) + space.l },
              { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }] },
            ]}
          >
            <View style={styles.grabber} />
            <View style={styles.sheetHead}>
              <Text style={[type.title, { flex: 1 }]} accessibilityRole="header">
                {title}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8} style={styles.roundBtn}>
                <Icon name="close" size={20} />
              </Pressable>
            </View>
            {children}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ------------------------------------------------------------------ wordmark

export function Wordmark({ size = 40, color = colors.primary, align = 'center' }: { size?: number; color?: string; align?: 'center' | 'flex-start' }) {
  const dot = Math.max(5, Math.round(size * 0.13));
  const f = { fontFamily: fonts.display, fontSize: size, lineHeight: Math.round(size * 1.1), color } as const;
  return (
    <View accessible accessibilityLabel="Hazelwick Pantry" style={{ alignItems: align }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        <Text style={f}>Hazelw</Text>
        <View>
          <View
            style={{
              position: 'absolute',
              top: Math.round(size * 0.17),
              left: '50%',
              marginLeft: -dot / 2 - 0.5,
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              backgroundColor: colors.accent,
            }}
          />
          <Text style={f}>{'ı'}</Text>
        </View>
        <Text style={f}>ck</Text>
      </View>
      <Text
        style={{
          fontFamily: fonts.bodyBold,
          fontSize: Math.max(11, Math.round(size * 0.3)),
          letterSpacing: Math.max(2.5, size * 0.3 * 0.2),
          color,
          marginTop: -Math.round(size * 0.04),
        }}
      >
        PANTRY
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.cream },
  scrollContent: { padding: space.l, paddingBottom: space.xxl * 1.5, gap: space.l },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: space.l,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingTop: space.s, paddingBottom: space.s, minHeight: 56 },
  roundBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  textLink: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 4 },
  button: {
    minHeight: 48,
    borderRadius: radius.button,
    paddingHorizontal: space.l,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  buttonLabel: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22 },
  smallButton: { minHeight: 36, paddingHorizontal: 16, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  smallButtonLabel: { fontFamily: fonts.bodyBold, fontSize: 14 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  pillText: { fontFamily: fonts.bodyBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.3 },
  notice: { flexDirection: 'row', gap: space.m, padding: space.m, borderRadius: radius.input, alignItems: 'flex-start' },
  noticeIcon: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tile: {
    flex: 1,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.card,
    padding: space.l,
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: 92,
    justifyContent: 'center',
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 240 },
  input: {
    minHeight: 52,
    borderRadius: radius.input,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: space.l,
    fontFamily: fonts.bodySemi,
    fontSize: 18,
    color: colors.ink,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: space.s },
  stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: space.l,
    paddingTop: space.s,
    gap: space.l,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.m },
});
