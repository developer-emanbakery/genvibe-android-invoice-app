import '../global.css';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  Outfit_300Light,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { colors } from '@/constants/theme';
import { InvoicingProvider } from '@/features/invoicing/store';
import { ToastProvider } from '@/components/ui/toast';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useFrameworkReady();
  const [loaded, error] = useFonts({
    Outfit_300Light,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });
  const ready = loaded || error !== null;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Gesture handler's GestureDetector only works inside this root view.
  return (
    <GestureHandlerRootView style={styles.outer}>
      <SafeAreaProvider>
        <View style={styles.frame}>
          <InvoicingProvider>
            <ToastProvider>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white } }}>
                <Stack.Screen name="processing" options={{ gestureEnabled: false }} />
                <Stack.Screen name="result" options={{ gestureEnabled: false }} />
                <Stack.Screen name="+not-found" />
              </Stack>
            </ToastProvider>
          </InvoicingProvider>
        </View>
      </SafeAreaProvider>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.black, alignItems: 'center' },
  frame: { flex: 1, width: '100%', maxWidth: 430, overflow: 'hidden', backgroundColor: colors.white },
});
