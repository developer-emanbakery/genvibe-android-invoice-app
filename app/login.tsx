import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, spacing, type } from '@/constants/theme';
import { DEMO_USER } from '@/data/mock';
import { useInvoicing } from '@/features/invoicing/store';

export default function LoginScreen() {
  const router = useRouter();
  const { dispatch } = useInvoicing();

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={330}
      eyebrow="Eman Bakeries"
      title="Welcome"
      titleLight="back."
      withTabBar={false}
      hideProfile
    >
      <Text style={styles.lead}>Sign in with your Odoo account</Text>
      <Field label="Username" defaultValue={DEMO_USER.email} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Password" defaultValue="demo" secureTextEntry />
      <Button
        label="Sign in"
        onPress={() => {
          dispatch({ type: 'signIn' });
          router.replace('/');
        }}
      />
      <Text style={styles.note}>Demo prototype: any credentials open the app.</Text>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  lead: { ...type.body, color: colors.muted, marginBottom: spacing.xl },
  note: { ...type.caption, color: colors.slate, textAlign: 'center', marginTop: spacing.lg },
});
