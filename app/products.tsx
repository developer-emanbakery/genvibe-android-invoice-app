import { StubScreen } from '@/components/ui/stub-screen';

export default function ProductsScreen() {
  return (
    <StubScreen
      back
      title="Add products"
      description="Tap a product to enter quantity and price in a bottom-sheet keypad."
      items={['Quantity then price per unit', 'Maximum price limit check per product', 'Cart total with 15% VAT']}
    />
  );
}
