import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import { DURATION } from '../theme/motion';

const PARTICLES = 8;
const REACH = 24;
const DOT = 4;

// The small sibling of the calorie ring's celebration: same timing and
// easing, one expanding ring and a few dots around a small icon. Plays only
// when `pulseKey` changes while mounted, never just because it remounted.
// For a bigger subject (the jar), pass `size` (the ring's starting diameter,
// dots start on it), `reach` (how far the dots travel), `grow` (how much the
// ring scales up) and `offsetY` (moves the centre down from the middle).
export function CelebrationBurst({
  pulseKey,
  color,
  children,
  size = 24,
  reach = REACH,
  grow = 1,
  offsetY = 0,
  dotsFromRing = false,
}) {
  const reducedMotion = useReducedMotion();
  const burst = useSharedValue(0);
  const seenPulseRef = useRef(pulseKey);

  useEffect(() => {
    if (pulseKey === seenPulseRef.current) return;
    seenPulseRef.current = pulseKey;
    if (reducedMotion) return;
    burst.value = 0;
    burst.value = withSequence(
      withTiming(1, { duration: DURATION.burst, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 1, easing: Easing.linear }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulseKey]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: burst.value > 0 ? 1 - burst.value : 0,
    transform: [{ scale: 1 + grow * burst.value }],
  }));
  const start = dotsFromRing ? size / 2 : 0;

  return (
    <View style={styles.wrap}>
      <View style={[styles.layer, { transform: [{ translateY: offsetY }] }]} pointerEvents="none">
        <Animated.View
          style={[styles.ring, { borderColor: color, width: size, height: size, borderRadius: size / 2 }, ringStyle]}
        />
        {Array.from({ length: PARTICLES }, (_, i) => (
          <Particle
            key={i}
            angle={(i / PARTICLES) * Math.PI * 2}
            color={color}
            burst={burst}
            start={start}
            reach={reach}
          />
        ))}
      </View>
      {children}
    </View>
  );
}

function Particle({ angle, color, burst, start, reach }) {
  const style = useAnimatedStyle(() => {
    const r = start + reach * burst.value;
    return {
      opacity: burst.value > 0 ? 1 - burst.value : 0,
      transform: [{ translateX: Math.cos(angle) * r }, { translateY: Math.sin(angle) * r }],
    };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  layer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 2 },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2 },
});
