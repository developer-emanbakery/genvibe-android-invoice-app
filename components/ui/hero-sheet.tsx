import { useCallback, useRef, type ReactNode } from 'react';
import { ImageBackground, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { HIT, colors, fonts, motion, radii, shadows, spacing, type } from '@/constants/theme';
import { useInvoicing } from '@/features/invoicing/store';
import { initials } from '@/lib/format';
import { PressableScale } from './pressable-scale';

interface Props {
  image: string;
  /** Visible hero height below the status bar. */
  heroHeight?: number;
  eyebrow?: string;
  title: string;
  titleLight?: string;
  size?: 'lg' | 'md';
  onBack?: () => void;
  heroFooter?: ReactNode;
  children: ReactNode;
  /** Rendered above everything (e.g. a bottom sheet), outside the scroll area. */
  overlay?: ReactNode;
  /** Leaves room for the floating tab bar. */
  withTabBar?: boolean;
  /** Extra bottom room (e.g. for a sticky footer bar) when there is no tab bar. */
  extraBottom?: number;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Hides the account avatar (sign-in screen). */
  hideProfile?: boolean;
}

export function HeroSheet({
  image,
  heroHeight = 400,
  eyebrow,
  title,
  titleLight,
  size = 'lg',
  onBack,
  heroFooter,
  children,
  overlay,
  withTabBar = true,
  extraBottom,
  refreshing = false,
  onRefresh,
  hideProfile = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { state } = useInvoicing();
  const scrollRef = useRef<ScrollView>(null);
  const totalHero = heroHeight + insets.top;
  const titleStyle = size === 'lg' ? type.display : type.displayMd;
  const lightStyle = size === 'lg' ? type.displayLight : type.displayMdLight;

  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.grow}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bounces={onRefresh !== undefined}
        overScrollMode={onRefresh ? 'always' : 'never'}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.ink}
              colors={[colors.ink]}
            />
          ) : undefined
        }
      >
        <ImageBackground
          source={{ uri: image }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          style={[styles.hero, { height: totalHero, paddingTop: insets.top + spacing.md }]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0.60)', 'rgba(0,0,0,0.18)', 'rgba(0,0,0,0.82)']}
            locations={[0, 0.42, 1]}
            style={StyleSheet.absoluteFill}
          />

          <View style={styles.topBar}>
            {onBack ? (
              <PressableScale
                onPress={onBack}
                haptic
                accessibilityRole="button"
                accessibilityLabel="Back"
                style={styles.roundButton}
              >
                <ChevronLeft size={24} color={colors.onImage} strokeWidth={1.5} />
              </PressableScale>
            ) : (
              <Text style={styles.brand} accessibilityRole="header">
                eman
              </Text>
            )}
            <View style={styles.topRight}>
              {hideProfile || !state.name && !state.username ? null : (
                <View style={styles.avatar} accessible accessibilityLabel={`Signed in as ${state.name ?? state.username}`}>
                  <Text style={styles.avatarText}>{initials(state.name ?? state.username ?? '')}</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.flex} />

          <Animated.View
            entering={FadeInDown.duration(motion.slow + 120).easing(motion.easeOut).reduceMotion(ReduceMotion.System)}
          >
            {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
            <Text style={[titleStyle, styles.titleText]}>{title}</Text>
            {titleLight ? <Text style={[lightStyle, styles.titleText]}>{titleLight}</Text> : null}
          </Animated.View>

          {heroFooter ? <View style={styles.footer}>{heroFooter}</View> : null}
        </ImageBackground>

        <View
          style={[
            styles.sheet,
            shadows.sheet,
            {
              minHeight: Math.max(windowHeight - totalHero + radii.sheet, 320),
              paddingBottom: (withTabBar ? 120 : (extraBottom ?? spacing.xxxl)) + insets.bottom,
            },
          ]}
        >
          {children}
        </View>
      </ScrollView>
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  hero: {
    paddingHorizontal: spacing.xl,
    backgroundColor: colors.black,
    paddingBottom: spacing.xxxl + radii.sheet,
  },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: HIT },
  brand: {
    fontFamily: fonts.semibold,
    fontSize: 24,
    letterSpacing: -0.6,
    color: colors.onImage,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: {
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.onImageFaint,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
  },
  avatarText: { fontFamily: fonts.medium, fontSize: 14, color: colors.onImage },
  roundButton: {
    width: HIT,
    height: HIT,
    borderRadius: HIT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.onImageFaint,
  },
  eyebrow: { ...type.eyebrow, color: colors.onImageMuted, marginBottom: spacing.sm },
  titleText: { color: colors.onImage },
  footer: {
    marginTop: spacing.xxl,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.28)',
  },
  sheet: {
    flexGrow: 1,
    marginTop: -radii.sheet,
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
});
