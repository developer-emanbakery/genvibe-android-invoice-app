import { StyleSheet, Text, View } from 'react-native';
import { Redirect, usePreventRemove, useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, tabular, type } from '@/constants/theme';
import { CUSTOMERS } from '@/data/repository';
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
  const odooCreateFailed = outcome === 'create_error';
  const odooPostFailed = outcome === 'post_error';
  const odooFailed = odooCreateFailed || odooPostFailed;

  const title = odooCreateFailed
    ? run.operationUncertain
      ? 'Invoice status unknown'
      : 'Invoice was not created'
    : odooPostFailed
      ? 'Invoice was not posted'
      : run.archived
        ? run.reference
        : 'Invoice issued';
  const eyebrow = run.odooMoveId
    ? `Odoo invoice #${run.odooMoveId} · ${name}`
    : run.archived
      ? `Sample history · ${name}`
      : `${run.reference} · ${name}`;

  const done = async () => {
    const confirmation = run.odooMoveId
      ? {
          ...DRAFT_DISCARD_CONFIRMATION,
          message: 'Your local entry will be cleared. The Odoo invoice remains in Odoo.',
        }
      : run.operationUncertain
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
        <View>
          <Text style={styles.footLabel}>Total</Text>
          <Text style={[styles.footAmount, tabular]}>{formatSar(run.total)}</Text>
        </View>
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
      ) : (
        <>
          <View style={styles.card}>
            <StatusRow
              tone="success"
              title={run.archived ? 'Sample history' : 'Odoo'}
              detail={
                run.archived
                  ? 'This sample record has not been verified against Odoo.'
                  : `Posted${run.odooMoveName ? ` as ${run.odooMoveName}` : ''}`
              }
            />
          </View>
          <View style={styles.actions}>
            {!run.archived ? (
              <Text style={styles.warning}>Printing and PDF sharing require the Odoo report integration.</Text>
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
  actions: { gap: spacing.md, marginTop: spacing.xl },
});
