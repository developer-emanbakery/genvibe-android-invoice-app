import { StyleSheet, Text, View } from 'react-native';
import { Redirect, usePreventRemove, useRouter } from 'expo-router';
import { Printer, Share2 } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { QrCode } from '@/components/ui/qr-code';
import { useToast } from '@/components/ui/toast';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, tabular, type } from '@/constants/theme';
import { CUSTOMERS } from '@/data/mock';
import { hasUnsavedDraft, useInvoicing } from '@/features/invoicing/store';
import { DRAFT_DISCARD_CONFIRMATION, useDraftLeaveGuard } from '@/features/invoicing/use-draft-leave-guard';
import { useConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatSar } from '@/lib/format';

type Tone = 'success' | 'danger' | 'warning';
const TONE: Record<Tone, string> = { success: colors.success, danger: colors.danger, warning: colors.warning };

function StatusRow({ tone, title, detail }: { tone: Tone; title: string; detail: string }) {
  return (
    <View style={styles.statusRow}>
      <View style={[styles.statusDot, { backgroundColor: TONE[tone] }]} />
      <View style={styles.flex}>
        <Text style={styles.statusTitle}>{title}</Text>
        <Text style={styles.statusDetail}>{detail}</Text>
      </View>
    </View>
  );
}

export default function ResultScreen() {
  const router = useRouter();
  const toast = useToast();
  const { state, dispatch } = useInvoicing();
  const confirm = useConfirmDialog();
  const disableDraftGuard = useDraftLeaveGuard();
  const run = state.run;
  usePreventRemove(Boolean(run && (run.archived || run.outcome === 'ok')), ({ repeat }) => {
    dispatch({ type: 'resetDraft' });
    repeat();
  });
  if (!run) return <Redirect href="/" />;

  const customer = CUSTOMERS.find((c) => c.id === run.customerId);
  const name = customer?.name ?? 'Customer';
  const outcome = run.outcome ?? 'ok';
  const isInvoice = run.kind === 'invoice';
  const failedZatca = outcome === 'zatca';
  const offline = outcome === 'off';
  const payFailed = outcome === 'pay';
  const odooCreateFailed = outcome === 'create_error';
  const odooPostFailed = outcome === 'post_error';
  const odooFailed = run.provider === 'odoo' && (odooCreateFailed || odooPostFailed);

  const title = offline
    ? 'Nothing was created'
    : odooCreateFailed
      ? run.operationUncertain
        ? 'Invoice status unknown'
        : 'Invoice was not created'
      : odooPostFailed
        ? 'Invoice was not posted'
        : failedZatca
          ? 'ZATCA did not accept it'
          : payFailed && !isInvoice
            ? 'Payment failed'
            : isInvoice
              ? run.archived
                ? run.reference
                : 'Invoice issued'
              : 'Payment recorded';
  const eyebrow = offline
    ? 'No connection'
    : run.provider === 'odoo' && run.odooMoveId
      ? `Odoo invoice #${run.odooMoveId} · ${name}`
      : run.archived
        ? name
        : `${run.reference} · ${name}`;

  const done = async () => {
    const confirmation =
      run.provider === 'odoo' && run.odooMoveId
        ? {
            ...DRAFT_DISCARD_CONFIRMATION,
            message: 'Your local entry will be cleared. The Odoo invoice draft remains in Odoo until it is posted or canceled there.',
          }
        : run.provider === 'odoo' && run.operationUncertain
          ? {
              ...DRAFT_DISCARD_CONFIRMATION,
              message: 'Your local entry will be cleared. Check Odoo before creating another invoice because the last request may have completed.',
            }
          : DRAFT_DISCARD_CONFIRMATION;
    if (hasUnsavedDraft(state) && !(await confirm(confirmation))) return;
    if (run.archived) {
      dispatch({ type: 'resetDraft' });
      requestAnimationFrame(() => router.back());
      return;
    }
    dispatch({ type: 'resetDraft' });
    requestAnimationFrame(() => {
      if (router.canDismiss()) router.dismissAll();
      else router.replace('/');
    });
  };

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={290}
      size="md"
      eyebrow={eyebrow}
      title={title}
      withTabBar={false}
      heroFooter={
        offline ? undefined : (
          <View>
            <Text style={styles.footLabel}>{isInvoice ? 'Total' : 'Amount received'}</Text>
            <Text style={[styles.footAmount, tabular]}>{formatSar(run.total)}</Text>
          </View>
        )
      }
    >
      {odooFailed ? (
        <>
          <Text style={styles.lead}>{run.errorMessage ?? 'Odoo could not complete the invoice request.'}</Text>
          {run.operationUncertain && !odooPostFailed ? (
            <Text style={styles.warning}>
              Odoo may have received this request. Check the invoice in Odoo before trying again to avoid duplicates.
            </Text>
          ) : null}
          <View style={styles.actions}>
            {odooPostFailed ? (
              <Button
                label="Retry posting"
                disabled={!run.odooMoveId}
                onPress={() => {
                  dispatch({ type: 'retryRun' });
                  router.push('/processing');
                }}
              />
            ) : !run.operationUncertain ? (
              <Button
                label="Return to review"
                variant="outline"
                onPress={() => {
                  disableDraftGuard();
                  router.back();
                }}
              />
            ) : null}
            <Button label="Done" variant="outline" onPress={done} />
          </View>
        </>
      ) : offline ? (
        <>
          <Text style={styles.lead}>Odoo was not reached. Your {isInvoice ? 'invoice' : 'payment'} draft is kept.</Text>
          <View style={styles.actions}>
            <Button
              label="Try again"
              onPress={() => {
                dispatch({ type: 'retryRun' });
                router.push('/processing');
              }}
            />
            <Button
              label="Go back"
              variant="outline"
              onPress={() => {
                disableDraftGuard();
                router.back();
              }}
            />
          </View>
        </>
      ) : (
        <>
          <View style={styles.card}>
            {isInvoice ? (
              <>
                <StatusRow
                  tone={failedZatca ? 'danger' : 'success'}
                  title={run.provider === 'odoo' ? 'Odoo' : 'ZATCA'}
                  detail={
                    run.provider === 'odoo'
                      ? `Posted${run.odooMoveName ? ` as ${run.odooMoveName}` : ''}`
                      : failedZatca
                        ? 'Not accepted. Posted in Odoo with this error: (demo) rejected. Do not hand over a printout. Tell the office.'
                        : 'Cleared'
                  }
                />
                {run.archived || run.provider === 'odoo' ? null : (
                  <StatusRow
                    tone={payFailed ? 'danger' : run.paid ? 'success' : 'warning'}
                    title="Payment"
                    detail={
                      payFailed
                        ? 'Invoice is posted, but the cash payment failed.'
                        : run.paid
                          ? 'Cash payment recorded'
                          : 'Not paid · stays on credit'
                    }
                  />
                )}
              </>
            ) : (
              <StatusRow
                tone={payFailed ? 'danger' : 'success'}
                title="Odoo"
                detail={
                  payFailed
                    ? 'Payment could not be posted. The payment draft is kept.'
                    : 'Payment posted · applied oldest invoice first'
                }
              />
            )}
          </View>

          {isInvoice && !failedZatca && run.provider === 'demo' ? (
            <View style={styles.qr}>
              <QrCode />
              <Text style={styles.qrNote}>Demo QR (the real one comes from Odoo)</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            {payFailed ? (
              <Button
                label="Retry payment"
                variant="danger"
                onPress={() => {
                  dispatch({ type: 'setScenario', scenario: 'ok' });
                  dispatch({ type: 'setOutcome', outcome: 'ok' });
                }}
              />
            ) : null}
            {run.provider === 'demo' ? (
              <>
                <Button
                  label={`Print ${isInvoice ? 'invoice' : 'receipt'}`}
                  Icon={Printer}
                  disabled={failedZatca}
                  onPress={() => toast(`Sent to ${state.paperWidth} mm printer (demo)`)}
                />
                {isInvoice && !failedZatca ? (
                  <Button
                    label="Share PDF"
                    Icon={Share2}
                    variant="outline"
                    onPress={() => toast('PDF with your letterhead comes from Odoo (demo)')}
                  />
                ) : null}
              </>
            ) : null}
            <Button label="Done" variant="outline" onPress={done} />
          </View>
        </>
      )}
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  footLabel: { ...type.eyebrow, color: colors.onImageMuted },
  footAmount: { ...type.displayMd, color: colors.onImage, marginTop: 4 },
  lead: { ...type.body, color: colors.muted, marginBottom: spacing.xl },
  warning: { ...type.caption, color: colors.warning, marginTop: -spacing.md },
  card: { backgroundColor: colors.mist, borderRadius: radii.card, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  statusRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md },
  statusDot: { width: 12, height: 12, borderRadius: 6, marginTop: 6 },
  statusTitle: { ...type.headline, color: colors.ink },
  statusDetail: { ...type.caption, color: colors.muted, marginTop: 2 },
  qr: { alignItems: 'center', marginVertical: spacing.xxl, gap: spacing.sm },
  qrNote: { ...type.caption, color: colors.slate },
  actions: { gap: spacing.md, marginTop: spacing.xl },
});
