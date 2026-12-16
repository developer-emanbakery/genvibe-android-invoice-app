import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { House, ReceiptText, UserRound, Wallet, type LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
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
  activeWidth: number;
  onPress: () => void;
}

function TabItem({ label, Icon, focused, activeWidth, onPress }: ItemProps) {
  const progress = useSharedValue(focused ? 1 : 0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    progress.set(
      reducedMotion ? (focused ? 1 : 0) : withTiming(focused ? 1 : 0, { duration: motion.base + 60, easing: motion.easeOut }),
    );
  }, [focused, progress, reducedMotion]);

  const widthStyle = useAnimatedStyle(() => ({
    width: interpolate(progress.get(), [0, 1], [INACTIVE_W, activeWidth]),
  }));
  const pillStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const inactiveIcon = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));
  const activeIcon = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.5, 1], [0, 0, 1]),
    transform: [{ translateX: interpolate(progress.get(), [0, 1], [-6, 0]) }],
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
          <Animated.View style={[StyleSheet.absoluteFill, styles.center, activeIcon]}>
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
  const { width } = useWindowDimensions();
  const activeWidth = Math.min(
    ACTIVE_W,
    Math.max(INACTIVE_W, width - spacing.xl * 2 - spacing.sm * 2 - INACTIVE_W * 3),
  );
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

          return (
            <TabItem
              key={route.key}
              label={label}
              Icon={Icon}
              focused={focused}
              activeWidth={activeWidth}
              onPress={onPress}
            />
          );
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
