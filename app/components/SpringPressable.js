import React, { useState } from 'react';
import {
  GestureDetector,
  useCompetingGestures,
  useLongPressGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { SCALE, SPRING } from '../theme/motion';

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
// Competing gestures so a quick tap and a hold never both fire for the same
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
  scaleTo = SCALE.press,
  ...rest
}) {
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);

  const tap = useTapGesture({
    enabled: !disabled,
    onBegin: () => {
      'worklet';
      scale.set(withSpring(scaleTo, SPRING.press));
      scheduleOnRN(setPressed, true);
    },
    onFinalize: () => {
      'worklet';
      scale.set(withSpring(1, SPRING.press));
      scheduleOnRN(setPressed, false);
    },
    onDeactivate: () => {
      'worklet';
      if (haptic) scheduleOnRN(Haptics.impactAsync, haptic);
      if (onPress) scheduleOnRN(onPress);
    },
  });

  const longPress = useLongPressGesture({
    enabled: !disabled && !!onLongPress,
    minDuration: 450,
    onActivate: () => {
      'worklet';
      scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Medium);
      if (onLongPress) scheduleOnRN(onLongPress);
    },
  });

  // Always composed (hooks can't be conditional); without onLongPress the
  // long press is disabled, so the tap behaves exactly as before.
  const gesture = useCompetingGestures(longPress, tap);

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
