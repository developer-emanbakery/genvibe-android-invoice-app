import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { FooterBar } from '@/components/ui/footer-bar';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, spacing, type } from '@/constants/theme';
import { CUSTOMERS, PRODUCTS } from '@/data/repository';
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
  const hasOdooMappings =
    Number.isSafeInteger(customer.odooId) &&
    state.cart.every((line) => Number.isSafeInteger(PRODUCTS.find((product) => product.id === line.productId)?.odooId));
  const canCreate = Number.isFinite(totals.total) && totals.total > 0 && hasOdooMappings;
  const canRetryCreate = state.run?.outcome === 'create_error' && !state.run.operationUncertain;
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
            disabled={!canCreate || isSubmitting}
            onPress={() => {
              if (submissionStarted.current && !canRetryCreate) return;
              submissionStarted.current = true;
              setSubmitting(true);
              dispatch({
                type: 'startRun',
                session: createSession(customer.id, totals.total),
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
      {!hasOdooMappings ? (
        <Text style={styles.note}>
          Invoice creation is unavailable until customer and product records are synchronized with Odoo.
        </Text>
      ) : (
        <Text style={styles.note}>Preview only. Final totals and VAT come from Odoo.</Text>
      )}

      <Text style={styles.note}>
        This integration creates and posts the invoice in Odoo. Payment registration is not available yet.
      </Text>
      <View style={styles.spacer} />
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  invalid: { ...type.body, color: colors.danger },
  note: { ...type.caption, color: colors.slate, marginTop: spacing.md, marginBottom: spacing.xxl },
  spacer: { height: spacing.sm },
});
