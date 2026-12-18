import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, spacing, type } from '@/constants/theme';
import { DEMO_USER } from '@/data/mock';
import { useInvoicing } from '@/features/invoicing/store';
import { clearOdooCredentials, getOdooConfig, OdooIntegrationError, setOdooCredentials } from '@/services/odoo/config';
import { OdooJsonRpcClient } from '@/services/odoo/json-rpc';

export default function LoginScreen() {
  const router = useRouter();
  const { dispatch } = useInvoicing();
  const [username, setUsername] = useState<string>(DEMO_USER.email);
  const [password, setPassword] = useState<string>('demo');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const configured = Boolean(process.env.EXPO_PUBLIC_ODOO_URL || process.env.EXPO_PUBLIC_ODOO_DATABASE);

  const signIn = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const config = getOdooConfig();
      if (config) {
        if (!username.trim() || !password) {
          setError('Enter your Odoo username and password.');
          return;
        }
        const client = new OdooJsonRpcClient(config);
        const uid = await client.authenticate(username.trim(), password);
        setOdooCredentials(config, { uid, username: username.trim(), password });
        dispatch({ type: 'signIn', provider: 'odoo', username: username.trim() });
      } else {
        clearOdooCredentials();
        dispatch({ type: 'signIn', provider: 'demo', username: DEMO_USER.name });
      }
      router.replace('/');
    } catch (reason) {
      setError(reason instanceof OdooIntegrationError ? reason.message : 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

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
      <Text style={styles.lead}>{configured ? 'Sign in with your Odoo account' : 'Sign in to the demo app'}</Text>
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
      <Button label={submitting ? 'Signing in...' : 'Sign in'} disabled={submitting} onPress={() => void signIn()} />
      {configured ? (
        <Button
          label="Continue in demo mode"
          variant="outline"
          disabled={submitting}
          onPress={() => {
            clearOdooCredentials();
            dispatch({ type: 'signIn', provider: 'demo', username: DEMO_USER.name });
            router.replace('/');
          }}
        />
      ) : null}
      <Text style={styles.note}>
        {configured
          ? 'Odoo credentials are kept in memory only and cleared when you sign out.'
          : 'Demo prototype: any credentials open the app.'}
      </Text>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  lead: { ...type.body, color: colors.muted, marginBottom: spacing.xl },
  error: { ...type.caption, color: colors.danger, marginTop: spacing.md, marginBottom: spacing.md },
  note: { ...type.caption, color: colors.slate, textAlign: 'center', marginTop: spacing.lg },
});
