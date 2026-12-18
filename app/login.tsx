import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, spacing, type } from '@/constants/theme';
import { useInvoicing } from '@/features/invoicing/store';
import { getOdooConfig, OdooIntegrationError } from '@/services/odoo/config';
import { OdooJsonRpcClient } from '@/services/odoo/json-rpc';
import { odooSessionManager } from '@/services/odoo/session-runtime';

export default function LoginScreen() {
  const router = useRouter();
  const { state, dispatch } = useInvoicing();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (state.authStatus === 'signed_in') router.replace('/');
  }, [router, state.authStatus]);

  const signIn = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const session = await new OdooJsonRpcClient(getOdooConfig(), odooSessionManager).authenticate(username, password);
      setPassword('');
      dispatch({ type: 'signIn', session });
      router.replace('/');
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Sign in failed. Please try again.';
      setError(message);
      if (reason instanceof OdooIntegrationError && reason.kind === 'configuration') {
        dispatch({ type: 'authStatus', status: 'configuration_error', error: message });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const configurationError =
    state.authStatus === 'configuration_error'
      ? state.authError ?? 'Odoo is not configured for this build.'
      : null;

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
      {state.authStatus === 'restoring' ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
          <Text style={styles.lead}>Checking your Odoo session…</Text>
        </View>
      ) : configurationError ? (
        <>
          <Text style={styles.error}>{configurationError}</Text>
          <Text style={styles.note}>
            Configure EXPO_PUBLIC_ODOO_URL and EXPO_PUBLIC_ODOO_DATABASE in the build environment, then rebuild the app.
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.lead}>Sign in with your Odoo account</Text>
          {state.authError ? <Text style={styles.error}>{state.authError}</Text> : null}
          <Field
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!submitting}
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            editable={!submitting}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            label={submitting ? 'Signing in...' : 'Sign in'}
            disabled={submitting || !username.trim() || !password}
            onPress={() => void signIn()}
          />
          <Text style={styles.note}>Your password is used only to sign in and is never saved on this device.</Text>
        </>
      )}
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  lead: { ...type.body, color: colors.muted, marginBottom: spacing.xl },
  error: { ...type.caption, color: colors.danger, marginTop: spacing.md, marginBottom: spacing.md },
  note: { ...type.caption, color: colors.slate, textAlign: 'center', marginTop: spacing.lg },
});
