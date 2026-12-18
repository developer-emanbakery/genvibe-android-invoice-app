import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { LogOut, Printer } from 'lucide-react-native';
import { Button } from '@/components/ui/button';
import { useConfirmDialog } from '@/components/ui/confirm-dialog';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, fonts, radii, spacing, type } from '@/constants/theme';
import { useInvoicing } from '@/features/invoicing/store';
import { initials } from '@/lib/format';
import { getOdooConfig } from '@/services/odoo/config';
import { odooSessionManager } from '@/services/odoo/session-runtime';
import { useToast } from '@/components/ui/toast';
import { OdooLogoutError } from '@/services/odoo/session-manager';

export default function ProfileScreen() {
  const router = useRouter();
  const { state, dispatch } = useInvoicing();
  const confirm = useConfirmDialog();
  const toast = useToast();
  const [loggingOut, setLoggingOut] = useState(false);
  const displayName = state.name ?? state.username ?? 'Odoo user';

  const signOut = async () => {
    if (loggingOut) return;
    const confirmed = await confirm({
      title: 'Log out?',
      message: 'Are you sure you want to log out of your account?',
      cancelLabel: 'Cancel',
      confirmLabel: 'Log Out',
    });
    if (!confirmed) return;

    setLoggingOut(true);
    let logoutWarning: string | null = null;
    try {
      await odooSessionManager.destroy(getOdooConfig());
    } catch (error) {
      logoutWarning =
        error instanceof OdooLogoutError && error.localSessionClearFailed
          ? 'The saved session could not be cleared from this device. Reopen the app and retry sign out.'
          : 'Signed out on this device, but Odoo could not confirm session revocation.';
    } finally {
      dispatch({ type: 'signOut' });
      router.replace('/login');
      setLoggingOut(false);
    }
    if (logoutWarning) toast(logoutWarning);
  };

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={220}
      size="md"
      eyebrow="Connected to Odoo"
      title="Profile"
    >
      <View style={styles.user}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(displayName)}</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.caption}>App version {Constants.expoConfig?.version ?? 'unknown'}</Text>
        </View>
      </View>

      <View style={styles.gap}>
        <Button label="Printer settings" Icon={Printer} variant="outline" onPress={() => router.push('/printer')} />
      </View>

      <View style={styles.gap}>
        <Button
          label={loggingOut ? 'Logging out...' : 'Log out'}
          Icon={LogOut}
          variant="danger"
          disabled={loggingOut}
          onPress={() => void signOut()}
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
});
