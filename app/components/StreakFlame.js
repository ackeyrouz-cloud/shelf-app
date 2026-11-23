import React, { useEffect } from 'react';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// A gentle, continuous flicker on the streak flame — small scale + rotate
// wobble, never fully still, so a real streak reads as something alive
// rather than a static icon. Loops indefinitely; Reanimated's own
// ReduceMotion.System default means this simply holds still when the OS
// reduce-motion setting is on, with no extra handling needed here.
export function StreakFlame({ size = 14, color }) {
  const wobble = useSharedValue(0);

  useEffect(() => {
    wobble.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 650, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 650, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [
      { scale: 1 + wobble.value * 0.12 },
      { rotate: `${(wobble.value - 0.5) * 6}deg` },
    ],
  }));

  return (
    <Animated.View style={style}>
      <MaterialCommunityIcons name="fire" size={size} color={color} />
    </Animated.View>
  );
}
