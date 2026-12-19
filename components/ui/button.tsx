import { ActivityIndicator, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { colors, fonts, radii, spacing } from '@/constants/theme';
import { PressableScale } from './pressable-scale';

type Variant = 'primary' | 'outline' | 'danger' | 'light' | 'ghost';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  Icon?: LucideIcon;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}

const palette: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.black, fg: colors.white, border: colors.black },
  outline: { bg: 'transparent', fg: colors.ink, border: colors.line },
  danger: { bg: colors.danger, fg: colors.white, border: colors.danger },
  light: { bg: colors.white, fg: colors.ink, border: colors.white },
  ghost: { bg: 'transparent', fg: colors.muted, border: 'transparent' },
};

/** Full-width pill button, 56pt tall. */
export function Button({ label, onPress, variant = 'primary', Icon, disabled, loading = false, style }: Props) {
  const p = palette[variant];
  return (
    <PressableScale
      haptic
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={[styles.base, { backgroundColor: p.bg, borderColor: p.border }, style]}
    >
      {loading ? <ActivityIndicator size="small" color={p.fg} /> : Icon ? <Icon size={20} color={p.fg} strokeWidth={1.5} /> : null}
      <Text style={[styles.label, { color: p.fg }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  label: { fontFamily: fonts.semibold, fontSize: 16, letterSpacing: -0.1 },
});
