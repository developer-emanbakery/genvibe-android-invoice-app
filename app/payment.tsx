import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, spacing, type } from '@/constants/theme';
import { useDraftLeaveGuard } from '@/features/invoicing/use-draft-leave-guard';

export default function PaymentScreen() {
  const router = useRouter();
  useDraftLeaveGuard();

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      title="Payments unavailable"
      withTabBar={false}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    >
      <Text style={styles.message}>
        Customer payment registration is not connected to Odoo yet. No payment has been recorded.
      </Text>
      <Button label="Return home" onPress={() => router.replace('/')} />
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  message: { ...type.body, color: colors.muted, marginBottom: spacing.xl },
});
