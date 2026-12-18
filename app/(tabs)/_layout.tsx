import { Redirect, Tabs } from 'expo-router';
import { FloatingTabBar } from '@/components/ui/floating-tab-bar';
import { useInvoicing } from '@/features/invoicing/store';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '@/constants/theme';

export default function TabsLayout() {
  const { state } = useInvoicing();
  if (state.authStatus === 'restoring') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white }}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }
  if (!state.signedIn) return <Redirect href="/login" />;

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false, tabBarStyle: { position: 'absolute' } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="invoices" options={{ title: 'Invoices' }} />
      <Tabs.Screen name="cash" options={{ title: 'My cash' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
