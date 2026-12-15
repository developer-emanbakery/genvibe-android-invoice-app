import { StubScreen } from '@/components/ui/stub-screen';

export default function PrinterScreen() {
  return (
    <StubScreen
      back
      title="Printer settings"
      description="Choose the paper width and print a test page."
      items={['58, 70 or 80 mm paper', 'Paired Bluetooth printer status', 'Print test page']}
    />
  );
}
