import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppProvider';
import { Icon } from '../../ui/Icon';
import { colors, fonts } from '../../ui/theme';

export default function CustomerLayout() {
  const { session } = useApp();
  const insets = useSafeAreaInsets();
  if (!session || session.role !== 'customer') return <Redirect href="/" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarLabelStyle: { fontFamily: fonts.bodyBold, fontSize: 12, marginTop: 2 },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: 60 + (Platform.OS === 'web' ? 0 : insets.bottom),
          paddingTop: 6,
          paddingBottom: Platform.OS === 'web' ? 6 : Math.max(insets.bottom, 6),
        },
        sceneStyle: { backgroundColor: colors.cream },
      }}
    >
      <Tabs.Screen
        name="card"
        options={{ title: 'Card', tabBarIcon: ({ color }) => <Icon name="card" size={24} color={String(color)} /> }}
      />
      <Tabs.Screen
        name="rewards"
        options={{ title: 'Rewards', tabBarIcon: ({ color }) => <Icon name="gift" size={24} color={String(color)} /> }}
      />
    </Tabs>
  );
}
