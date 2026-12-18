import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, spacing, tabular } from '@/constants/theme';
import { useInvoicing } from '@/features/invoicing/store';
import { formatWhole } from '@/lib/format';

export function HeroStats() {
  const { state } = useInvoicing();
  const hasInvoiceData = state.invoicesStatus === 'ready' || state.invoices.length > 0;
  const today = localDate();
  const postedInvoices = state.invoices.filter((invoice) => invoice.state === 'posted');
  const invoicesToday = postedInvoices.filter((invoice) => invoice.invoiceDate === today).length;
  const amountOwed = postedInvoices.reduce((total, invoice) => total + invoice.amountResidual, 0);
  const invoiceValue = hasInvoiceData ? String(invoicesToday) : '—';
  const owedValue = hasInvoiceData ? formatWhole(amountOwed) : '—';
  const stats = [
    {
      value: invoiceValue,
      label:
        hasInvoiceData
          ? 'Invoices today'
          : state.invoicesStatus === 'error'
            ? 'Invoices today · unavailable'
            : 'Invoices today · loading',
    },
    { value: '—', label: 'Cash in hand · payment sync pending' },
    { value: owedValue, label: 'Owed to you, SAR' },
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

function localDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  cell: { flex: 1, paddingHorizontal: spacing.md },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255,255,255,0.3)' },
  value: { fontFamily: fonts.semibold, fontSize: 24, lineHeight: 30, color: colors.onImage },
  label: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.onImageMuted, marginTop: 2 },
});
