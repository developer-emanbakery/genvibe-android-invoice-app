import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { FooterBar } from '@/components/ui/footer-bar';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, spacing, type } from '@/constants/theme';
import { CUSTOMERS } from '@/data/mock';
import { calcTotals } from '@/features/invoicing/calc';
import { Receipt } from '@/features/invoicing/receipt';
import { createSession } from '@/features/invoicing/run';
import { useInvoicing } from '@/features/invoicing/store';
import { useDraftLeaveGuard } from '@/features/invoicing/use-draft-leave-guard';

export default function ReviewScreen() {
  const router = useRouter();
  const { state, dispatch } = useInvoicing();
  useDraftLeaveGuard();
  const [submitting, setSubmitting] = useState(false);
  const submissionStarted = useRef(false);
  const customer = CUSTOMERS.find((c) => c.id === state.customerId);
  if (!customer || state.cart.length === 0) return <Redirect href="/customers" />;

  const totals = calcTotals(state.cart);
  const canCreate = Number.isFinite(totals.total) && totals.total > 0;
  const canRetryCreate = state.run?.outcome === 'off' ||
    (state.run?.outcome === 'create_error' && !state.run.operationUncertain);
  const isSubmitting = submitting && !canRetryCreate;

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow={customer.name}
      title="Review invoice"
      withTabBar={false}
      extraBottom={130}
      onBack={() => router.back()}
      overlay={
        <FooterBar>
          <Button
            label={isSubmitting ? 'Creating invoice...' : 'Create invoice'}
            variant="light"
            disabled={(state.provider === 'demo' && state.paid === null) || !canCreate || isSubmitting}
            onPress={() => {
              if (submissionStarted.current && !canRetryCreate) return;
              submissionStarted.current = true;
              setSubmitting(true);
              dispatch({
                type: 'startRun',
                session: createSession(
                  'invoice',
                  customer.id,
                  totals.total,
                  state.provider === 'demo' && state.paid === true,
                  state.scenario,
                  state.provider,
                ),
              });
              router.push('/processing');
            }}
          />
        </FooterBar>
      }
    >
      {canCreate ? (
        <Receipt customer={customer.name} lines={state.cart} totals={totals} />
      ) : (
        <Text style={styles.invalid}>This invoice has an invalid total. Return to products and correct the amounts.</Text>
      )}
      <Text style={styles.note}>Preview only. Final totals and VAT come from Odoo.</Text>

      {state.provider === 'odoo' ? (
        <Text style={styles.note}>This Odoo integration creates and posts the invoice only. Payment registration is separate.</Text>
      ) : (
        <>
          <Text style={styles.question}>Did the customer pay now?</Text>
          <ChipRow>
            <Chip label="Paid (cash)" selected={state.paid === true} onPress={() => dispatch({ type: 'setPaid', paid: true })} />
            <Chip label="Not paid" selected={state.paid === false} onPress={() => dispatch({ type: 'setPaid', paid: false })} />
          </ChipRow>
        </>
      )}
      <View style={styles.spacer} />
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  invalid: { ...type.body, color: colors.danger },
  note: { ...type.caption, color: colors.slate, marginTop: spacing.md, marginBottom: spacing.xxl },
  question: { ...type.title, color: colors.ink, marginBottom: spacing.md },
  spacer: { height: spacing.sm },
});
