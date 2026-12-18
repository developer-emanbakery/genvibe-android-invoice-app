import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LogOut, Printer } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { useConfirmDialog } from '@/components/ui/confirm-dialog';
import { Chip, ChipRow } from '@/components/ui/chip';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, fonts, radii, spacing, type } from '@/constants/theme';
import { DEMO_USER } from '@/data/mock';
import { useInvoicing } from '@/features/invoicing/store';
import type { DemoScenario } from '@/features/invoicing/types';
import { clearOdooCredentials } from '@/services/odoo/config';

const SCENARIOS: { id: DemoScenario; label: string }[] = [
  { id: 'ok', label: 'Success' },
  { id: 'queue', label: 'Waiting in line' },
  { id: 'zatca', label: 'ZATCA rejects' },
  { id: 'pay', label: 'Payment fails' },
  { id: 'off', label: 'No internet' },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { state, dispatch } = useInvoicing();
  const confirm = useConfirmDialog();

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow={state.provider === 'odoo' ? 'Connected to Odoo' : DEMO_USER.email}
      title="Profile"
    >
      <View style={styles.user}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{DEMO_USER.initials}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.name}>{state.username ?? DEMO_USER.name}</Text>
          <Text style={styles.caption}>App version {DEMO_USER.appVersion}</Text>
        </View>
      </View>

      <View style={styles.gap}>
        <Button label="Printer settings" Icon={Printer} variant="outline" onPress={() => router.push('/printer')} />
      </View>

      {state.provider === 'demo' ? (
        <View style={styles.demo}>
          <Text style={styles.demoTitle}>Demo only: next result</Text>
          <Text style={styles.caption}>Choose what the next invoice or payment will do.</Text>
          <View style={styles.chips}>
            <ChipRow wrap>
              {SCENARIOS.map((s) => (
                <Chip
                  key={s.id}
                  label={s.label}
                  selected={state.scenario === s.id}
                  style={styles.chip}
                  onPress={() => dispatch({ type: 'setScenario', scenario: s.id })}
                />
              ))}
            </ChipRow>
          </View>
        </View>
      ) : null}

      <View style={styles.gap}>
        <Button
          label="Sign out"
          Icon={LogOut}
          variant="danger"
          onPress={async () => {
            const confirmed = await confirm({
              title: 'Log out?',
              message: 'Are you sure you want to log out of your account?',
              cancelLabel: 'Cancel',
              confirmLabel: 'Log Out',
            });
            if (!confirmed) return;
            clearOdooCredentials();
            dispatch({ type: 'signOut' });
            router.replace('/login');
          }}
        />
      </View>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  user: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.xl, borderRadius: radii.card, backgroundColor: colors.black },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.onImageFaint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.medium, fontSize: 18, color: colors.white },
  name: { ...type.title, color: colors.white },
  caption: { ...type.caption, color: colors.slate, marginTop: 2 },
  gap: { marginTop: spacing.lg },
  demo: { marginTop: spacing.xl, padding: spacing.lg, borderRadius: radii.card, backgroundColor: colors.mist },
  demoTitle: { ...type.headline, color: colors.ink },
  chips: { marginTop: spacing.lg },
  chip: { flexGrow: 1, flexBasis: '45%', backgroundColor: colors.white },
});
