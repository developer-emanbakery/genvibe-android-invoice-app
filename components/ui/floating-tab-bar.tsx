import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { House, ReceiptText, UserRound, Wallet, type LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, fonts, motion, radii, shadows, spacing } from '@/constants/theme';
import { useConfirmDialog } from './confirm-dialog';
import { hasUnsavedDraft, useInvoicing } from '@/features/invoicing/store';
import { DRAFT_DISCARD_CONFIRMATION } from '@/features/invoicing/use-draft-leave-guard';
import { PressableScale } from './pressable-scale';

const ICONS: Record<string, LucideIcon> = {
  index: House,
  invoices: ReceiptText,
  cash: Wallet,
  profile: UserRound,
};

const ITEM_H = 48;
const INACTIVE_W = 52;
const ACTIVE_W = 128;

interface ItemProps {
  label: string;
  Icon: LucideIcon;
  focused: boolean;
  onPress: () => void;
}

function TabItem({ label, Icon, focused, onPress }: ItemProps) {
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, { duration: motion.base + 60, easing: motion.easeOut });
  }, [focused, progress]);

  const widthStyle = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [INACTIVE_W, ACTIVE_W]),
  }));
  const pillStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const inactiveIcon = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.5, 1], [0, 0, 1]),
    transform: [{ translateX: interpolate(progress.value, [0, 1], [-6, 0]) }],
  }));

  return (
    <PressableScale
      onPress={onPress}
      haptic
      scaleTo={0.96}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
    >
      <Animated.View style={[styles.item, widthStyle]}>
        <Animated.View style={[styles.activePill, pillStyle]} />
        <View style={styles.iconBox}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, inactiveIcon]}>
            <Icon size={22} color={colors.slate} strokeWidth={1.5} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, pillStyle]}>
            <Icon size={22} color={colors.white} strokeWidth={1.5} />
          </Animated.View>
        </View>
        <Animated.Text numberOfLines={1} style={[styles.label, labelStyle]}>
          {label}
        </Animated.Text>
      </Animated.View>
    </PressableScale>
  );
}

export function FloatingTabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const invoicing = useInvoicing();
  const confirm = useConfirmDialog();

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, spacing.md) }]}>
      <View style={[styles.bar, shadows.float]} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;
          const Icon = ICONS[route.name] ?? House;

          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (focused || event.defaultPrevented) return;
            if (!hasUnsavedDraft(invoicing.state)) {
              navigateToTab(route.key);
              return;
            }
            void confirm(DRAFT_DISCARD_CONFIRMATION).then((discard) => {
              if (!discard) return;
              invoicing.dispatch({ type: 'resetDraft' });
              requestAnimationFrame(() => navigateToTab(route.key));
            });
          };

          return <TabItem key={route.key} label={label} Icon={Icon} focused={focused} onPress={onPress} />;
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.xl, right: spacing.xl },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
  },
  item: {
    height: ITEM_H,
    borderRadius: ITEM_H / 2,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  activePill: {
    ...StyleSheet.absoluteFill,
    borderRadius: ITEM_H / 2,
    backgroundColor: colors.black,
  },
  iconBox: { position: 'absolute', left: 0, top: 0, width: INACTIVE_W, height: ITEM_H },
  center: { alignItems: 'center', justifyContent: 'center' },
  label: {
    position: 'absolute',
    left: 44,
    right: 10,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.white,
  },
});
