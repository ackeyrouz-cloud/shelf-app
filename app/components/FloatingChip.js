import React, { useEffect } from 'react';
import { Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { SpringPressable } from './SpringPressable';

// A small floating stat pill around the hero calorie ring — emoji only
// (no colored dot, the emoji already carries its own color/identity),
// gently bobbing ±4px on a ~3s loop, staggered per chip via `delay`.
// Positioning is always a POSITIVE inset from its wrapping hero card's own
// edges (never a negative left/right offset) so it can float above or
// beside the ring without ever being able to extend past the screen edge,
// regardless of device width. A chip showing a real 0 value reads as
// broken, not informative — callers either hide it entirely at 0 or (see
// Profile's water chip) pass `onPress` and swap the label for an action,
// which is what makes this pressable at all; without it, it's purely
// decorative.
export function FloatingChip({ emoji, label, style, delay = 0, onPress }) {
  const { colors, isDark } = useTheme();
  const bob = useSharedValue(0);

  useEffect(() => {
    bob.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-4, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
  }, []);

  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));

  const chipStyle = [
    styles.chip,
    {
      backgroundColor: isDark ? colors.surfaceAlt : colors.bg,
      borderColor: isDark ? colors.hairline : 'transparent',
      borderWidth: isDark ? 1 : 0,
    },
  ];
  const text = (
    <Text style={[styles.text, { color: colors.ink }]}>
      {emoji} {label}
    </Text>
  );

  return (
    <Animated.View style={[bobStyle, style]}>
      {onPress ? (
        <SpringPressable onPress={onPress} haptic={null} style={chipStyle}>
          {text}
        </SpringPressable>
      ) : (
        <Animated.View style={chipStyle}>{text}</Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 11,
    boxShadow: '0 8px 18px -4px rgba(255,138,76,0.45)',
  },
  text: { fontFamily: FONTS.bodyBold, fontSize: 11 },
});
