import {
  Fraunces_600SemiBold,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import { JetBrainsMono_600SemiBold } from '@expo-google-fonts/jetbrains-mono';
import {
  NunitoSans_400Regular,
  NunitoSans_600SemiBold,
  NunitoSans_700Bold,
} from '@expo-google-fonts/nunito-sans';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '../state/AppProvider';
import { colors } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

function Shell({ fontsReady }: { fontsReady: boolean }) {
  const { ready } = useApp();
  const show = fontsReady && ready;
  useEffect(() => {
    if (show) void SplashScreen.hideAsync();
  }, [show]);
  if (!show) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream } }}>
        <Stack.Screen name="demo-settings" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    NunitoSans_400Regular,
    NunitoSans_600SemiBold,
    NunitoSans_700Bold,
    JetBrainsMono_600SemiBold,
  });
  return (
    <SafeAreaProvider>
      <AppProvider>
        {/* If a font fails to load the app still opens with system fonts. */}
        <Shell fontsReady={loaded || !!error} />
      </AppProvider>
    </SafeAreaProvider>
  );
}
