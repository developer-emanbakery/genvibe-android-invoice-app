import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { RefreshCw } from 'lucide-react-native';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGES } from '@/constants/images';
import { colors, fonts, radii, spacing, tabular, type } from '@/constants/theme';
import { useInvoicing } from '@/features/invoicing/store';
import type { InvoiceSummary } from '@/features/invoicing/types';
import { formatSar } from '@/lib/format';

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

      {state.invoices.map((invoice, index) => (
        <InvoiceCard key={invoice.id} invoice={invoice} isFirst={index === 0} />
      ))}
    </HeroSheet>
  );
}

function InvoiceCard({ invoice, isFirst }: { invoice: InvoiceSummary; isFirst: boolean }) {
  const stateLabel = invoice.state === 'posted' ? 'Posted' : invoice.state === 'draft' ? 'Draft' : 'Cancelled';
  const invoiceStateStyle =
    invoice.state === 'posted'
      ? styles.posted
      : invoice.state === 'draft'
        ? styles.draft
        : styles.cancelled;
  const ediLabel =
    invoice.ediStatus === 'sent'
      ? 'ZATCA Cleared'
      : invoice.ediStatus === 'error'
        ? 'ZATCA Error'
        : 'ZATCA Pending';
  const ediStyle =
    invoice.ediStatus === 'sent'
      ? styles.cleared
      : invoice.ediStatus === 'error'
        ? styles.ediError
        : styles.pending;

  return (
    <View style={[styles.card, isFirst && styles.firstCard]}>
      <View style={styles.cardHeader}>
        <View style={styles.invoiceInfo}>
          <Text style={styles.invoiceNumber} numberOfLines={1}>
            {invoice.name || `Invoice #${invoice.id}`}
          </Text>
          <Text style={styles.customerName} numberOfLines={1}>
            {invoice.customerName}
          </Text>
        </View>
        <Text style={[styles.amount, tabular]}>{formatSar(invoice.amountTotal)}</Text>
      </View>
      <Text style={styles.date}>{formatInvoiceDate(invoice.invoiceDate)}</Text>
      <View style={styles.badges}>
        <View style={[styles.badge, invoiceStateStyle]}>
          <Text style={[styles.badgeText, invoice.state === 'posted' ? styles.postedText : styles.neutralText]}>
            {stateLabel}
          </Text>
        </View>
        <View style={[styles.badge, ediStyle]}>
          <Text
            style={[
              styles.badgeText,
              invoice.ediStatus === 'sent'
                ? styles.postedText
                : invoice.ediStatus === 'error'
                  ? styles.errorBadgeText
                  : styles.pendingText,
            ]}
          >
            {ediLabel}
          </Text>
        </View>
      </View>
      {invoice.ediStatus === 'error' && invoice.ediErrorMessage ? (
        <Text style={styles.ediErrorMessage}>{invoice.ediErrorMessage}</Text>
      ) : null}
    </View>
  );
}

function formatInvoiceDate(value: string | null): string {
  if (!value) return 'Invoice date unavailable';
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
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
  card: {
    marginTop: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.paper,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  firstCard: { marginTop: spacing.sm },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  invoiceInfo: { flex: 1, minWidth: 0 },
  invoiceNumber: { ...type.headline, color: colors.ink },
  customerName: { ...type.body, color: colors.muted, marginTop: 2 },
  amount: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ink },
  date: { ...type.caption, color: colors.slate, marginTop: spacing.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  badge: { borderRadius: radii.pill, paddingVertical: 5, paddingHorizontal: 10 },
  badgeText: { fontFamily: fonts.semibold, fontSize: 11 },
  posted: { backgroundColor: colors.successSoft },
  cleared: { backgroundColor: colors.successSoft },
  pending: { backgroundColor: colors.warningSoft },
  draft: { backgroundColor: colors.mist },
  cancelled: { backgroundColor: colors.mist },
  ediError: { backgroundColor: colors.dangerSoft },
  postedText: { color: colors.success },
  pendingText: { color: colors.warning },
  neutralText: { color: colors.muted },
  errorBadgeText: { color: colors.danger },
  ediErrorMessage: { ...type.caption, color: colors.danger, marginTop: spacing.sm },
});
