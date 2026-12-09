import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { DURATION } from '../theme/motion';

// A placeholder block shaped like the content that's about to arrive —
// used in place of a spinner for anything that loads quickly (a Supabase
// read), so the screen reads as "here's roughly what's coming" rather
// than a blank wait. The one genuinely slow operation (recipe generation,
// which can run past a minute) pairs its skeleton cards with progressive
// status text: a skeleton alone for 60+ seconds reads as broken.
/** @param {{ width?: number | string, height?: number, radius?: number, style?: any }} props */
export function Skeleton({ width = '100%', height = 14, radius = 7, style }) {
  const { colors } = useTheme();
  const pulse = useSharedValue(0.5);
  // Reduce Motion: a still placeholder, no endless pulse.
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) {
      pulse.value = 0.75;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: DURATION.pulse, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.5, { duration: DURATION.pulse, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [reducedMotion, pulse]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.track }, animatedStyle, style]}
    />
  );
}

export const skeletonRowStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
