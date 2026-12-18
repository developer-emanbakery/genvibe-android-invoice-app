import { StyleSheet, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { CreditCard, FilePlus2, Printer, ReceiptText } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useToast } from '@/components/ui/toast';
import { IMAGES } from '@/constants/images';
import { HIT, colors, fonts, radii, spacing, tabular, type } from '@/constants/theme';
import { CUSTOMERS } from '@/data/mock';
import { archivedSession } from '@/features/invoicing/run';
import { useInvoicing } from '@/features/invoicing/store';
import { useDraftLeaveGuard } from '@/features/invoicing/use-draft-leave-guard';
import { formatAmount, formatSar } from '@/lib/format';

export default function CustomerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { state, dispatch } = useInvoicing();
  useDraftLeaveGuard();
  const customer = CUSTOMERS.find((c) => c.id === id);
  if (!customer) return <Redirect href="/customers" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={290}
      size="md"
      eyebrow={`VAT ${customer.vat}`}
      title={customer.name}
      withTabBar={false}
      onBack={back}
      heroFooter={
        <View>
          <Text style={styles.footLabel}>Balance owed</Text>
          <Text style={[styles.footAmount, tabular]}>{formatSar(customer.balance)}</Text>
        </View>
      }
    >
      <View style={styles.actions}>
        <Button
          label="New invoice"
          Icon={FilePlus2}
          onPress={() => {
            dispatch({ type: 'beginDraft', kind: 'invoice', customerId: customer.id });
            router.push('/products');
          }}
        />
        <Button
          label={state.provider === 'odoo' ? 'Payment setup required' : 'Record payment'}
          Icon={CreditCard}
          variant="outline"
          disabled={customer.balance <= 0 || state.provider === 'odoo'}
          onPress={() => {
            dispatch({ type: 'beginDraft', kind: 'payment', customerId: customer.id });
            router.push('/payment');
          }}
        />
      </View>

      <Text style={styles.section} accessibilityRole="header">
        Open invoices
      </Text>
      {customer.openInvoices.length === 0 ? (
        <Text style={styles.empty}>No open invoices.</Text>
      ) : (
        customer.openInvoices.map((inv, i) => (
          <PressableScale
            key={inv.number}
            scaleTo={0.985}
            accessibilityRole="button"
            accessibilityLabel={`Invoice ${inv.number}, ${formatSar(inv.amount)}. Tap to view or print`}
            style={[styles.row, i > 0 && styles.divider]}
            onPress={() => {
              dispatch({ type: 'startRun', session: archivedSession(inv.number, customer.id, inv.amount) });
              router.push('/result');
            }}
          >
            <View style={styles.icon}>
              <ReceiptText size={20} color={colors.ink} strokeWidth={1.4} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{inv.number}</Text>
              <Text style={styles.caption}>Tap to view or print</Text>
            </View>
            <Text style={[styles.amount, tabular]}>{formatAmount(inv.amount)}</Text>
          </PressableScale>
        ))
      )}

      <Text style={[styles.section, styles.sectionGap]} accessibilityRole="header">
        Recent payments
      </Text>
      <View style={styles.row}>
        <View style={styles.icon}>
          <CreditCard size={20} color={colors.ink} strokeWidth={1.4} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.rowTitle}>PAY/2208 · Cash</Text>
          <Text style={styles.caption}>Yesterday</Text>
        </View>
        <PressableScale
          haptic
          accessibilityRole="button"
          accessibilityLabel="Print receipt"
          style={styles.printBtn}
          onPress={() => toast(`Receipt sent to ${state.paperWidth} mm printer (demo)`)}
        >
          <Printer size={16} color={colors.ink} strokeWidth={1.5} />
          <Text style={styles.printText}>Print</Text>
        </PressableScale>
      </View>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  footLabel: { ...type.eyebrow, color: colors.onImageMuted },
  footAmount: { ...type.displayMd, color: colors.onImage, marginTop: 4 },
  actions: { gap: spacing.md },
  section: { ...type.title, color: colors.ink, marginTop: spacing.xxl, marginBottom: spacing.sm },
  sectionGap: { marginTop: spacing.xxxl },
  empty: { ...type.body, color: colors.muted, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 72, paddingVertical: spacing.sm },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  icon: { width: HIT + 4, height: HIT + 4, borderRadius: (HIT + 4) / 2, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { ...type.headline, color: colors.ink },
  caption: { ...type.caption, color: colors.slate, marginTop: 2 },
  amount: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  printBtn: {
    minHeight: HIT,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.mist,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  printText: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink },
});
