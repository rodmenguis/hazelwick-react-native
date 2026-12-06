import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { friendlyMessage } from '../../domain/errors';
import { formatRelative } from '../../domain/time';
import type { Code } from '../../domain/types';
import { useApp } from '../../state/AppProvider';
import { useLoad } from '../../state/useLoad';
import { Button, Card, Loading, Notice, Pill, Screen, SectionTitle, SmallButton, StatTile, TextLink } from '../../ui/Components';
import { CODE_TYPE_LABEL, CodeSheet } from '../../ui/CodeSheet';
import { colors, fonts, space, type } from '../../ui/theme';

export default function RewardsScreen() {
  const { repo, session, bump } = useApp();
  const memberId = session?.memberId as string;
  const [sheetCode, setSheetCode] = useState<Code | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'reward' | 'birthday' | null>(null);

  const { data, error, loading, refreshing, refresh } = useLoad(async () => {
    const [settings, balance, codes, activity, birthday] = await Promise.all([
      repo.getSettings(),
      repo.getBalance(memberId),
      repo.getCodes(memberId),
      repo.getActivity(memberId, 100),
      repo.isBirthdayTreatAvailable(memberId),
    ]);
    return { settings, balance, codes, activity, birthday };
  }, [memberId]);

  async function run(kind: 'reward' | 'birthday') {
    setBusy(kind);
    setNotice(null);
    try {
      const code = kind === 'reward' ? await repo.redeemReward(memberId) : await repo.claimBirthday(memberId);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      bump();
      setSheetCode(code);
    } catch (e) {
      setNotice(friendlyMessage(e));
    } finally {
      setBusy(null);
    }
  }

  if (loading && !data) {
    return (
      <Screen scroll={false}>
        <Loading />
      </Screen>
    );
  }

  const now = new Date();
  const per = data?.settings.stampsPerCard ?? 12;
  const current = data?.balance.currentStamps ?? 0;
  const available = data?.balance.rewardsAvailable ?? 0;
  const remaining = Math.max(0, per - current);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <View>
        <Text style={type.eyebrow}>Your rewards</Text>
        <Text style={type.display} accessibilityRole="header">
          Rewards
        </Text>
      </View>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {notice ? <Notice tone="error">{notice}</Notice> : null}

      {data ? (
        <>
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <StatTile compact label="Stamps now" value={data.balance.currentStamps} />
            <StatTile compact label="Total earned" value={data.balance.totalEarned} />
            <StatTile compact label="Available" value={data.balance.rewardsAvailable} tone={available > 0 ? 'highlight' : 'plain'} />
          </View>
          {available > 0 ? <Text style={[type.caption, { textAlign: 'center', fontSize: 14 }]}>Ready: {data.settings.rewardName}</Text> : null}

          <View style={{ gap: space.m }}>
            <Button label="Redeem reward" icon="gift" disabled={available < 1} loading={busy === 'reward'} onPress={() => void run('reward')} />
            {available < 1 ? (
              <Text style={[type.caption, { textAlign: 'center', fontSize: 14 }]}>
                {remaining} more {remaining === 1 ? 'stamp' : 'stamps'} to unlock your treat.
              </Text>
            ) : null}
            {data.birthday ? <Button label="Birthday treat" icon="cake" variant="secondary" loading={busy === 'birthday'} onPress={() => void run('birthday')} /> : null}
          </View>

          <View style={{ gap: space.m }}>
            <SectionTitle>Your codes</SectionTitle>
            {data.codes.length === 0 ? (
              <Card tone="alt">
                <Text style={type.body}>No codes yet. Redeem a reward or claim a special to get one.</Text>
              </Card>
            ) : (
              <Card style={{ paddingVertical: 4 }}>
                {data.codes.map((c, i) => (
                  <View
                    key={c.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.line }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontFamily: fonts.mono, fontSize: 16, letterSpacing: 1.9, color: colors.ink }} numberOfLines={1}>
                        {c.code}
                      </Text>
                      <Text style={type.caption}>
                        {CODE_TYPE_LABEL[c.kind]}, {formatRelative(c.createdAt, now)}
                      </Text>
                    </View>
                    {c.redeemedAt ? (
                      <View style={{ alignSelf: 'center' }}>
                        <Pill tone="sage" label="Used" icon="check" />
                      </View>
                    ) : null}
                    <SmallButton label="Show" tone={c.redeemedAt ? 'light' : 'primary'} onPress={() => setSheetCode(c)} />
                  </View>
                ))}
              </Card>
            )}
          </View>

          <View style={{ gap: space.m }}>
            <SectionTitle>History</SectionTitle>
            <Card style={{ paddingVertical: 4 }}>
              {data.activity.length === 0 ? (
                <Text style={[type.body, { paddingVertical: 12 }]}>Nothing yet.</Text>
              ) : (
                data.activity.map((a, i) => (
                  <View
                    key={a.id}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.line }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[type.body, { fontFamily: fonts.bodySemi }]} numberOfLines={2}>
                        {a.title}
                      </Text>
                      <Text style={type.caption}>{formatRelative(a.at, now)}</Text>
                    </View>
                    {a.delta !== null ? (
                      <Text style={[type.bodyStrong, { color: a.delta > 0 ? colors.sage : colors.danger }]}>
                        {a.delta > 0 ? `+${a.delta}` : a.delta}
                      </Text>
                    ) : null}
                  </View>
                ))
              )}
            </Card>
          </View>

          <View style={{ alignItems: 'center' }}>
            <TextLink tone="muted" icon="sliders" label="Demo settings" onPress={() => router.push('/demo-settings')} />
          </View>
        </>
      ) : null}

      <CodeSheet code={sheetCode} onClose={() => setSheetCode(null)} />
    </Screen>
  );
}
