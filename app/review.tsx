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
  const customer = CUSTOMERS.find((c) => c.id === state.customerId);
  if (!customer || state.cart.length === 0) return <Redirect href="/customers" />;

  const totals = calcTotals(state.cart);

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
            label="Create invoice"
            variant="light"
            disabled={state.paid === null}
            onPress={() => {
              dispatch({ type: 'startRun', session: createSession('invoice', customer.id, totals.total, state.paid === true) });
              router.push('/processing');
            }}
          />
        </FooterBar>
      }
    >
      <Receipt customer={customer.name} lines={state.cart} totals={totals} />
      <Text style={styles.note}>Preview only. Final totals and VAT come from Odoo.</Text>

      <Text style={styles.question}>Did the customer pay now?</Text>
      <ChipRow>
        <Chip label="Paid (cash)" selected={state.paid === true} onPress={() => dispatch({ type: 'setPaid', paid: true })} />
        <Chip label="Not paid" selected={state.paid === false} onPress={() => dispatch({ type: 'setPaid', paid: false })} />
      </ChipRow>
      <View style={styles.spacer} />
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  note: { ...type.caption, color: colors.slate, marginTop: spacing.md, marginBottom: spacing.xxl },
  question: { ...type.title, color: colors.ink, marginBottom: spacing.md },
  spacer: { height: spacing.sm },
});
