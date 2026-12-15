import { StubScreen } from '@/components/ui/stub-screen';

export default function ProfileScreen() {
  return (
    <StubScreen
      title="Profile"
      description="Your account, printer shortcut and the demo scenario switcher."
      items={['Success, queue, ZATCA and payment-failure scenarios', 'Printer settings', 'Sign out']}
    />
  );
}
