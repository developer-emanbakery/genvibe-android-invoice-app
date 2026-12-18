import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, spacing, tabular } from '@/constants/theme';
import { totalOwed } from '@/features/invoicing/calc';
import { useInvoicing } from '@/features/invoicing/store';
import { formatWhole } from '@/lib/format';

export function HeroStats() {
  const { state } = useInvoicing();
  const hasCustomerData = state.customersStatus === 'ready' || state.customers.length > 0;
  const customerBalance = hasCustomerData ? formatWhole(totalOwed(state.customers)) : '—';
  const stats = [
    { value: '—', label: 'Invoices today · sync pending' },
    { value: '—', label: 'Cash in hand · sync pending' },
    { value: customerBalance, label: 'Owed to you, SAR' },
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
