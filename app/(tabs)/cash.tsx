import { StubScreen } from '@/components/ui/stub-screen';

export default function CashScreen() {
  return (
    <StubScreen
      title="My cash"
      description="Cash in hand and bank payments for the day."
      items={['Today and Yesterday totals', 'Cash and bank split', 'Totals synced from Odoo']}
    />
  );
}
