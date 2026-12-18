import { StyleSheet, Text, View } from 'react-native';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, type } from '@/constants/theme';

export default function InvoicesScreen() {
  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow="History unavailable"
      title="My invoices"
    >
      <View style={styles.notice}>
        <Text style={styles.title}>Invoice history is not synced yet.</Text>
        <Text style={styles.message}>
          Live invoices will appear here after account.move sync is implemented. No sample history is shown.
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
