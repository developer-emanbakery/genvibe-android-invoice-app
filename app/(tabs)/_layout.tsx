import { Redirect, Tabs } from 'expo-router';
import { FloatingTabBar } from '@/components/ui/floating-tab-bar';
import { useInvoicing } from '@/features/invoicing/store';

export default function TabsLayout() {
  const { state } = useInvoicing();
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
