import React, { useEffect, useRef } from 'react';
import { Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import { FONTS } from '../theme/fonts';

// A one-shot callout that pops up next to whatever just changed (e.g.
// "+48g carbs" after switching training type) and fades itself out after
// ~2s — not a persistent label, just a momentary confirmation that
// something responded. Re-fires on every change to `text` (including
// the first one after mount, if `text` starts non-empty), not just once.
export function DiffChip({ text, style }) {
  const { colors } = useTheme();
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(6);
  const lastTextRef = useRef(null);

  useEffect(() => {
    if (!text || text === lastTextRef.current) return;
    lastTextRef.current = text;
    opacity.value = withSequence(
      withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
      withDelay(2000, withTiming(0, { duration: 260 })),
    );
    translateY.value = withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) });
  }, [text]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!text) return null;

  return (
    <Animated.View
      style={[styles.chip, { backgroundColor: colors.bg, borderColor: colors.hairline }, animatedStyle, style]}
      pointerEvents="none"
    >
      <Text style={[styles.text, { color: colors.ink }]}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  chip: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 5,
    paddingHorizontal: 11,
    boxShadow: '0 6px 14px -2px rgba(255,138,76,0.35)',
  },
  text: { fontFamily: FONTS.bodyBold, fontSize: 11 },
});
