import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { HeroSheet } from '@/components/ui/hero-sheet';
import { IMAGES } from '@/constants/images';
import { colors, motion, radii, spacing, type } from '@/constants/theme';
import { useConfirmDialog } from '@/components/ui/confirm-dialog';
import { buildSteps, failureAt } from '@/features/invoicing/run';
import { DRAFT_DISCARD_CONFIRMATION } from '@/features/invoicing/use-draft-leave-guard';
import { useInvoicing } from '@/features/invoicing/store';
import { CUSTOMERS, PRODUCTS } from '@/data/mock';
import {
  getOdooConfig,
  getOdooCredentials,
  OdooIntegrationError,
  OdooInvoicePostError,
} from '@/services/odoo/config';
import { createAndPostCustomerInvoice, mapInvoiceLines, retryPostingCustomerInvoice } from '@/services/odoo/invoices';

const STEP_MS = 900;

function Spinner() {
  const rotation = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    rotation.value = withRepeat(withTiming(360, { duration: 1000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(rotation);
  }, [rotation, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  return <Animated.View style={[styles.spinner, style]} />;
}

export default function ProcessingScreen() {
  const router = useRouter();
  const { state, dispatch } = useInvoicing();
  const confirm = useConfirmDialog();
  const run = state.run;
  const confirming = useRef(false);
  const attemptedRun = useRef<string | null>(null);
  const [step, setStep] = useState(0);

  const steps = useMemo(() => (run ? buildSteps(run.kind, run.scenario, run.paid, run.provider) : []), [run]);

  useEffect(() => {
    if (!run || run.archived || run.outcome !== null) return;
    if (run.provider === 'odoo' && run.kind === 'invoice') {
      if (attemptedRun.current === run.reference) return;
      attemptedRun.current = run.reference;
      setStep(0);
      void (async () => {
        try {
          const config = getOdooConfig();
          if (!config) throw new OdooIntegrationError('Odoo is not configured for this build.', 'configuration');
          const credentials = getOdooCredentials(config);
          const customer = CUSTOMERS.find((item) => item.id === run.customerId);
          if (!customer) throw new OdooIntegrationError('The selected customer could not be found.', 'validation');
          const productIds = new Map(PRODUCTS.map((product) => [product.id, product.odooId]));
          const lines = mapInvoiceLines(state.cart, productIds);
          setStep(run.odooMoveId ? 2 : 1);

          const invoice = run.odooMoveId
            ? await retryPostingCustomerInvoice(config, credentials, run.odooMoveId)
            : await createAndPostCustomerInvoice(
                config,
                credentials,
                customer.odooId ?? 0,
                lines,
                (moveId) => {
                  dispatch({ type: 'updateRun', patch: { odooMoveId: moveId } });
                  setStep(2);
                },
              );
          dispatch({
            type: 'updateRun',
            patch: {
              odooMoveId: invoice.moveId,
              odooMoveName: invoice.name,
              reference: invoice.name || run.reference,
              outcome: 'ok',
              errorMessage: undefined,
              operationUncertain: false,
            },
          });
          router.replace('/result');
        } catch (reason) {
          const postError = reason instanceof OdooInvoicePostError ? reason : null;
          const integrationError =
            reason instanceof OdooIntegrationError
              ? reason
              : new OdooIntegrationError('The Odoo invoice request failed.', 'rpc');
          dispatch({
            type: 'updateRun',
            patch: {
              ...(postError ? { odooMoveId: postError.moveId } : {}),
              outcome: postError ? 'post_error' : 'create_error',
              errorMessage: integrationError.message,
              operationUncertain: integrationError.uncertain,
            },
          });
          router.replace('/result');
        }
      })();
      return;
    }

    const timer = setTimeout(() => {
      const failure = failureAt(run.kind, run.scenario, run.paid, step);
      if (failure) {
        dispatch({ type: 'setOutcome', outcome: failure });
        router.replace('/result');
      } else if (step + 1 >= steps.length) {
        dispatch({ type: 'setOutcome', outcome: 'ok' });
        router.replace('/result');
      } else {
        setStep(step + 1);
      }
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [dispatch, router, run, state.cart, step, steps]);

  useEffect(() => {
    if (!run) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (confirming.current) return true;
      confirming.current = true;
      void confirm(DRAFT_DISCARD_CONFIRMATION).then((discard) => {
        confirming.current = false;
        if (!discard) return;
        dispatch({ type: 'resetDraft' });
        requestAnimationFrame(() => {
          if (router.canDismiss()) router.dismissAll();
          else router.replace('/');
        });
      });
      return true;
    });
    return () => subscription.remove();
  }, [confirm, dispatch, router, run]);

  if (!run) return <Redirect href="/" />;

  return (
    <HeroSheet
      image={IMAGES.hero}
      heroHeight={240}
      size="md"
      eyebrow={run.reference}
      title={run.kind === 'invoice' ? 'Creating invoice' : 'Recording payment'}
      withTabBar={false}
    >
      <Text style={styles.lead}>Keep the app open. Each step shows what is really happening.</Text>
      <View style={styles.steps} accessibilityLiveRegion="polite">
        {steps.map((label, i) => {
          const done = i < step;
          const active = i === step;
          return (
            <View key={label} style={[styles.row, { opacity: i > step ? 0.4 : 1 }]}>
              <View style={[styles.dot, done && styles.dotDone]}>
                {done ? <Check size={16} color={colors.white} strokeWidth={2} /> : active ? <Spinner /> : null}
              </View>
              <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
            </View>
          );
        })}
      </View>
    </HeroSheet>
  );
}

const styles = StyleSheet.create({
  lead: { ...type.body, color: colors.muted, marginBottom: spacing.xl },
  steps: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  dot: { width: 32, height: 32, borderRadius: radii.pill, backgroundColor: colors.mist, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.black },
  spinner: { width: 20, height: 20, borderRadius: 10, borderWidth: 2.5, borderColor: colors.ink, borderTopColor: 'transparent' },
  label: { ...type.bodyMedium, color: colors.ink, flex: 1 },
  labelActive: { fontFamily: 'Outfit_600SemiBold' },
});

// Keeps the shared motion tokens referenced for future tuning of step timing.
void motion;
