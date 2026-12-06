import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { friendlyMessage } from '../../domain/errors';
import { formatMoment, zoneAbbrev } from '../../domain/time';
import type { Code, SpecialStatus } from '../../domain/types';
import { useApp } from '../../state/AppProvider';
import { useLoad } from '../../state/useLoad';
import { Button, Card, Loading, Notice, Pill, Screen, TopBar } from '../../ui/Components';
import { CodeSheet } from '../../ui/CodeSheet';
import { SpecialArt } from '../../ui/Glyphs';
import { colors, radius, type } from '../../ui/theme';

const STATUS: Record<SpecialStatus, { label: string; tone: 'sage' | 'accent' | 'muted' }> = {
  active: { label: 'Active', tone: 'sage' },
  upcoming: { label: 'Not started', tone: 'accent' },
  ended: { label: 'Ended', tone: 'muted' },
  withdrawn: { label: 'Ended', tone: 'muted' },
};

export default function SpecialDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repo, session, bump } = useApp();
  const memberId = session?.role === 'customer' ? session.memberId : undefined;
  const [sheetCode, setSheetCode] = useState<Code | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();

  const { data, error, loading } = useLoad(async () => {
    const special = await repo.getSpecial(id);
    const codes = memberId ? await repo.getCodes(memberId) : [];
    const mine = codes.find((c) => c.kind === 'special' && c.specialId === id) ?? null;
    return { special, mine };
  }, [id, memberId]);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  async function claim() {
    if (!memberId) return;
    setBusy(true);
    setNotice(null);
    try {
      const code = await repo.claimSpecial(memberId, id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      bump();
      setSheetCode(code);
    } catch (e) {
      setNotice(friendlyMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const s = data?.special;
  const now = new Date();
  const status = s ? STATUS[s.status] : null;

  let action: React.ReactNode = null;
  let reason: string | null = null;
  if (s) {
    if (!session) {
      action = <Button label="Join to claim" onPress={() => router.push({ pathname: '/signin', params: { returnTo: `/special/${s.id}` } })} />;
    } else if (!memberId) {
      reason = 'Specials are claimed by members from their own card.';
      action = <Button label="Claim" disabled onPress={() => {}} />;
    } else if (data?.mine) {
      action = <Button label="View my code" variant="secondary" onPress={() => setSheetCode(data.mine)} />;
    } else if (s.status === 'active') {
      action = <Button label="Claim" loading={busy} onPress={() => void claim()} />;
    } else {
      reason = s.status === 'upcoming' ? 'This special has not started yet.' : 'This special has ended.';
      action = <Button label="Claim" disabled onPress={() => {}} />;
    }
  }

  return (
    <Screen
      header={<TopBar title="Special" onBack={goBack} />}
      bottom={
        s ? (
          <View style={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 16 + insets.bottom, gap: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.cream }}>
            {reason ? <Text style={[type.caption, { textAlign: 'center' }]}>{reason}</Text> : null}
            {action}
          </View>
        ) : null
      }
    >
      {loading && !data ? <Loading /> : null}
      {error ? <Notice tone="error">{error === 'We could not find that code.' ? 'We could not find that special.' : error}</Notice> : null}
      {notice ? <Notice tone="error">{notice}</Notice> : null}
      {s && status ? (
        <>
          <View style={{ borderRadius: radius.card, overflow: 'hidden', borderWidth: 1, borderColor: colors.line }}>
            <SpecialArt imagePath={s.imagePath} height={180} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pill label="Special" />
            <Pill label={status.label} tone={status.tone} icon={s.status === 'active' ? 'check' : undefined} />
          </View>
          <Text style={type.display} accessibilityRole="header">
            {s.title}
          </Text>
          <Text style={[type.body, { color: colors.inkMuted }]}>{s.description}</Text>
          <Card tone="alt" style={{ gap: 6 }}>
            <Text style={type.eyebrow}>When</Text>
            {s.startsAt === null && s.endsAt === null ? (
              <Text style={type.bodyStrong}>While it lasts</Text>
            ) : (
              <>
                {s.startsAt ? <Text style={type.bodyStrong}>Starts {formatMoment(s.startsAt, now)} {zoneAbbrev(new Date(s.startsAt))}</Text> : null}
                {s.endsAt ? <Text style={type.bodyStrong}>Ends {formatMoment(s.endsAt, now)} {zoneAbbrev(new Date(s.endsAt))}</Text> : <Text style={type.bodyStrong}>While it lasts</Text>}
              </>
            )}
            <Text style={type.caption}>Times are shop time (Chicago).</Text>
          </Card>
        </>
      ) : null}
      <CodeSheet code={sheetCode} onClose={() => setSheetCode(null)} />
    </Screen>
  );
}
