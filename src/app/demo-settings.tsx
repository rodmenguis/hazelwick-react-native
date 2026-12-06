import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { friendlyMessage } from '../domain/errors';
import { useApp } from '../state/AppProvider';
import { Button, Card, Field, Notice, Screen, TopBar } from '../ui/Components';
import { colors, type } from '../ui/theme';

export default function DemoSettingsScreen() {
  const { demo, setDemo, resetDemo, repo } = useApp();
  const [useServer, setUseServer] = useState(demo.useServer);
  const [baseUrl, setBaseUrl] = useState(demo.baseUrl);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<'save' | 'reset' | null>(null);

  useEffect(() => {
    setUseServer(demo.useServer);
    setBaseUrl(demo.baseUrl);
  }, [demo.useServer, demo.baseUrl]);

  const urlProblem = useServer && !/^https?:\/\/.+/i.test(baseUrl.trim());

  async function save() {
    setBusy('save');
    try {
      await setDemo({ useServer, baseUrl: baseUrl.trim() });
      setMessage({ tone: 'success', text: useServer ? 'Saved. The app will use that server. You have been signed out.' : 'Saved. The app runs fully offline.' });
    } catch (e) {
      setMessage({ tone: 'error', text: friendlyMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  async function reset() {
    setBusy('reset');
    try {
      await resetDemo();
      setMessage({ tone: 'success', text: 'Demo data restored from the seed. You have been signed out.' });
    } catch (e) {
      setMessage({ tone: 'error', text: friendlyMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen header={<TopBar title="Demo settings" subtitle={repo.kind === 'local' ? 'Running offline' : 'Using a server'} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={type.section}>Use server</Text>
            <Text style={type.caption}>Off by default. When off, nothing leaves this device.</Text>
          </View>
          <Switch
            accessibilityLabel="Use server"
            value={useServer}
            onValueChange={setUseServer}
            trackColor={{ false: colors.line, true: colors.primary }}
            thumbColor={colors.white}
          />
        </View>
        <Field
          label="Server address"
          placeholder="http://192.168.1.20:3000"
          value={baseUrl}
          onChangeText={setBaseUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          editable={useServer}
          style={!useServer ? { opacity: 0.5 } : undefined}
        />
        {urlProblem ? <Text style={[type.caption, { color: colors.danger }]}>Start the address with http:// or https://</Text> : null}
        <Button label="Save" loading={busy === 'save'} disabled={urlProblem} onPress={() => void save()} />
      </Card>

      <Card style={{ gap: 14 }}>
        <View>
          <Text style={type.section}>Reset demo data</Text>
          <Text style={type.caption}>Puts members, stamps, specials and codes back to the starting data and signs you out.</Text>
        </View>
        <Button label="Reset demo data" variant="danger" loading={busy === 'reset'} onPress={() => void reset()} />
      </Card>

      <Text style={[type.caption, { textAlign: 'center' }]}>Hazelwick Pantry is a fictional cafe used for portfolio demos.</Text>
    </Screen>
  );
}
