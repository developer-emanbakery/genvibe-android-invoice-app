import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '@/components/ui/pressable-scale';
import { colors, fonts, radii, spacing, tabular, type } from '@/constants/theme';
import type { InvoiceSummary } from './types';
import { formatSar } from '@/lib/format';

export function InvoiceListItem({ invoice }: { invoice: InvoiceSummary }) {
  const invoiceNumber = invoice.name || `Invoice #${invoice.id}`;

  return (
    <Link
      href={{ pathname: '/invoice/[id]', params: { id: String(invoice.id) } }}
      asChild
    >
      <PressableScale
        accessibilityRole="link"
        accessibilityLabel={`Open invoice ${invoiceNumber}`}
        style={styles.card}
      >
        <View style={styles.cardHeader}>
          <View style={styles.invoiceInfo}>
            <Text style={styles.invoiceNumber} numberOfLines={1}>
              {invoiceNumber}
            </Text>
            <Text style={styles.customerName} numberOfLines={1}>
              {invoice.customerName}
            </Text>
          </View>
          <Text style={[styles.amount, tabular]}>{formatSar(invoice.amountTotal)}</Text>
        </View>
        <Text style={styles.date}>{formatInvoiceDate(invoice.invoiceDate)}</Text>
        <InvoiceStatusBadges invoice={invoice} />
        {invoice.ediStatus === 'error' && invoice.ediErrorMessage ? (
          <Text style={styles.ediErrorMessage}>{invoice.ediErrorMessage}</Text>
        ) : null}
      </PressableScale>
    </Link>
  );
}

export function InvoiceStatusBadges({ invoice }: { invoice: InvoiceSummary }) {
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
  card: {
    marginTop: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.paper,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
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
