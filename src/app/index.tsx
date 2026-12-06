import { Redirect, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { homeFor } from '../state/home';
import { useApp } from '../state/AppProvider';
import { useLoad } from '../state/useLoad';
import { Button, TextLink, Wordmark } from '../ui/Components';
import { BunGlyph, CookieGlyph, CupGlyph, WheatGlyph } from '../ui/Glyphs';
import { colors, type } from '../ui/theme';

export default function Welcome() {
  const { session, repo } = useApp();
  const { data: settings } = useLoad(() => repo.getSettings(), []);

  if (session) return <Redirect href={homeFor(session) as never} />;

  const headline = settings?.welcomeHeadline ?? 'Twelve stamps. One warm bun.';
  const per = settings?.stampsPerCard ?? 12;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.hero}>
        <View style={[styles.blob, { width: 280, height: 280, borderRadius: 140, top: -70, right: -90, backgroundColor: colors.accentSoft }]} />
        <View style={[styles.blob, { width: 180, height: 180, borderRadius: 90, bottom: -30, left: -60, backgroundColor: colors.surfaceAlt }]} />
        <View style={styles.bunDisc}>
          <BunGlyph size={116} />
        </View>
        <View style={[styles.float, { left: '14%', top: '16%' }]}>
          <WheatGlyph size={34} color={colors.sage} />
        </View>
        <View style={[styles.float, { right: '13%', top: '22%' }]}>
          <CupGlyph size={34} />
        </View>
        <View style={[styles.float, { right: '20%', bottom: '14%' }]}>
          <CookieGlyph size={30} color={colors.primary} />
        </View>
      </View>

      <View style={styles.body}>
        <Wordmark size={44} />
        <View style={{ gap: 8, alignItems: 'center' }}>
          <Text style={[type.display, { textAlign: 'center' }]} accessibilityRole="header">
            {headline}
          </Text>
          <Text style={[type.body, { textAlign: 'center', color: colors.inkMuted }]}>
            Get a stamp with every order. Fill {per} and your bun is on us.
          </Text>
        </View>
        <View style={{ alignSelf: 'stretch', gap: 12 }}>
          <Button label="Join the club" onPress={() => router.push('/signin')} />
          <Button label="I already have an account" variant="secondary" onPress={() => router.push('/signin')} />
        </View>
        <View style={{ alignItems: 'center' }}>
          <TextLink tone="muted" icon="sliders" label="Demo settings" onPress={() => router.push('/demo-settings')} />
          <Text style={[type.caption, { textAlign: 'center', fontSize: 12 }]}>
            Hazelwick Pantry is a fictional cafe made for a portfolio demo.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  hero: { flex: 1, minHeight: 190, maxHeight: 330, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  blob: { position: 'absolute' },
  bunDisc: {
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    boxShadow: '0px 8px 28px rgba(138, 59, 18, 0.16)',
  },
  float: { position: 'absolute', width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  body: { paddingHorizontal: 24, paddingBottom: 12, gap: 20, alignItems: 'center', maxWidth: 520, width: '100%', alignSelf: 'center' },
});
