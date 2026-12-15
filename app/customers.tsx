import { StubScreen } from '@/components/ui/stub-screen';

export default function CustomersScreen() {
  return (
    <StubScreen
      back
      title="Choose customer"
      description="Pick who the invoice or payment is for."
      items={['Search the full customer list', 'Balance and settled status', 'Continues to products or payment']}
    />
  );
}
