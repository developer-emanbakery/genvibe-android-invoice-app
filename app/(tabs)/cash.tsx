import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, tabular, type } from '@/constants/theme';
import { CASH_BY_PERIOD } from '@/data/repository';
import { PeriodChips, type Period } from '@/features/invoicing/period-chips';
import { formatSar } from '@/lib/format';

export default function CashScreen() {
  const [period, setPeriod] = useState<Period>('today');
  const { cash, bank } = CASH_BY_PERIOD[period];

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow={period === 'all' ? 'All available' : period === 'yesterday' ? 'Yesterday' : 'Today'}
      title="My cash"
      titleLight={formatSar(cash + bank)}
    >
      <PeriodChips value={period} onChange={setPeriod} />

      <View style={styles.dark}>
        <Text style={styles.darkLabel}>Cash in hand</Text>
        <Text style={[styles.darkAmount, tabular]}>{formatSar(cash)}</Text>
      </View>
      <View style={styles.light}>
        <Text style={styles.lightLabel}>Bank payments</Text>
        <Text style={[styles.lightAmount, tabular]}>{formatSar(bank)}</Text>
      </View>
      <Text style={styles.note}>Totals come straight from Odoo (sample data here).</Text>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  dark: { marginTop: spacing.xl, backgroundColor: colors.black, borderRadius: radii.card, padding: spacing.xl },
  darkLabel: { ...type.eyebrow, color: colors.onImageMuted },
  darkAmount: { ...type.amount, color: colors.white, marginTop: spacing.sm },
  light: { marginTop: spacing.md, backgroundColor: colors.mist, borderRadius: radii.card, padding: spacing.xl },
  lightLabel: { ...type.eyebrow, color: colors.slate },
  lightAmount: { ...type.displayMd, color: colors.ink, marginTop: spacing.sm },
  note: { ...type.caption, color: colors.slate, marginTop: spacing.lg },
});
