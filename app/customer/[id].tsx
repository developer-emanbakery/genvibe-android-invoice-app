import { useLocalSearchParams } from 'expo-router';
import { StubScreen } from '@/components/ui/stub-screen';
import { CUSTOMERS } from '@/data/mock';

export default function CustomerProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const customer = CUSTOMERS.find((c) => c.id === id);

  return (
    <StubScreen
      back
      title={customer?.name ?? 'Customer'}
      description="Balance, open invoices and recent payments for this customer."
      items={['New invoice and Record payment actions', 'Open invoices, tap to view or print', 'Recent payments with receipt printing']}
    />
  );
}
