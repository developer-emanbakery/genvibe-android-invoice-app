import { useEffect, type ReactNode } from 'react';
import { BackHandler, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, motion, radii, shadows, spacing } from '@/constants/theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  accessibilityLabel: string;
  children: ReactNode;
}

/**
 * Slides up from the bottom with a soft, slow ease. Drag the grabber down (or tap the scrim)
 * to dismiss. It remains mounted offscreen so the exit animation can finish smoothly.
 */
export function BottomSheet({ visible, onClose, accessibilityLabel, children }: Props) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const progress = useSharedValue(0);
  const drag = useSharedValue(0);
  const sheetHeight = useSharedValue(windowHeight);

  useEffect(() => {
    if (visible) {
      drag.value = 0;
      progress.value = withTiming(1, { duration: motion.slow, easing: motion.easeOut });
      return;
    }
    progress.value = withTiming(0, { duration: motion.base, easing: motion.easeInOut });
  }, [visible, progress, drag]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .onUpdate((e) => {
      // Reanimated shared values are intentionally mutable from gesture callbacks.
      // eslint-disable-next-line react-hooks/immutability
      drag.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        onClose();
      } else {
        // eslint-disable-next-line react-hooks/immutability
        drag.value = withTiming(0, { duration: motion.base, easing: motion.easeOut });
      }
    });

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * sheetHeight.value + drag.value }],
  }));

  return (
    <View
      style={styles.overlay}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrimStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        accessibilityLabel={accessibilityLabel}
        onLayout={(e) => {
          sheetHeight.value = e.nativeEvent.layout.height;
        }}
        style={[styles.sheet, shadows.sheet, { paddingBottom: insets.bottom + spacing.lg }, sheetStyle]}
      >
        <GestureDetector gesture={pan}>
          <View style={styles.grabZone} accessibilityElementsHidden importantForAccessibility="no">
            <View style={styles.grabber} />
          </View>
        </GestureDetector>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 50, justifyContent: 'flex-end' },
  scrim: { backgroundColor: colors.scrim },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingHorizontal: spacing.xl,
  },
  grabZone: { height: 32, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
});
