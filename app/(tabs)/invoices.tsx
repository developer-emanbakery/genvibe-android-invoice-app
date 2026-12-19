import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { RefreshCw } from 'lucide-react-native';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, type } from '@/constants/theme';
import { useInvoicing } from '@/features/invoicing/store';
import { InvoiceListItem } from '@/features/invoicing/invoice-list-item';

export default function InvoicesScreen() {
  const { state, refreshInvoices } = useInvoicing();
  const loading = state.invoicesStatus === 'idle' || state.invoicesStatus === 'loading';
  const hasInvoices = state.invoices.length > 0;

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow="Salesperson invoices"
      title="My invoices"
      refreshing={state.invoicesStatus === 'loading'}
      onRefresh={() => void refreshInvoices()}
    >
      <View style={styles.header}>
        <Text style={styles.intro}>Invoice and ZATCA status from Odoo.</Text>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Refresh invoices"
          onPress={() => void refreshInvoices()}
          disabled={loading}
          style={[styles.refreshButton, loading && styles.refreshDisabled]}
        >
          <RefreshCw size={17} color={colors.ink} />
          <Text style={styles.refreshText}>Refresh</Text>
        </PressableScale>
      </View>

      {loading && !hasInvoices ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.message}>Loading invoices from Odoo…</Text>
        </View>
      ) : null}

      {state.invoicesStatus === 'error' ? (
        <View style={styles.errorState}>
          <Text style={styles.errorText}>
            {hasInvoices ? `Could not refresh invoices: ${state.invoicesError}` : state.invoicesError}
          </Text>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Retry invoice sync"
            onPress={() => void refreshInvoices()}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Retry</Text>
          </PressableScale>
        </View>
      ) : null}

      {state.invoicesStatus === 'ready' && !hasInvoices ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>No invoices yet</Text>
          <Text style={styles.message}>Issued invoices assigned to your Odoo account will appear here.</Text>
        </View>
      ) : null}

      {state.invoices.map((invoice) => <InvoiceListItem key={invoice.id} invoice={invoice} />)}
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  intro: { ...type.caption, color: colors.slate, flex: 1 },
  refreshButton: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
  },
  refreshDisabled: { opacity: 0.55 },
  refreshText: { ...type.label, color: colors.ink },
  loading: { minHeight: 104, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  message: { ...type.body, color: colors.muted },
  errorState: {
    marginVertical: spacing.md,
    borderRadius: radii.field,
    backgroundColor: colors.dangerSoft,
    padding: spacing.lg,
  },
  errorText: { ...type.caption, color: colors.danger },
  retryButton: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.sm },
  retryText: { ...type.bodyMedium, color: colors.ink, textDecorationLine: 'underline' },
  emptyState: { alignItems: 'center', paddingVertical: spacing.huge, paddingHorizontal: spacing.lg },
  emptyTitle: { ...type.headline, color: colors.ink, marginBottom: spacing.sm },
});
