import React, { useState } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, runOnJS } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const PRESS_SPRING = { damping: 14, stiffness: 300, mass: 0.5 };

// Drop-in replacement for React Native's Pressable, used everywhere a
// plain (non-gradient) tappable needs the app's one shared feel: a 0.96
// spring scale on press plus a light haptic — the baseline every
// pressable in the kitchen redesign gets. `style` still accepts the usual
// Pressable function-of-{pressed} form for any caller that was using it
// for its own conditional styling (opacity, color swaps, etc.) — that
// styling is layered underneath the scale animation, not replaced by it.
//
// `haptic` defaults to a light impact. Pass `haptic={null}` for a
// pressable whose onPress already fires its own more specific haptic
// (selectionAsync for a toggle, notificationAsync for a
// destructive/success confirmation, ...) so taps don't double-pulse.
//
// `onLongPress`, when given, composes a LongPress gesture via
// Gesture.Race so a quick tap and a hold never both fire for the same
// touch — a hold always wins over the tap once it crosses minDuration,
// with its own (distinctly heavier) haptic.
/**
 * Typed here so .tsx callers can leave the optional props out; any other prop
 * is passed through to the view.
 *
 * @param {{
 *   onPress?: () => void,
 *   onLongPress?: () => void,
 *   disabled?: boolean,
 *   style?: any,
 *   children?: import('react').ReactNode,
 *   hitSlop?: number,
 *   accessibilityRole?: import('react-native').AccessibilityRole,
 *   accessibilityLabel?: string,
 *   accessibilityState?: import('react-native').AccessibilityState,
 *   accessibilityHint?: string,
 *   haptic?: Haptics.ImpactFeedbackStyle | null,
 *   scaleTo?: number,
 *   [prop: string]: any,
 * }} props
 */
export function SpringPressable({
  onPress,
  onLongPress,
  disabled = false,
  style,
  children,
  hitSlop,
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
  accessibilityHint,
  haptic = Haptics.ImpactFeedbackStyle.Light,
  scaleTo = 0.96,
  ...rest
}) {
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);

  const tap = Gesture.Tap()
    .enabled(!disabled)
    .onBegin(() => {
      scale.set(withSpring(scaleTo, PRESS_SPRING));
      runOnJS(setPressed)(true);
    })
    .onFinalize(() => {
      scale.set(withSpring(1, PRESS_SPRING));
      runOnJS(setPressed)(false);
    })
    .onEnd(() => {
      if (haptic) runOnJS(Haptics.impactAsync)(haptic);
      if (onPress) runOnJS(onPress)();
    });

  const longPress = Gesture.LongPress()
    .enabled(!disabled && !!onLongPress)
    .minDuration(450)
    .onStart(() => {
      runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Medium);
      if (onLongPress) runOnJS(onLongPress)();
    });

  const gesture = onLongPress ? Gesture.Race(longPress, tap) : tap;

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const resolvedStyle = typeof style === 'function' ? style({ pressed }) : style;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[resolvedStyle, animatedStyle]}
        hitSlop={hitSlop}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ ...accessibilityState, disabled }}
        accessibilityHint={accessibilityHint}
        {...rest}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
