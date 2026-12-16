import { useEffect, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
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
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (visible) {
      drag.set(0);
      progress.set(reducedMotion ? 1 : withTiming(1, { duration: motion.slow, easing: motion.easeOut }));
      return;
    }
    progress.set(reducedMotion ? 0 : withTiming(0, { duration: motion.base, easing: motion.easeInOut }));
  }, [visible, progress, drag, reducedMotion]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      drag.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        scheduleOnRN(onClose);
      } else {
        drag.set(reducedMotion ? 0 : withTiming(0, { duration: motion.base, easing: motion.easeOut }));
      }
    });

  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.get()) * sheetHeight.get() + drag.get() }],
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
          sheetHeight.set(e.nativeEvent.layout.height);
        }}
        style={[
          styles.sheet,
          shadows.sheet,
          { maxHeight: Math.max(0, windowHeight - insets.top), paddingBottom: insets.bottom + spacing.lg },
          sheetStyle,
        ]}
      >
        <GestureDetector gesture={pan}>
          <View style={styles.grabZone} accessibilityElementsHidden importantForAccessibility="no">
            <View style={styles.grabber} />
          </View>
        </GestureDetector>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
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
    flexShrink: 1,
  },
  grabZone: { height: 32, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
  scroll: { flexShrink: 1 },
  content: { flexGrow: 1 },
});
