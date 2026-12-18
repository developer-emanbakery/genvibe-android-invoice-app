import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { useToast } from '@/components/ui/toast';
import { IMAGES } from '@/constants/images';
import { colors, spacing, type } from '@/constants/theme';
import { CustomerList } from '@/features/home/customer-list';
import { useInvoicing } from '@/features/invoicing/store';
import { useDraftLeaveGuard } from '@/features/invoicing/use-draft-leave-guard';
import type { Customer } from '@/features/invoicing/types';

export default function CustomersScreen() {
  const router = useRouter();
  const toast = useToast();
  const { state, dispatch } = useInvoicing();
  const mode = state.pickMode;
  useDraftLeaveGuard();

  const title = mode === 'invoice' ? 'Choose customer' : mode === 'payment' ? 'Who paid?' : 'Customers';
  const lead =
    mode === 'invoice'
      ? 'Pick who the new invoice is for.'
      : mode === 'payment'
        ? 'Pick the customer who is paying now.'
        : 'Open a customer to see balance and invoices.';

  if (state.authStatus === 'restoring') {
    return (
      <HeroSheet image={IMAGES.hero} heroHeight={220} size="md" title="Customers" withTabBar={false}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.lead}>Restoring your Odoo session…</Text>
        </View>
      </HeroSheet>
    );
  }
  if (!state.signedIn) return <Redirect href="/login" />;

  const onSelect = (customer: Customer) => {
    if (mode === 'invoice') {
      dispatch({ type: 'beginDraft', kind: 'invoice', customerId: customer.id });
      router.push('/products');
    } else if (mode === 'payment') {
      if (customer.balance > 0) {
        dispatch({ type: 'beginDraft', kind: 'payment', customerId: customer.id });
        router.push('/payment');
      } else {
        toast('This customer owes nothing.');
      }
    } else {
      router.push({ pathname: '/customer/[id]', params: { id: customer.id } });
    }
  };

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      title={title}
      withTabBar={false}
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
    >
      <Text style={styles.lead}>{lead}</Text>
      <CustomerList onSelect={onSelect} />
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  lead: { ...type.body, color: colors.muted, marginBottom: spacing.lg },
  loading: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
});
