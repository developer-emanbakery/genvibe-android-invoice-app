import { StyleSheet, Text, View } from 'react-native';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, type } from '@/constants/theme';

export default function CashScreen() {
  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow="Live totals unavailable"
      title="My cash"
    >
      <View style={styles.notice}>
        <Text style={styles.title}>Cash totals are not synced yet.</Text>
        <Text style={styles.message}>
          This view will show live cash and bank totals after Odoo invoice and payment sync is implemented.
        </Text>
      </View>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  notice: { marginTop: spacing.xl, borderRadius: radii.card, backgroundColor: colors.mist, padding: spacing.xl },
  title: { ...type.headline, color: colors.ink },
  message: { ...type.body, color: colors.muted, marginTop: spacing.sm },
});
