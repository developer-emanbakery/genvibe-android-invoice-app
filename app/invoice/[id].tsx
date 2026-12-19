import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Print from 'expo-print';
import { Printer } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, fonts, radii, spacing, tabular, type } from '@/constants/theme';
import { calcInvoiceDetailTotals } from '@/features/invoicing/calc';
import { InvoiceStatusBadges } from '@/features/invoicing/invoice-list-item';
import { useInvoicing } from '@/features/invoicing/store';
import type { InvoiceDetail } from '@/features/invoicing/types';
import { OdooSessionExpiredError } from '@/services/odoo/config';
import { fetchInvoiceDetail, postDraftInvoice } from '@/services/odoo/invoices';
import { formatAmount, formatSar } from '@/lib/format';

export default function InvoiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { state, dispatch, refreshInvoices } = useInvoicing();
  const moveId = typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : Number.NaN;
  const validMoveId = Number.isSafeInteger(moveId) && moveId > 0;
  const [retryCount, setRetryCount] = useState(0);
  const [printing, setPrinting] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const postingRef = useRef(false);
  const [loadResult, setLoadResult] = useState<{
    moveId: number;
    attempt: number;
    invoice: InvoiceDetail | null;
    error: string | null;
  } | null>(null);
  const currentResult =
    loadResult?.moveId === moveId && loadResult.attempt === retryCount ? loadResult : null;
  const invoice = currentResult?.invoice ?? null;
  const error = validMoveId ? currentResult?.error ?? null : 'The invoice link is invalid.';
  const loading = validMoveId && state.signedIn && currentResult === null;
  const totals = invoice ? calcInvoiceDetailTotals(invoice) : null;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  useEffect(() => {
    let active = true;
    if (!validMoveId || !state.signedIn) {
      return () => {
        active = false;
      };
    }

    void fetchInvoiceDetail(moveId)
      .then((loadedInvoice) => {
        if (active) {
          setLoadResult({
            moveId,
            attempt: retryCount,
            invoice: loadedInvoice,
            error: null,
          });
        }
      })
      .catch((cause: unknown) => {
        if (cause instanceof OdooSessionExpiredError) {
          dispatch({ type: 'signOut' });
          return;
        }
        if (active) {
          setLoadResult({
            moveId,
            attempt: retryCount,
            invoice: null,
            error: cause instanceof Error ? cause.message : 'Could not load this invoice from Odoo.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [dispatch, moveId, retryCount, state.signedIn, validMoveId]);

  if (state.authStatus === 'restoring') {
    return (
      <HeroSheet image={IMAGES.hero} heroHeight={220} size="md" title="Invoice detail" withTabBar={false}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.message}>Restoring your Odoo session…</Text>
        </View>
      </HeroSheet>
    );
  }
  if (!state.signedIn) return <Redirect href="/login" />;

  const handlePrint = async () => {
    if (!invoice || printing) return;
    setPrinting(true);
    try {
      await Print.printAsync({ html: buildInvoicePrintHtml(invoice) });
    } catch (cause) {
      Alert.alert(
        'Printing unavailable',
        cause instanceof Error ? cause.message : 'Your device could not open the print dialog.',
      );
    } finally {
      setPrinting(false);
    }
  };

  const handlePostInvoice = async () => {
    if (!invoice || invoice.state !== 'draft' || postingRef.current) return;
    postingRef.current = true;
    setPosting(true);
    setPostError(null);
    try {
      const postedInvoice = await postDraftInvoice(moveId);
      setLoadResult({
        moveId,
        attempt: retryCount,
        invoice: postedInvoice,
        error: null,
      });
      void refreshInvoices();
    } catch (cause) {
      if (cause instanceof OdooSessionExpiredError) {
        dispatch({ type: 'signOut' });
        router.replace('/login');
        return;
      }
      setPostError(cause instanceof Error ? cause.message : 'Could not post this invoice to Odoo.');
    } finally {
      postingRef.current = false;
      setPosting(false);
    }
  };

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={250}
      size="md"
      eyebrow={invoice?.state === 'draft' ? 'Draft invoice' : 'Read-only invoice'}
      title={invoice?.name ?? 'Invoice detail'}
      withTabBar={false}
      onBack={back}
    >
      {loading && !invoice ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.message}>Loading invoice from Odoo…</Text>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorState}>
          <Text style={styles.errorText}>{error}</Text>
          <Button
            label="Retry invoice load"
            variant="outline"
            disabled={loading || !validMoveId}
            onPress={() => setRetryCount((count) => count + 1)}
          />
        </View>
      ) : null}

      {loading && invoice ? <Text style={styles.refreshing}>Refreshing invoice…</Text> : null}

      {invoice && totals ? (
        <>
          <View style={styles.statusRow}>
            <InvoiceStatusBadges invoice={invoice} />
          </View>
          <View style={styles.details}>
            <DetailRow label="Customer" value={invoice.customerName} />
            <DetailRow label="Invoice date" value={formatInvoiceDate(invoice.invoiceDate)} />
            <DetailRow label="Due date" value={formatInvoiceDate(invoice.invoiceDateDue)} />
          </View>

          <Text style={styles.section} accessibilityRole="header">
            Invoice lines
          </Text>
          {invoice.lines.length === 0 ? (
            <Text style={styles.message}>No product lines were found for this invoice.</Text>
          ) : (
            <View style={styles.lines}>
              {invoice.lines.map((line) => (
                <View key={line.id} style={styles.line}>
                  <View style={styles.lineHeader}>
                    <Text style={styles.lineTitle} selectable>
                      {line.productName || line.description}
                    </Text>
                    <Text style={[styles.lineTotal, tabular]}>{formatSar(line.priceTotal)}</Text>
                  </View>
                  {line.productName && line.description !== line.productName ? (
                    <Text style={styles.lineDescription} selectable>
                      {line.description}
                    </Text>
                  ) : null}
                  <Text style={[styles.lineMeta, tabular]}>
                    {formatQuantity(line.quantity)} × {formatSar(line.priceUnit)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.totals}>
            <DetailRow label="Subtotal" value={formatSar(totals.subtotal)} numeric />
            <DetailRow label="VAT" value={formatSar(totals.vat)} numeric />
            <DetailRow label="Total" value={formatSar(totals.total)} numeric prominent />
            <DetailRow label="Balance due" value={formatSar(totals.balanceDue)} numeric prominent />
          </View>

          {invoice.state === 'draft' && postError ? (
            <View style={styles.postError}>
              <Text style={styles.errorText} accessibilityRole="alert">
                Invoice is still in Draft. {postError}
              </Text>
            </View>
          ) : null}

          <View style={styles.printAction}>
            {invoice.state === 'draft' ? (
              <Button
                label={posting ? 'Posting invoice…' : 'Post Invoice'}
                loading={posting}
                disabled={posting}
                onPress={() => void handlePostInvoice()}
              />
            ) : null}
            <Button label={printing ? 'Preparing print…' : 'Print'} Icon={Printer} disabled={printing} onPress={() => void handlePrint()} />
            <Text style={styles.printNote}>
              No Eman thermal printer is paired. Print opens your device’s system print options.
            </Text>
          </View>
        </>
      ) : null}
    </HeroSheet>
  );
}

function DetailRow({
  label,
  value,
  numeric = false,
  prominent = false,
}: {
  label: string;
  value: string;
  numeric?: boolean;
  prominent?: boolean;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, prominent && styles.prominent]}>{label}</Text>
      <Text style={[styles.detailValue, numeric && tabular, prominent && styles.prominent]} selectable>
        {value}
      </Text>
    </View>
  );
}

function formatInvoiceDate(value: string | null): string {
  if (!value) return 'Not set';
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatQuantity(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 3 });
}

function buildInvoicePrintHtml(invoice: InvoiceDetail): string {
  const lineRows = invoice.lines
    .map(
      (line) => `
        <tr>
          <td>${escapeHtml(line.productName || line.description)}<br><small>${formatQuantity(line.quantity)} × ${formatAmount(line.priceUnit)}</small></td>
          <td class="amount">${formatAmount(line.priceTotal)}</td>
        </tr>`,
    )
    .join('');
  const totals = calcInvoiceDetailTotals(invoice);

  return `<!doctype html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>
          body { font-family: Arial, sans-serif; color: #121212; padding: 24px; }
          h1 { font-size: 22px; margin: 0 0 8px; }
          p { color: #62625e; margin: 4px 0; }
          table { width: 100%; border-collapse: collapse; margin: 24px 0; }
          th, td { padding: 10px 0; border-bottom: 1px solid #e8e8e4; text-align: left; }
          th:last-child, td.amount { text-align: right; white-space: nowrap; }
          small { color: #62625e; }
          .totals { margin-left: auto; width: min(100%, 320px); }
          .total { font-weight: bold; }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(invoice.name ?? `Invoice #${invoice.id}`)}</h1>
        <p>${escapeHtml(invoice.customerName)}</p>
        <p>Invoice date: ${escapeHtml(formatInvoiceDate(invoice.invoiceDate))}</p>
        <p>Due date: ${escapeHtml(formatInvoiceDate(invoice.invoiceDateDue))}</p>
        <table>
          <thead><tr><th>Product / description</th><th>Line total (SAR)</th></tr></thead>
          <tbody>${lineRows}</tbody>
        </table>
        <table class="totals">
          <tbody>
            <tr><td>Subtotal</td><td class="amount">${formatAmount(totals.subtotal)}</td></tr>
            <tr><td>VAT</td><td class="amount">${formatAmount(totals.vat)}</td></tr>
            <tr class="total"><td>Total</td><td class="amount">${formatAmount(totals.total)}</td></tr>
            <tr><td>Balance due</td><td class="amount">${formatAmount(totals.balanceDue)}</td></tr>
          </tbody>
        </table>
      </body>
    </html>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return character;
    }
  });
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  message: { ...type.body, color: colors.muted },
  errorState: {
    gap: spacing.md,
    marginBottom: spacing.lg,
    borderRadius: radii.field,
    backgroundColor: colors.dangerSoft,
    padding: spacing.lg,
  },
  errorText: { ...type.caption, color: colors.danger },
  postError: {
    borderRadius: radii.field,
    backgroundColor: colors.dangerSoft,
    padding: spacing.lg,
    marginTop: spacing.lg,
  },
  refreshing: { ...type.caption, color: colors.slate, marginBottom: spacing.md },
  statusRow: { marginBottom: spacing.md },
  details: { gap: spacing.sm, backgroundColor: colors.mist, borderRadius: radii.field, padding: spacing.lg },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  detailLabel: { ...type.body, color: colors.muted },
  detailValue: { ...type.bodyMedium, color: colors.ink, textAlign: 'right', flexShrink: 1 },
  prominent: { fontFamily: fonts.semibold, color: colors.ink },
  section: { ...type.title, color: colors.ink, marginTop: spacing.xxl, marginBottom: spacing.md },
  lines: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  line: { paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  lineHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  lineTitle: { ...type.bodyMedium, color: colors.ink, flex: 1 },
  lineDescription: { ...type.caption, color: colors.muted, marginTop: 2 },
  lineMeta: { ...type.caption, color: colors.slate, marginTop: spacing.xs },
  lineTotal: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  totals: { gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, marginTop: spacing.lg, paddingTop: spacing.lg },
  printAction: { gap: spacing.sm, marginTop: spacing.xxl },
  printNote: { ...type.caption, color: colors.slate, textAlign: 'center' },
});
