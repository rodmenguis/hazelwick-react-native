import * as Haptics from 'expo-haptics';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { ERROR_MESSAGES, friendlyMessage, isAppError } from '../domain/errors';
import { formatMemberCode } from '../domain/time';
import type { CodeLookup, MemberLookup } from '../domain/types';
import { useApp } from '../state/AppProvider';
import { Button, Card, Field, Notice, Pill, Screen, Sheet, SmallButton, Stepper, TopBar } from '../ui/Components';
import { Icon } from '../ui/Icon';
import { colors, fonts, radius, type } from '../ui/theme';

type Confirming = 'credit' | 'undo' | null;

export default function Till() {
  const { repo, session, signOut, bump } = useApp();
  const [input, setInput] = useState('');
  const [member, setMember] = useState<MemberLookup | null>(null);
  const [codeResult, setCodeResult] = useState<CodeLookup | null>(null);
  const [redeemedLabel, setRedeemedLabel] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [confirmValue, setConfirmValue] = useState('');
  const [confirmError, setConfirmError] = useState<string | null>(null);

  if (!session || session.role === 'customer') return <Redirect href="/" />;
  const staffId = session.staffId as string;

  function reset() {
    setInput('');
    setMember(null);
    setCodeResult(null);
    setRedeemedLabel(null);
    setQty(1);
    setError(null);
    setSuccess(null);
  }

  async function look(raw: string, keepSuccess = false) {
    setBusy('lookup');
    setError(null);
    if (!keepSuccess) setSuccess(null);
    setRedeemedLabel(null);
    try {
      const r = await repo.lookup(staffId, raw);
      if (r.type === 'member') {
        setMember(r);
        setCodeResult(null);
        setQty((q) => Math.min(q, r.maxStampsPerOrder));
      } else {
        setCodeResult(r);
        setMember(null);
        if (r.redeemed) setError(ERROR_MESSAGES.ALREADY_REDEEMED);
      }
    } catch (e) {
      setMember(null);
      setCodeResult(null);
      setError(friendlyMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function credit(confirmCode?: string) {
    if (!member) return;
    setBusy('credit');
    setError(null);
    setSuccess(null);
    try {
      const r = await repo.creditStamps({ staffId, memberCode: member.member.memberCode, qty, confirmCode });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      bump();
      setConfirming(null);
      setConfirmValue('');
      setSuccess(`Added ${qty} ${qty === 1 ? 'stamp' : 'stamps'} for ${r.member.fullName}. Now ${r.balance.currentStamps} of ${member.stampsPerCard}.`);
      setQty(1);
      await look(member.member.memberCode, true);
    } catch (e) {
      if (isAppError(e) && e.token === 'CONFIRM_REQUIRED' && !confirmCode) {
        setConfirmError(null);
        setConfirming('credit');
      } else if (confirming) {
        setConfirmError(friendlyMessage(e));
      } else {
        setError(friendlyMessage(e));
      }
    } finally {
      setBusy(null);
    }
  }

  async function undo(confirmCode: string) {
    if (!member) return;
    setBusy('undo');
    try {
      const r = await repo.undoStamp({ staffId, memberCode: member.member.memberCode, confirmCode });
      bump();
      setConfirming(null);
      setConfirmValue('');
      setError(null);
      setSuccess(`Last stamp removed. Now ${r.balance.currentStamps} of ${member.stampsPerCard}.`);
      await look(member.member.memberCode, true);
    } catch (e) {
      setConfirming(null);
      setConfirmValue('');
      setSuccess(null);
      setError(friendlyMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function redeem() {
    if (!codeResult) return;
    setBusy('redeem');
    setError(null);
    try {
      const r = await repo.redeemCode(staffId, codeResult.code.code);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      bump();
      setRedeemedLabel(r.label);
      setCodeResult(null);
    } catch (e) {
      setError(friendlyMessage(e));
    } finally {
      setBusy(null);
    }
  }

  function submitConfirm() {
    if (!confirmValue.trim()) {
      setConfirmError('Enter your code to continue.');
      return;
    }
    setConfirmError(null);
    if (confirming === 'credit') void credit(confirmValue.trim());
    else void undo(confirmValue.trim());
  }

  const home = !member && !codeResult && !redeemedLabel;
  const pct = member ? Math.min(100, Math.round((member.balance.currentStamps / member.stampsPerCard) * 100)) : 0;

  return (
    <Screen
      header={
        <TopBar
          title="Till"
          subtitle={session.displayName}
          right={
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {session.role === 'owner' ? <SmallButton tone="light" label="Numbers" onPress={() => router.replace('/owner/numbers')} /> : null}
              <SmallButton tone="light" label="Sign out" onPress={() => void signOut()} />
            </View>
          }
        />
      }
    >
      {success ? <Notice tone="success">{success}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      {home ? (
        <View style={{ gap: 20 }}>
          <View style={{ alignItems: 'center', gap: 6, paddingTop: 8 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="store" size={30} color={colors.primary} />
            </View>
            <Text style={[type.display, { textAlign: 'center' }]} accessibilityRole="header">
              Next customer, please
            </Text>
            <Text style={[type.body, { textAlign: 'center', color: colors.inkMuted }]}>Type the member code or a reward code to begin.</Text>
          </View>
          <Card style={{ gap: 14 }}>
            <Field
              label="Code"
              placeholder="482 193 or RDM-XXXX"
              value={input}
              onChangeText={setInput}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => void look(input)}
            />
            <Button label="Look up" icon="search" loading={busy === 'lookup'} disabled={!input.trim()} onPress={() => void look(input)} />
          </Card>
        </View>
      ) : null}

      {member ? (
        <Card style={{ gap: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.cream }}>{member.member.fullName.charAt(0)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={type.title} numberOfLines={1}>
                {member.member.fullName}
              </Text>
              <Text style={{ fontFamily: fonts.mono, fontSize: 15, letterSpacing: 1.8, color: colors.inkMuted }}>{formatMemberCode(member.member.memberCode)}</Text>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={type.caption}>Stamps</Text>
              <Text style={type.bodyStrong}>
                {member.balance.currentStamps} of {member.stampsPerCard}
              </Text>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
              <View style={{ width: `${pct}%`, height: '100%', backgroundColor: colors.accent, borderRadius: 5 }} />
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1, backgroundColor: member.balance.rewardsAvailable > 0 ? colors.accentSoft : colors.surfaceAlt, borderRadius: radius.input, padding: 12 }}>
              <Text style={type.caption}>Rewards available</Text>
              <Text style={[type.title, { fontSize: 26 }]}>{member.balance.rewardsAvailable}</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.input, padding: 12 }}>
              <Text style={type.caption}>To next treat</Text>
              <Text style={[type.title, { fontSize: 26 }]}>{member.toNextTreat}</Text>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text style={[type.caption, { textAlign: 'center' }]}>How many stamps?</Text>
            <Stepper value={qty} min={1} max={member.maxStampsPerOrder} onChange={setQty} />
          </View>

          <View style={{ gap: 10 }}>
            <Button label={qty > 1 ? `Credit ${qty} stamps` : 'Credit stamp'} icon="plus" loading={busy === 'credit'} onPress={() => void credit()} />
            <Button
              label="Undo last stamp"
              variant="secondary"
              onPress={() => {
                setConfirmValue('');
                setConfirmError(null);
                setConfirming('undo');
              }}
            />
            <Button label="Cancel" variant="ghost" onPress={reset} />
          </View>
        </Card>
      ) : null}

      {codeResult ? (
        <Card style={{ gap: 18 }}>
          <View style={{ gap: 8 }}>
            <Pill label={codeResult.redeemed ? 'Already used' : 'Ready to redeem'} tone={codeResult.redeemed ? 'muted' : 'accent'} />
            <Text style={type.display}>{codeResult.label}</Text>
            <Text style={type.body}>For {codeResult.memberName}</Text>
            <Text style={{ fontFamily: fonts.mono, fontSize: 18, letterSpacing: 2.2, color: colors.inkMuted }}>{codeResult.code.code}</Text>
          </View>
          <View style={{ gap: 10 }}>
            {!codeResult.redeemed ? <Button label="Mark as redeemed" icon="check" loading={busy === 'redeem'} onPress={() => void redeem()} /> : null}
            <Button label={codeResult.redeemed ? 'Next customer' : 'Cancel'} variant={codeResult.redeemed ? 'primary' : 'ghost'} onPress={reset} />
          </View>
        </Card>
      ) : null}

      {redeemedLabel ? (
        <Card style={{ gap: 18, alignItems: 'center' }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.sageSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={36} color={colors.sage} strokeWidth={2.6} />
          </View>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Text style={[type.display, { color: colors.sage }]} accessibilityRole="header">
              Redeemed
            </Text>
            <Text style={type.body}>{redeemedLabel}</Text>
          </View>
          <Button label="Next customer" onPress={reset} style={{ alignSelf: 'stretch' }} />
        </Card>
      ) : null}

      <Sheet visible={confirming !== null} onClose={() => setConfirming(null)} title="Confirm it is you">
        <View style={{ gap: 14 }}>
          <Text style={[type.body, { color: colors.inkMuted }]}>
            {confirming === 'credit'
              ? 'This member was stamped a moment ago. Enter your code to confirm.'
              : 'Enter your code to remove the last stamp.'}
          </Text>
          <Field label="Your sign-in code" value={confirmValue} onChangeText={setConfirmValue} secureTextEntry autoCapitalize="characters" autoCorrect={false} onSubmitEditing={submitConfirm} placeholder="HP-XXXX-XXXX" />
          {confirmError ? <Notice tone="error">{confirmError}</Notice> : null}
          <Button label="Confirm" loading={busy === 'credit' || busy === 'undo'} onPress={submitConfirm} />
          <Button label="Cancel" variant="ghost" onPress={() => setConfirming(null)} />
        </View>
      </Sheet>
    </Screen>
  );
}
