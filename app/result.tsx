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

  const title = offline
    ? 'Nothing was created'
    : failedZatca
      ? 'ZATCA did not accept it'
      : payFailed && !isInvoice
        ? 'Payment failed'
        : isInvoice
          ? run.archived
            ? run.reference
            : 'Invoice issued'
          : 'Payment recorded';
  const eyebrow = offline ? 'No connection' : run.archived ? name : `${run.reference} · ${name}`;

  const done = async () => {
    if (hasUnsavedDraft(state) && !(await confirm(DRAFT_DISCARD_CONFIRMATION))) return;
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
      {offline ? (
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
                  title="ZATCA"
                  detail={
                    failedZatca
                      ? 'Not accepted. Posted in Odoo with this error: (demo) rejected. Do not hand over a printout. Tell the office.'
                      : 'Cleared'
                  }
                />
                {run.archived ? null : (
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

          {isInvoice && !failedZatca ? (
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
  card: { backgroundColor: colors.mist, borderRadius: radii.card, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  statusRow: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md },
  statusDot: { width: 12, height: 12, borderRadius: 6, marginTop: 6 },
  statusTitle: { ...type.headline, color: colors.ink },
  statusDetail: { ...type.caption, color: colors.muted, marginTop: 2 },
  qr: { alignItems: 'center', marginVertical: spacing.xxl, gap: spacing.sm },
  qrNote: { ...type.caption, color: colors.slate },
  actions: { gap: spacing.md, marginTop: spacing.xl },
});
