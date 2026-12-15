import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, shadows, spacing, tabular, type } from '@/constants/theme';

/** Sticky dark action bar with large top radii. Pass as HeroSheet `overlay`. */
export function FooterBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, shadows.float, { paddingBottom: insets.bottom + spacing.lg }]}>{children}</View>
  );
}

export function FooterRow({ left, right }: { left: string; right: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.left}>{left}</Text>
      <Text style={[styles.right, tabular]}>{right}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    backgroundColor: colors.black,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  left: { ...type.body, color: colors.onImageMuted },
  right: { ...type.title, color: colors.white },
});
