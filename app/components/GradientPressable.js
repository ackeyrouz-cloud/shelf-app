import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { HARVEST_GRADIENT, HARVEST_GRADIENT_START, HARVEST_GRADIENT_END } from '../theme/gradients';
import { GLOW } from '../theme/layout';

const PRESS_SPRING = { damping: 14, stiffness: 300, mass: 0.5 };

// The one shared "this is a primary action" surface — every CTA pill
// (Find Recipes, Log this meal, Add, Save, Assign to plan, ...) renders
// through this so the gradient fill, the 0.96 press-spring, the haptic,
// and the "brightens its glow while pressed" behavior stay identical
// everywhere instead of each screen re-implementing its own button.
// `style` supplies the shape (minHeight, paddingVertical/Horizontal,
// flexDirection, justifyContent, width, ...) — never backgroundColor,
// the gradient owns that.
/**
 * Typed so .tsx callers can leave the optional props out.
 *
 * @param {{
 *   onPress?: () => void,
 *   disabled?: boolean,
 *   style?: any,
 *   children?: import('react').ReactNode | ((state: { pressed: boolean }) => import('react').ReactNode),
 *   borderRadius?: number,
 *   haptic?: Haptics.ImpactFeedbackStyle | null,
 *   scaleTo?: number,
 *   hitSlop?: number,
 *   accessibilityRole?: import('react-native').AccessibilityRole,
 *   accessibilityLabel?: string,
 *   accessibilityState?: import('react-native').AccessibilityState,
 * }} props
 */
export function GradientPressable({
  onPress,
  disabled = false,
  style,
  children,
  borderRadius = 999,
  haptic = Haptics.ImpactFeedbackStyle.Light,
  scaleTo = 0.96,
  hitSlop,
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
}) {
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const glow = useSharedValue(GLOW.opacity);

  const tap = useTapGesture({
    enabled: !disabled,
    onBegin: () => {
      'worklet';
      scale.set(withSpring(scaleTo, PRESS_SPRING));
      glow.set(withSpring(GLOW.pressedOpacity, PRESS_SPRING));
      scheduleOnRN(setPressed, true);
    },
    onFinalize: () => {
      'worklet';
      scale.set(withSpring(1, PRESS_SPRING));
      glow.set(withSpring(GLOW.opacity, PRESS_SPRING));
      scheduleOnRN(setPressed, false);
    },
    onDeactivate: () => {
      'worklet';
      if (haptic) scheduleOnRN(Haptics.impactAsync, haptic);
      if (onPress) scheduleOnRN(onPress);
    },
  });

  const outerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
    shadowOpacity: disabled ? 0 : glow.get(),
  }));

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        style={[styles.shadowWrap, outerStyle, disabled && { opacity: 0.5 }]}
        hitSlop={hitSlop}
        accessibilityRole={accessibilityRole || 'button'}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ ...accessibilityState, disabled }}
      >
        {/* backgroundColor here is the fallback — matches HARVEST_GRADIENT's
            first stop, so if the gradient layer below ever fails to paint,
            the pill still has a fill instead of going invisible/transparent. */}
        <View style={[style, { borderRadius, overflow: 'hidden', backgroundColor: HARVEST_GRADIENT[0] }]}>
          <LinearGradient
            colors={HARVEST_GRADIENT}
            start={HARVEST_GRADIENT_START}
            end={HARVEST_GRADIENT_END}
            style={StyleSheet.absoluteFill}
          />
          {typeof children === 'function' ? children({ pressed }) : children}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  shadowWrap: {
    shadowColor: HARVEST_GRADIENT[1],
    shadowOffset: { width: 0, height: GLOW.depth },
    shadowRadius: GLOW.spread,
    shadowOpacity: GLOW.opacity,
    elevation: 6,
  },
});
