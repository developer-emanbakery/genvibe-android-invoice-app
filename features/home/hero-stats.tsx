import { StyleSheet, Text, View } from 'react-native';
import { CASH_BY_PERIOD, CUSTOMERS, INVOICE_HISTORY } from '@/data/repository';
import { colors, fonts, spacing, tabular } from '@/constants/theme';
import { totalOwed } from '@/features/invoicing/calc';
import { formatWhole } from '@/lib/format';

export function HeroStats() {
  const stats = [
    { value: String(INVOICE_HISTORY.filter((invoice) => invoice.period === 'today').length), label: 'Invoices today' },
    { value: formatWhole(CASH_BY_PERIOD.today.cash), label: 'Cash in hand, SAR' },
    { value: formatWhole(totalOwed(CUSTOMERS)), label: 'Owed to you, SAR' },
  ];

  return (
    <View style={styles.row}>
      {stats.map((s, i) => (
        <View key={s.label} style={[styles.cell, i > 0 && styles.divider]}>
          <Text style={[styles.value, tabular]}>{s.value}</Text>
          <Text style={styles.label}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, paddingHorizontal: spacing.md },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255,255,255,0.3)' },
  value: { fontFamily: fonts.semibold, fontSize: 24, lineHeight: 30, color: colors.onImage },
  label: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.onImageMuted, marginTop: 2 },
});
