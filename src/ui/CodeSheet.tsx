import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '../state/AppProvider';
import type { Code } from '../domain/types';
import { Button, Pill, Sheet } from './Components';
import { QrCode } from './QrCode';
import { colors, type } from './theme';

export const CODE_TYPE_LABEL: Record<Code['kind'], string> = {
  reward: 'Free treat',
  birthday: 'Birthday treat',
  special: 'Special',
};

/** Bottom sheet that shows a one-time code in large type with a QR, for the till. */
export function CodeSheet({ code, onClose }: { code: Code | null; onClose: () => void }) {
  const { repo } = useApp();
  const [label, setLabel] = useState('');
  // Keep the last code while the sheet slides out.
  const [shown, setShown] = useState<Code | null>(code);

  useEffect(() => {
    if (code) setShown(code);
  }, [code]);

  useEffect(() => {
    if (!shown) return;
    let live = true;
    (async () => {
      try {
        if (shown.kind === 'reward') setLabel((await repo.getSettings()).rewardName);
        else if (shown.kind === 'birthday') setLabel('Birthday treat');
        else if (shown.specialId) setLabel((await repo.getSpecial(shown.specialId)).title);
      } catch {
        if (live) setLabel(CODE_TYPE_LABEL[shown.kind]);
      }
    })();
    return () => {
      live = false;
    };
  }, [shown, repo]);

  return (
    <Sheet visible={!!code} onClose={onClose} title="Your code">
      {shown ? (
        <View style={{ alignItems: 'center', gap: 16 }}>
          <View style={{ alignSelf: 'center' }}>
            <Pill tone={shown.redeemedAt ? 'sage' : 'accent'} label={shown.redeemedAt ? 'Already used' : CODE_TYPE_LABEL[shown.kind]} icon={shown.redeemedAt ? 'check' : undefined} />
          </View>
          <Text accessibilityLabel={`Code ${shown.code.split('').join(' ')}`} selectable style={[type.code, { textAlign: 'center' }]}>
            {shown.code}
          </Text>
          <View style={{ padding: 8, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line }}>
            <QrCode value={shown.code} size={176} />
          </View>
          <View style={{ alignItems: 'center', gap: 2 }}>
            <Text style={type.section}>{label}</Text>
            <Text style={type.caption}>Show this to the till.</Text>
          </View>
          <Button label="Done" variant="secondary" onPress={onClose} style={{ alignSelf: 'stretch' }} />
        </View>
      ) : null}
    </Sheet>
  );
}
