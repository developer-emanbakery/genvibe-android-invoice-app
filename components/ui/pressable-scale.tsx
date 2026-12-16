import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { motion } from '@/constants/theme';
import { tapLight } from '@/lib/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed. Kept subtle — no bounce. */
  scaleTo?: number;
  haptic?: boolean;
};

export function PressableScale({ style, scaleTo = 0.97, haptic = false, onPressIn, onPressOut, onPress, disabled, ...rest }: Props) {
  const scale = useSharedValue(1);
  const reducedMotion = useReducedMotion();
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      style={[style, animated, disabled ? { opacity: 0.4 } : null]}
      onPressIn={(e: GestureResponderEvent) => {
        if (!reducedMotion) scale.set(withTiming(scaleTo, { duration: motion.fast, easing: motion.easeOut }));
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        if (!reducedMotion) scale.set(withTiming(1, { duration: motion.fast, easing: motion.easeOut }));
        onPressOut?.(e);
      }}
      onPress={(e: GestureResponderEvent) => {
        if (haptic) tapLight();
        onPress?.(e);
      }}
    />
  );
}
