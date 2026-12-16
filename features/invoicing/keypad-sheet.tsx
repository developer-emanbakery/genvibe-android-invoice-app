import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Keypad } from '@/components/ui/keypad';
import { colors, radii, spacing, tabular, type } from '@/constants/theme';
import { formatAmount } from '@/lib/format';
import { canUseDecimal, initialKeypadState, pressKey, type KeypadKey, type KeypadStage, type KeypadState } from './keypad';
import type { Product } from './types';

interface Props {
  visible: boolean;
  onClose: () => void;
  onCancel?: () => void;
  /** First stage when opened: 'quantity' (then price) or 'amount'. */
  stage: KeypadStage;
  product?: Product;
  onLine: (quantity: number, price: number) => void;
  onAmount: (amount: number) => void;
}

function Cursor() {
  const opacity = useSharedValue(1);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    opacity.value = withRepeat(withTiming(0, { duration: 520, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.cursor, style]} />;
}

/** The custom numeric keypad, presented as a bottom sheet. Logic lives in keypad.ts. */
export function KeypadSheet(props: Props) {
  return <KeypadSheetContent key={`${props.stage}:${props.product?.id ?? ''}`} {...props} />;
}

function KeypadSheetContent({ visible, onClose, onCancel, stage, product, onLine, onAmount }: Props) {
  const [ks, setKs] = useState<KeypadState>(() => initialKeypadState(stage));
  const submitted = useRef(false);

  useEffect(() => {
    if (visible) submitted.current = false;
  }, [visible]);

  const handleKey = (key: KeypadKey) => {
    if (submitted.current) return;
    const out = pressKey(ks, key, product);
    setKs(out.state);
    if (out.result?.kind === 'line') {
      submitted.current = true;
      setKs(initialKeypadState(stage));
      onLine(out.result.quantity, out.result.price);
    } else if (out.result?.kind === 'amount') {
      submitted.current = true;
      setKs(initialKeypadState(stage));
      onAmount(out.result.amount);
    }
  };

  const name = product?.name ?? '';
  const title =
    ks.stage === 'quantity' ? `${name}: quantity` : ks.stage === 'price' ? `${name}: price per unit (SAR)` : 'Amount received (SAR)';
  const hint =
    ks.stage === 'price'
      ? `Quantity ${ks.quantity}${product ? ` · maximum SAR ${formatAmount(product.maxPrice)}` : ''}`
      : ks.stage === 'quantity'
        ? product?.allowDecimalQty
          ? 'Sold by weight: decimals allowed'
          : 'Whole units only'
        : 'Enter what the customer handed over';

  return (
    <BottomSheet visible={visible} onClose={onClose} accessibilityLabel={title}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.hint}>{hint}</Text>

      <View style={styles.display} accessible accessibilityLabel={`Value ${ks.value || 'empty'}`}>
        <Text style={[styles.value, tabular]}>{ks.value}</Text>
        <Cursor />
      </View>

      {ks.error ? (
        <View style={styles.error} accessibilityLiveRegion="polite">
          <Text style={styles.errorText}>{ks.error}</Text>
        </View>
      ) : null}

      <View style={styles.pad}>
        <Keypad onKey={handleKey} decimalEnabled={canUseDecimal(ks.stage, product)} />
      </View>
      <View style={styles.actions}>
        <Button label="Cancel" variant="outline" onPress={onCancel ?? onClose} style={styles.actionButton} />
        <Button label="OK" onPress={() => handleKey('ok')} style={styles.actionButton} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { ...type.headline, color: colors.ink },
  hint: { ...type.caption, color: colors.slate, marginTop: 2 },
  display: {
    marginTop: spacing.lg,
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
    paddingHorizontal: spacing.xs,
  },
  value: { ...type.amount, color: colors.ink },
  cursor: { width: 3, height: 40, marginLeft: 3, backgroundColor: colors.ink, borderRadius: 2 },
  error: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.field,
    backgroundColor: colors.dangerSoft,
  },
  errorText: { ...type.caption, color: colors.danger, fontFamily: 'Outfit_500Medium' },
  pad: { marginTop: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  actionButton: { flex: 1, minHeight: 56, paddingHorizontal: spacing.sm },
});
