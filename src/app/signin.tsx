import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { friendlyMessage } from '../domain/errors';
import { formatMemberCode } from '../domain/time';
import { homeFor } from '../state/home';
import { useApp } from '../state/AppProvider';
import { useLoad } from '../state/useLoad';
import { Button, Card, Loading, Notice, Pill, Screen, TextLink, TopBar } from '../ui/Components';
import { Icon, type IconName } from '../ui/Icon';
import { colors, fonts, radius, type } from '../ui/theme';

const DEFAULT_MEMBER = 'mem_001';

function RoleHeader({ icon, title, subtitle }: { icon: IconName; title: string; subtitle: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={22} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={type.section}>{title}</Text>
        <Text style={type.caption}>{subtitle}</Text>
      </View>
    </View>
  );
}

export default function SignIn() {
  const { repo, signIn } = useApp();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { data: members, loading, error: loadError } = useLoad(() => repo.listMembers(), []);
  const [memberId, setMemberId] = useState(DEFAULT_MEMBER);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const chosen = members?.find((m) => m.id === memberId) ?? members?.[0];

  async function go(key: string, req: Parameters<typeof signIn>[0]) {
    setBusy(key);
    setError(null);
    try {
      const s = await signIn(req);
      const target = s.role === 'customer' && returnTo ? returnTo : homeFor(s);
      router.replace(target as never);
    } catch (e) {
      setError(friendlyMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen header={<TopBar title="Sign in" subtitle="Demo only, no password needed" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      {error || loadError ? <Notice tone="error">{error ?? loadError}</Notice> : null}
      {loading ? (
        <Loading />
      ) : (
        <>
          <Card style={{ gap: 16 }}>
            <RoleHeader icon="user" title="Customer" subtitle="See your card, claim specials, redeem rewards" />
            {chosen ? (
              <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.input, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={type.bodyStrong}>{chosen.fullName}</Text>
                  <Text style={[type.caption, { fontFamily: fonts.mono, letterSpacing: 1.5 }]}>{formatMemberCode(chosen.memberCode)}</Text>
                </View>
                <TextLink label={picking ? 'Hide list' : 'Change'} onPress={() => setPicking((p) => !p)} />
              </View>
            ) : null}
            {picking ? (
              <View style={{ borderRadius: radius.input, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
                {members?.map((m, i) => {
                  const on = m.id === memberId;
                  return (
                    <Pressable
                      key={m.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        setMemberId(m.id);
                        setPicking(false);
                      }}
                      style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        minHeight: 48,
                        paddingHorizontal: 12,
                        gap: 12,
                        backgroundColor: on ? colors.accentSoft : pressed ? colors.surfaceAlt : colors.surface,
                        borderTopWidth: i === 0 ? 0 : 1,
                        borderTopColor: colors.line,
                      })}
                    >
                      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.primary : colors.line, alignItems: 'center', justifyContent: 'center' }}>
                        {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary }} /> : null}
                      </View>
                      <Text style={[type.body, { flex: 1 }]}>{m.fullName}</Text>
                      <Text style={[type.caption, { fontFamily: fonts.mono, letterSpacing: 1.2 }]}>{formatMemberCode(m.memberCode)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <Button
              label={chosen ? `Continue as ${chosen.fullName.split(' ')[0]}` : 'Continue as customer'}
              loading={busy === 'customer'}
              disabled={!chosen}
              onPress={() => go('customer', { role: 'customer', memberId: chosen?.id ?? DEFAULT_MEMBER })}
            />
          </Card>

          <Card style={{ gap: 16 }}>
            <RoleHeader icon="store" title="Staff" subtitle="Sam Stamper, at the till" />
            <Pill label="Credit stamps and redeem codes" tone="muted" />
            <Button label="Continue as staff" variant="secondary" loading={busy === 'staff'} onPress={() => go('staff', { role: 'staff' })} />
          </Card>

          <Card style={{ gap: 16 }}>
            <RoleHeader icon="crown" title="Owner" subtitle="Olive Owner, with the numbers" />
            <Pill label="Dashboard and till access" tone="muted" />
            <Button label="Continue as owner" variant="secondary" loading={busy === 'owner'} onPress={() => go('owner', { role: 'owner' })} />
          </Card>
        </>
      )}
    </Screen>
  );
}
