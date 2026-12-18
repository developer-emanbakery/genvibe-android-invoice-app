import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ReceiptText } from 'lucide-react-native';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGES } from '@/constants/images';
import { HIT, colors, fonts, radii, spacing, tabular, type } from '@/constants/theme';
import { INVOICE_HISTORY } from '@/data/repository';
import { PeriodChips, type Period } from '@/features/invoicing/period-chips';
import { archivedSession } from '@/features/invoicing/run';
import { useInvoicing } from '@/features/invoicing/store';
import { formatAmount } from '@/lib/format';

export default function InvoicesScreen() {
  const router = useRouter();
  const { dispatch } = useInvoicing();
  const [period, setPeriod] = useState<Period>('today');
  const items =
    period === 'all' ? INVOICE_HISTORY : INVOICE_HISTORY.filter((invoice) => invoice.period === period);

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow={`${items.length} invoices`}
      title="My invoices"
    >
      <PeriodChips value={period} onChange={setPeriod} />
      {items.length === 0 ? (
        <Text style={styles.empty}>No invoices for this period. Try another period.</Text>
      ) : (
        <View style={styles.list}>
          {items.map((h, i) => (
            <PressableScale
              key={h.number}
              scaleTo={0.985}
              accessibilityRole="button"
              accessibilityLabel={`${h.customerName}, ${h.number}, ${formatAmount(h.total)} riyals, ${h.status}`}
              style={[styles.row, i > 0 && styles.divider]}
              onPress={() => {
                dispatch({ type: 'selectCustomer', id: h.customerId });
                dispatch({ type: 'startRun', session: archivedSession(h.number, h.customerId, h.total) });
                router.push('/result');
              }}
            >
              <View style={styles.icon}>
                <ReceiptText size={20} color={colors.ink} strokeWidth={1.4} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>
                  {h.customerName}
                </Text>
                <Text style={[styles.caption, tabular]}>
                  {h.number} · {h.time}
                </Text>
              </View>
              <View style={styles.right}>
                <Text style={[styles.amount, tabular]}>SAR {formatAmount(h.total)}</Text>
                <View style={[styles.pill, h.status === 'Cleared' ? styles.pillOk : styles.pillWait]}>
                  <Text style={[styles.pillText, { color: h.status === 'Cleared' ? colors.muted : colors.warning }]}>
                    {h.status}
                  </Text>
                </View>
              </View>
            </PressableScale>
          ))}
        </View>
      )}
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  list: { marginTop: spacing.lg },
  empty: { ...type.body, color: colors.muted, marginTop: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 80, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: HIT + 4, height: HIT + 4, borderRadius: (HIT + 4) / 2, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center' },
  name: { ...type.headline, color: colors.ink },
  caption: { ...type.caption, color: colors.slate, marginTop: 2 },
  right: { alignItems: 'flex-end', gap: 6 },
  amount: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  pill: { paddingHorizontal: 10, height: 24, borderRadius: radii.pill, justifyContent: 'center' },
  pillOk: { backgroundColor: colors.mist },
  pillWait: { backgroundColor: colors.warningSoft },
  pillText: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 0.3 },
});
