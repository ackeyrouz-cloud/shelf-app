import React, { useEffect } from 'react';
import { Text, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withDelay, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';

// A small floating stat pill around the hero calorie ring — emoji only
// (no colored dot, the emoji already carries its own color/identity),
// gently bobbing ±4px on a ~3s loop, staggered per chip via `delay`.
// Positioning is always a POSITIVE inset from its wrapping hero card's own
// edges (never a negative left/right offset) so it can float above or
// beside the ring without ever being able to extend past the screen edge,
// regardless of device width.
export function FloatingChip({ emoji, label, style, delay = 0 }) {
  const { colors, isDark } = useTheme();
  const bob = useSharedValue(0);

  useEffect(() => {
    bob.value = withDelay(delay, withRepeat(withSequence(
      withTiming(-4, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
    ), -1, false));
  }, []);

  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));

  return (
    <Animated.View
      style={[
        styles.chip,
        { backgroundColor: isDark ? colors.surfaceAlt : '#FFFFFF', borderColor: isDark ? colors.hairline : 'transparent', borderWidth: isDark ? 1 : 0 },
        bobStyle,
        style,
      ]}
    >
      <Text style={[styles.text, { color: isDark ? colors.ink : '#0E2A22' }]}>{emoji} {label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: {
    position: 'absolute',
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 999, paddingVertical: 6, paddingHorizontal: 11,
    boxShadow: '0 8px 18px -4px rgba(255,138,76,0.45)',
  },
  text: { fontFamily: FONTS.bodyBold, fontSize: 11 },
});
