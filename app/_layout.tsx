import '../global.css';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors, radii, spacing, type } from '@/constants/theme';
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
import { InvoicingProvider } from '@/features/invoicing/store';
import { ConfirmDialogProvider } from '@/components/ui/confirm-dialog';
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
            <ConfirmDialogProvider>
              <ToastProvider>
                <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.white } }}>
                  <Stack.Screen name="processing" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="result" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="+not-found" />
                </Stack>
              </ToastProvider>
            </ConfirmDialogProvider>
          </InvoicingProvider>
        </View>
      </SafeAreaProvider>
      <StatusBar style="light" />
    </GestureHandlerRootView>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.errorRoot}>
      <Text style={styles.errorTitle} accessibilityRole="header">
        Eman could not open this screen
      </Text>
      <Text style={styles.errorMessage}>{error.message}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void retry()}
        style={styles.retry}
      >
        <Text style={styles.retryLabel}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.black },
  frame: { flex: 1, width: '100%', maxWidth: 430, alignSelf: 'center', overflow: 'hidden', backgroundColor: colors.white },
  errorRoot: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xxl,
    backgroundColor: colors.white,
  },
  errorTitle: { ...type.title, color: colors.ink },
  errorMessage: { ...type.body, color: colors.muted, marginTop: spacing.md },
  retry: {
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xxl,
    borderRadius: radii.pill,
    backgroundColor: colors.black,
  },
  retryLabel: { ...type.bodyMedium, color: colors.white },
});
