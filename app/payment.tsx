import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Field } from '@/components/ui/field';
import { FooterBar } from '@/components/ui/footer-bar';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { PressableScale } from '@/components/ui/pressable-scale';
import { IMAGES } from '@/constants/images';
import { colors, radii, spacing, tabular, type } from '@/constants/theme';
import { CUSTOMERS } from '@/data/mock';
import { allocateOldestFirst } from '@/features/invoicing/calc';
import { KeypadSheet } from '@/features/invoicing/keypad-sheet';
import { createSession } from '@/features/invoicing/run';
import { useInvoicing } from '@/features/invoicing/store';
import { DRAFT_DISCARD_CONFIRMATION, useDraftLeaveGuard } from '@/features/invoicing/use-draft-leave-guard';
import { useConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatAmount, formatSar } from '@/lib/format';

export default function PaymentScreen() {
  const router = useRouter();
  const { state, dispatch } = useInvoicing();
  const confirm = useConfirmDialog();
  useDraftLeaveGuard();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submissionStarted = useRef(false);
  const customer = CUSTOMERS.find((c) => c.id === state.customerId);
  if (!customer) return <Redirect href="/customers" />;

  const { amount, type: payType, bank, reference } = state.payment;
  const isBank = payType === 'bank';
  const isSubmitting = submitting && state.run?.outcome !== 'off';
  const { allocations, credit } = allocateOldestFirst(customer.openInvoices, amount);
  const canRecord = Number.isFinite(amount) && amount > 0 && (!isBank || reference.trim().length > 0);

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow={`${customer.name} · owes ${formatSar(customer.balance)}`}
      title="Record payment"
      withTabBar={false}
      extraBottom={130}
      onBack={() => router.back()}
      overlay={
        <>
          <FooterBar>
            <Button
              label={isSubmitting ? 'Recording payment...' : 'Record payment'}
              variant="light"
              disabled={!canRecord || isSubmitting}
              onPress={() => {
                if (submissionStarted.current && state.run?.outcome !== 'off') return;
                submissionStarted.current = true;
                setSubmitting(true);
                dispatch({
                  type: 'startRun',
                  session: createSession('payment', customer.id, amount, true, state.scenario),
                });
                router.push('/processing');
              }}
            />
          </FooterBar>
          <KeypadSheet
            visible={open}
            onClose={() => setOpen(false)}
            onCancel={async () => {
              if (!(await confirm(DRAFT_DISCARD_CONFIRMATION))) return;
              dispatch({ type: 'resetDraft' });
              requestAnimationFrame(() => (router.canGoBack() ? router.back() : router.replace('/')));
            }}
            stage="amount"
            onLine={() => undefined}
            onAmount={(value) => {
              dispatch({ type: 'setPayment', patch: { amount: value } });
              setOpen(false);
            }}
          />
        </>
      }
    >
      <PressableScale
        haptic
        scaleTo={0.985}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Amount received ${formatSar(amount)}. Tap to enter the amount`}
        style={styles.amountCard}
      >
        <Text style={styles.amountLabel}>Amount received</Text>
        <Text style={[styles.amount, tabular]}>{formatSar(amount)}</Text>
        <Text style={styles.amountHint}>Tap to enter the amount</Text>
      </PressableScale>

      <View style={styles.block}>
        <ChipRow>
          <Chip label="Cash" selected={!isBank} onPress={() => dispatch({ type: 'setPayment', patch: { type: 'cash' } })} />
          <Chip label="Bank" selected={isBank} onPress={() => dispatch({ type: 'setPayment', patch: { type: 'bank' } })} />
        </ChipRow>
      </View>

      {isBank ? (
        <View style={styles.block}>
          <ChipRow>
            {['Bank 1', 'Bank 2', 'Bank 3'].map((label, i) => (
              <Chip key={label} label={label} selected={bank === i} onPress={() => dispatch({ type: 'setPayment', patch: { bank: i } })} />
            ))}
          </ChipRow>
          <View style={styles.field}>
            <Field
              label="Transfer / card reference (required)"
              value={reference}
              onChangeText={(text) => dispatch({ type: 'setPayment', patch: { reference: text } })}
              placeholder="e.g. TRX-48213"
            />
          </View>
        </View>
      ) : null}

      <View style={styles.alloc}>
        <Text style={styles.allocTitle}>Applied oldest first</Text>
        {allocations.map((a) => (
          <View key={a.number} style={styles.allocRow}>
            <Text style={styles.allocName}>{a.number}</Text>
            <Text style={[styles.allocValue, tabular]}>
              {a.applied > 0 ? `SAR ${formatAmount(a.applied)}${a.status === 'partial' ? ' (partial)' : ' (settled)'}` : '—'}
            </Text>
          </View>
        ))}
        {credit > 0 ? <Text style={styles.credit}>Extra SAR {formatAmount(credit)} is kept as customer credit.</Text> : null}
      </View>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  amountCard: { backgroundColor: colors.black, borderRadius: radii.card, padding: spacing.xl },
  amountLabel: { ...type.eyebrow, color: colors.onImageMuted },
  amount: { ...type.displayMd, color: colors.white, marginTop: spacing.sm },
  amountHint: { ...type.caption, color: colors.onImageMuted, marginTop: spacing.sm },
  block: { marginTop: spacing.lg },
  field: { marginTop: spacing.lg },
  alloc: { marginTop: spacing.xl, backgroundColor: colors.mist, borderRadius: radii.card, padding: spacing.lg, gap: spacing.sm },
  allocTitle: { ...type.headline, color: colors.ink, marginBottom: spacing.xs },
  allocRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, minHeight: 28, alignItems: 'center' },
  allocName: { ...type.body, color: colors.ink },
  allocValue: { ...type.bodyMedium, color: colors.ink },
  credit: { ...type.caption, color: colors.muted, marginTop: spacing.xs },
});
