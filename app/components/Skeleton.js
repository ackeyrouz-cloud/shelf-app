import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { DURATION } from '../theme/motion';

// A placeholder block shaped like the content that's about to arrive —
// used in place of a spinner for anything that loads quickly (a Supabase
// read), so the screen reads as "here's roughly what's coming" rather
// than a blank wait. Reserved for quick loads; the one genuinely slow
// operation in the app (recipe generation, which can run past a minute)
// keeps its own progressive status text instead — a skeleton sitting
// still for 60+ seconds reads as broken, not "almost there."
/** @param {{ width?: number | string, height?: number, radius?: number, style?: any }} props */
export function Skeleton({ width = '100%', height = 14, radius = 7, style }) {
  const { colors } = useTheme();
  const pulse = useSharedValue(0.5);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: DURATION.pulse, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.5, { duration: DURATION.pulse, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, []);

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
