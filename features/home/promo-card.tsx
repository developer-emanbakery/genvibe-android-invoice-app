import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight } from 'lucide-react-native';
import { colors, radii, shadows, spacing, tabular, type } from '@/constants/theme';
import { IMAGES } from '@/constants/images';
import { CUSTOMERS } from '@/data/mock';
import { PressableScale } from '@/components/ui/pressable-scale';
import { totalOwed } from '@/features/invoicing/calc';
import { useInvoicing } from '@/features/invoicing/store';
import { formatSar } from '@/lib/format';

export function PromoCard() {
  const router = useRouter();
  const { dispatch } = useInvoicing();
  const owing = CUSTOMERS.filter((c) => c.balance > 0).length;

  return (
    <PressableScale
      haptic
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel="Collect outstanding payments"
      style={[styles.card, shadows.soft]}
      onPress={() => {
        dispatch({ type: 'setPickMode', mode: 'payment' });
        router.push('/customers');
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
          <Text style={styles.eyebrow}>Collections</Text>
          <Text style={[styles.amount, tabular]}>{formatSar(totalOwed(CUSTOMERS))}</Text>
          <Text style={styles.sub}>{owing} customers are waiting to settle</Text>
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
