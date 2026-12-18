import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { CreditCard, FilePlus2 } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, spacing, tabular, type } from '@/constants/theme';
import { useInvoicing } from '@/features/invoicing/store';
import { useDraftLeaveGuard } from '@/features/invoicing/use-draft-leave-guard';
import { formatSar } from '@/lib/format';

export default function CustomerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { state, dispatch, refreshCustomers } = useInvoicing();
  useDraftLeaveGuard();
  const customer = state.customers.find((c) => c.id === id);
  if (state.authStatus === 'restoring') {
    return (
      <HeroSheet image={IMAGES.hero} heroHeight={220} size="md" title="Customer" withTabBar={false}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.empty}>Restoring your Odoo session…</Text>
        </View>
      </HeroSheet>
    );
  }
  if (!state.signedIn) return <Redirect href="/login" />;
  if (!customer && (state.customersStatus === 'idle' || state.customersStatus === 'loading')) {
    return (
      <HeroSheet image={IMAGES.hero} heroHeight={220} size="md" title="Customer" withTabBar={false}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.empty}>Loading customer from Odoo…</Text>
        </View>
      </HeroSheet>
    );
  }
  if (!customer && state.customersStatus === 'error') {
    return (
      <HeroSheet image={IMAGES.hero} heroHeight={220} size="md" title="Customer unavailable" withTabBar={false}>
        <Text style={styles.empty}>{state.customersError}</Text>
        <Button label="Retry customer sync" variant="outline" onPress={() => void refreshCustomers()} />
      </HeroSheet>
    );
  }
  if (!customer) return <Redirect href="/customers" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={290}
      size="md"
      eyebrow={`VAT ${customer.vat || '—'}`}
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
          label="Payment setup required"
          Icon={CreditCard}
          variant="outline"
          disabled
          onPress={() => undefined}
        />
      </View>

      <Text style={styles.section} accessibilityRole="header">
        Customer details
      </Text>
      <View style={styles.details}>
        <Text style={styles.detail}>Phone: {customer.phone ?? customer.mobile ?? 'Not provided'}</Text>
        <Text style={styles.detail}>Email: {customer.email ?? 'Not provided'}</Text>
        <Text style={styles.detail}>
          Address: {[customer.street, customer.city].filter(Boolean).join(', ') || 'Not provided'}
        </Text>
        <Text style={styles.detail}>Total invoiced: {formatSar(customer.totalInvoiced)}</Text>
      </View>

      <Text style={styles.section} accessibilityRole="header">
        Open invoices
      </Text>
      <Text style={styles.empty}>Invoice-level details will appear after account.move sync.</Text>

      <Text style={[styles.section, styles.sectionGap]} accessibilityRole="header">
        Payment history
      </Text>
      <Text style={styles.empty}>Payment history will appear after Odoo payment sync is implemented.</Text>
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
  loading: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  details: { gap: spacing.sm, backgroundColor: colors.mist, borderRadius: spacing.lg, padding: spacing.lg },
  detail: { ...type.body, color: colors.muted },
});
