import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { friendlyMessage } from '../../domain/errors';
import { formatMoment, formatRelative, zoneAbbrev } from '../../domain/time';
import type { ActivityItem, Code, Special } from '../../domain/types';
import { useApp } from '../../state/AppProvider';
import { useLoad } from '../../state/useLoad';
import { Button, Card, Loading, Notice, Pill, Screen, SectionTitle, TextLink } from '../../ui/Components';
import { CodeSheet } from '../../ui/CodeSheet';
import { SpecialArt } from '../../ui/Glyphs';
import { Icon, type IconName } from '../../ui/Icon';
import { StampCard } from '../../ui/StampCard';
import { colors, space, type } from '../../ui/theme';

const ACTIVITY_ICON: Record<ActivityItem['kind'], IconName> = {
  stamp: 'check',
  undo: 'minus',
  reward: 'gift',
  special: 'star',
  birthday: 'gift',
};

export default function CardScreen() {
  const { repo, session, bump, signOut } = useApp();
  const memberId = session?.memberId as string;
  const { width } = useWindowDimensions();
  const [sheetCode, setSheetCode] = useState<Code | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, error, loading, refreshing, refresh } = useLoad(async () => {
    const [member, settings, balance, specials, claims, activity, codes] = await Promise.all([
      repo.getMember(memberId),
      repo.getSettings(),
      repo.getBalance(memberId),
      repo.listActiveSpecials(),
      repo.getClaimedSpecialIds(memberId),
      repo.getActivity(memberId, 5),
      repo.getCodes(memberId),
    ]);
    return { member, settings, balance, specials, claims, activity, codes };
  }, [memberId]);

  const now = new Date();
  const tileW = Math.min(284, Math.round(width * 0.74));

  async function claim(special: Special) {
    setBusyId(special.id);
    setNotice(null);
    try {
      const code = await repo.claimSpecial(memberId, special.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      bump();
      setSheetCode(code);
    } catch (e) {
      setNotice(friendlyMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  function viewCode(special: Special) {
    const c = data?.codes.find((x) => x.kind === 'special' && x.specialId === special.id);
    if (c) setSheetCode(c);
  }

  if (loading && !data) {
    return (
      <Screen scroll={false}>
        <Loading />
      </Screen>
    );
  }

  const first = data?.member.fullName.split(' ')[0] ?? '';

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={type.eyebrow}>Welcome back</Text>
          <Text style={type.display} accessibilityRole="header">
            Hi, {first}
          </Text>
        </View>
        <TextLink tone="muted" icon="logout" label="Sign out" onPress={() => void signOut()} />
      </View>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {notice ? <Notice tone="error">{notice}</Notice> : null}

      {data ? (
        <>
          <StampCard filled={Math.min(data.balance.currentStamps, data.settings.stampsPerCard)} total={data.settings.stampsPerCard} rewardName={data.settings.rewardName} />

          <View style={{ gap: space.m }}>
            <SectionTitle>Specials</SectionTitle>
            {data.specials.length === 0 ? (
              <Card tone="alt">
                <Text style={type.body}>No specials right now. Check back soon.</Text>
              </Card>
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={tileW + space.m}
                decelerationRate="fast"
                style={{ marginHorizontal: -space.l }}
                contentContainerStyle={{ paddingHorizontal: space.l, gap: space.m, paddingVertical: 4 }}
              >
                {data.specials.map((s) => {
                  const claimed = data.claims.includes(s.id);
                  return (
                    <Pressable
                      key={s.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${s.title}. Open details`}
                      onPress={() => router.push(`/special/${s.id}`)}
                      style={({ pressed }) => ({ width: tileW, opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}
                    >
                      <Card style={{ padding: 0, overflow: 'hidden', flex: 1 }}>
                        <SpecialArt imagePath={s.imagePath} height={92} />
                        <View style={{ padding: space.l, gap: 8, flex: 1 }}>
                          <Pill label="Special" />
                          <Text style={[type.section, { minHeight: 24 }]} numberOfLines={1}>
                            {s.title}
                          </Text>
                          <Text style={[type.caption, { minHeight: 36 }]} numberOfLines={2}>
                            {s.description}
                          </Text>
                          <Text style={[type.caption, { color: colors.primary }]}>
                            {s.endsAt ? `Ends ${formatMoment(s.endsAt, now)} ${zoneAbbrev(new Date(s.endsAt))}` : 'While it lasts'}
                          </Text>
                          {claimed ? (
                            <Button label="View code" variant="secondary" onPress={() => viewCode(s)} />
                          ) : (
                            <Button label="Claim" loading={busyId === s.id} onPress={() => void claim(s)} />
                          )}
                        </View>
                      </Card>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>

          <View style={{ gap: space.m }}>
            <SectionTitle>Recent activity</SectionTitle>
            <Card style={{ paddingVertical: 4 }}>
              {data.activity.length === 0 ? (
                <Text style={[type.body, { paddingVertical: 12 }]}>Nothing yet. Your first stamp is waiting.</Text>
              ) : (
                data.activity.map((a, i) => (
                  <View
                    key={a.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 58,
                      borderTopWidth: i === 0 ? 0 : 1,
                      borderTopColor: colors.line,
                    }}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: a.kind === 'stamp' ? colors.accentSoft : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={ACTIVITY_ICON[a.kind]} size={18} color={colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={type.bodyStrong} numberOfLines={1}>
                        {a.title}
                      </Text>
                      <Text style={type.caption}>{formatRelative(a.at, now)}</Text>
                    </View>
                    {a.kind === 'stamp' ? <Text style={[type.bodyStrong, { color: colors.sage }]}>+1</Text> : null}
                  </View>
                ))
              )}
            </Card>
          </View>
        </>
      ) : null}

      <CodeSheet code={sheetCode} onClose={() => setSheetCode(null)} />
    </Screen>
  );
}

