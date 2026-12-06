import { Redirect, router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppProvider';
import { useLoad } from '../../state/useLoad';
import { Loading, Notice, Screen, SectionTitle, SmallButton, StatTile, TextLink, TopBar } from '../../ui/Components';
import { Icon, type IconName } from '../../ui/Icon';
import { colors, fonts, space, type } from '../../ui/theme';

const TABS: { key: string; label: string; icon: IconName; enabled: boolean }[] = [
  { key: 'numbers', label: 'Numbers', icon: 'chart', enabled: true },
  { key: 'staff', label: 'Staff', icon: 'users', enabled: false },
  { key: 'specials', label: 'Specials', icon: 'star', enabled: false },
  { key: 'rewards', label: 'Rewards', icon: 'gift', enabled: false },
  { key: 'activity', label: 'Activity', icon: 'list', enabled: false },
  { key: 'customers', label: 'Customers', icon: 'user', enabled: false },
];

function OwnerTabBar() {
  return (
    <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8, paddingVertical: 6, flexGrow: 1, justifyContent: 'space-between' }}>
        {TABS.map((t) => {
          const active = t.key === 'numbers';
          const color = active ? colors.primary : colors.inkMuted;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active, disabled: !t.enabled }}
              accessibilityLabel={t.enabled ? t.label : `${t.label}, skipped in demo`}
              disabled={!t.enabled}
              style={{ minWidth: 76, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: t.enabled ? 1 : 0.45, paddingHorizontal: 6 }}
            >
              <Icon name={t.icon} size={22} color={color} />
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 12, color }}>{t.label}</Text>
              {!t.enabled ? <Text style={{ fontFamily: fonts.body, fontSize: 9, color: colors.inkMuted }}>Skipped in demo</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function OwnerNumbers() {
  const { repo, session, signOut } = useApp();
  const staffId = session?.staffId as string;
  const { data, error, loading, refreshing, refresh } = useLoad(() => repo.getOwnerNumbers(staffId), [staffId]);

  if (!session || session.role !== 'owner') return <Redirect href="/" />;

  return (
    <Screen
      onRefresh={refresh}
      refreshing={refreshing}
      header={
        <TopBar
          title="Numbers"
          subtitle={session.displayName}
          right={<SmallButton tone="light" label="Sign out" onPress={() => void signOut()} />}
        />
      }
      bottom={<OwnerTabBar />}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={type.eyebrow}>The shop at a glance</Text>
        <TextLink icon="store" label="Open till" onPress={() => router.push('/till')} />
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {loading && !data ? <Loading /> : null}
      {data ? (
        <>
          <StatTile hero label="Members" value={data.members} />
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <StatTile label="New this week" value={data.newThisWeek} />
            <StatTile label="Active in 30 days" value={data.active30d} />
          </View>

          <SectionTitle>Stamps</SectionTitle>
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <StatTile label="Today" value={data.stampsToday} />
            <StatTile label="Last 7 days" value={data.stamps7d} />
            <StatTile label="Last 30 days" value={data.stamps30d} />
          </View>

          <SectionTitle>Redeemed</SectionTitle>
          <View style={{ flexDirection: 'row', gap: space.m }}>
            <StatTile label="Rewards" value={data.rewardsRedeemed} tone="highlight" />
            <StatTile label="Birthday treats" value={data.birthdaysRedeemed} />
            <StatTile label="Specials" value={data.specialsRedeemed} />
          </View>
        </>
      ) : null}
    </Screen>
  );
}
