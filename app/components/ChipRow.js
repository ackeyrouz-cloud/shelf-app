import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSequence, withSpring } from 'react-native-reanimated';
import { useCommonStyles, useTheme } from '../context/ThemeContext';
import { GradientPressable } from './GradientPressable';
import { SpringPressable } from './SpringPressable';

// A selected chip gets a quick outward bounce the moment it becomes
// active (not on every re-render while already active) — a small bit of
// the "constant gentle life" the redesign asks for, layered on top of
// (not replacing) GradientPressable's own press-spring.
function Chip({ label, active, onPress }) {
  const common = useCommonStyles();
  const { colors } = useTheme();
  const bounce = useSharedValue(1);

  useEffect(() => {
    if (active)
      bounce.value = withSequence(
        withSpring(1.08, { damping: 9, stiffness: 400 }),
        withSpring(1, { damping: 10, stiffness: 300 }),
      );
  }, [active]);

  const bounceStyle = useAnimatedStyle(() => ({ transform: [{ scale: bounce.value }] }));

  if (active) {
    return (
      <Animated.View style={bounceStyle}>
        <GradientPressable
          onPress={onPress}
          style={common.chip}
          accessibilityState={{ selected: true }}
          accessibilityLabel={label}
        >
          <Text style={[common.chipText, { color: colors.onGradient }]}>{label}</Text>
        </GradientPressable>
      </Animated.View>
    );
  }

  return (
    <SpringPressable
      onPress={onPress}
      style={[common.chip, { backgroundColor: colors.bg, borderWidth: 1.5, borderColor: colors.hairline }]}
      accessibilityRole="button"
      accessibilityState={{ selected: false }}
      accessibilityLabel={label}
    >
      <Text style={[common.chipText, { color: colors.inkSecondary }]}>{label}</Text>
    </SpringPressable>
  );
}

export function ChipRow({ options, value, onChange }) {
  const common = useCommonStyles();
  return (
    <View style={common.chipRow}>
      {options.map((opt) => (
        <Chip key={opt.v} label={opt.label} active={value === opt.v} onPress={() => onChange(opt.v)} />
      ))}
    </View>
  );
}

export function MultiChipRow({ options, values, onToggle }) {
  const common = useCommonStyles();
  return (
    <View style={common.chipRow}>
      {options.map((opt) => (
        <Chip key={opt.v} label={opt.label} active={values.includes(opt.v)} onPress={() => onToggle(opt.v)} />
      ))}
    </View>
  );
}
