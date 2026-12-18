import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight } from 'lucide-react-native';
import { colors, radii, shadows, spacing, tabular, type } from '@/constants/theme';
import { IMAGES } from '@/constants/images';
import { PressableScale } from '@/components/ui/pressable-scale';
import { totalOwed } from '@/features/invoicing/calc';
import { useInvoicing } from '@/features/invoicing/store';
import { useToast } from '@/components/ui/toast';
import { formatSar } from '@/lib/format';

export function PromoCard() {
  const toast = useToast();
  const { state } = useInvoicing();
  const owing = state.customers.filter((customer) => customer.balance > 0).length;
  const hasCustomerData = state.customersStatus === 'ready' || state.customers.length > 0;

  return (
    <PressableScale
      haptic
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel="View outstanding customer balances"
      style={[styles.card, shadows.soft]}
      onPress={() => {
        toast('Customer payment recording is not integrated with Odoo yet.');
      }}
    >
      <ImageBackground source={{ uri: IMAGES.promo }} resizeMode="cover" style={styles.image} accessibilityIgnoresInvertColors>
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.80)', 'rgba(0,0,0,0.25)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.copy}>
          <Text style={styles.eyebrow}>Outstanding balances</Text>
          <Text style={[styles.amount, tabular]}>{hasCustomerData ? formatSar(totalOwed(state.customers)) : '—'}</Text>
          <Text style={styles.sub}>
            {state.customersStatus === 'error' && hasCustomerData
              ? 'Could not refresh · showing last loaded balances'
              : state.customersStatus === 'ready'
              ? `${owing} customers owing · payment sync unavailable`
              : state.customersStatus === 'error'
                ? 'Customer balances could not be loaded'
                : 'Loading live customer balances…'}
          </Text>
        </View>
        <View style={styles.arrow}>
          <ArrowUpRight size={22} color={colors.black} strokeWidth={1.5} />
        </View>
      </ImageBackground>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radii.card, overflow: 'hidden', backgroundColor: colors.black },
  image: { height: 168, padding: spacing.xl, justifyContent: 'flex-end' },
  copy: { maxWidth: '80%' },
  eyebrow: { ...type.eyebrow, color: colors.onImageMuted, marginBottom: spacing.xs },
  amount: { ...type.title, fontSize: 26, lineHeight: 32, color: colors.onImage },
  sub: { ...type.caption, color: colors.onImageMuted, marginTop: spacing.xs },
  arrow: {
    position: 'absolute',
    top: spacing.lg,
    right: spacing.lg,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
});
