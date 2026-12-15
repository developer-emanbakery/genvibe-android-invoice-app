import { StubScreen } from '@/components/ui/stub-screen';

export default function InvoicesScreen() {
  return (
    <StubScreen
      title="My invoices"
      description="Every invoice you have issued, filtered by day."
      items={['Today, Yesterday and date filters', 'Cleared and pending status', 'Open an invoice to print or share']}
    />
  );
}
