import { StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import {
  FilePlus2,
  HandCoins,
  Printer,
  ReceiptText,
  Tags,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { colors, fonts, spacing } from '@/constants/theme';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useInvoicing } from '@/features/invoicing/store';
import { useToast } from '@/components/ui/toast';

interface ActionDef {
  label: string;
  Icon: LucideIcon;
  href: Href;
  pick?: 'invoice' | 'payment';
}

const ACTIONS: ActionDef[] = [
  { label: 'New invoice', Icon: FilePlus2, href: '/customers', pick: 'invoice' },
  { label: 'Payment', Icon: HandCoins, href: '/customers', pick: 'payment' },
  { label: 'Customers', Icon: Users, href: '/customers' },
  { label: 'Invoices', Icon: ReceiptText, href: '/invoices' },
  { label: 'My cash', Icon: Wallet, href: '/cash' },
  { label: 'Printer', Icon: Printer, href: '/printer' },
  { label: 'Price list', Icon: Tags, href: { pathname: '/products', params: { mode: 'list' } } },
  { label: 'Profile', Icon: UserRound, href: '/profile' },
];

export function QuickActionGrid() {
  const router = useRouter();
  const { state, dispatch } = useInvoicing();
  const toast = useToast();

  return (
    <View className="flex-row flex-wrap" style={styles.grid}>
      {ACTIONS.map(({ label, Icon, href, pick }) => (
        <PressableScale
          key={label}
          haptic
          accessibilityRole="button"
          accessibilityLabel={label}
          style={styles.item}
          onPress={() => {
            if (pick === 'payment' && state.provider === 'odoo') {
              toast('Customer payment recording is not integrated with Odoo yet.');
              return;
            }
            dispatch({ type: 'setPickMode', mode: pick ?? null });
            router.push(href);
          }}
        >
          <View style={styles.circle}>
            <Icon size={26} color={colors.ink} strokeWidth={1.25} />
          </View>
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { rowGap: spacing.lg },
  item: { width: '25%', alignItems: 'center', minHeight: 96 },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mist,
  },
  label: { marginTop: spacing.sm, fontFamily: fonts.medium, fontSize: 12, color: colors.ink },
});
