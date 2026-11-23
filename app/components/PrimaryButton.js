import React from 'react';
import { Text } from 'react-native';
import { useCommonStyles } from '../context/ThemeContext';
import { GradientPressable } from './GradientPressable';

// The primary pill CTA used across nearly every screen (onboarding Continue/
// Save, Auth sign in, Find Recipes, ...). One signature harvest gradient,
// a 0.96 press-spring with its glow brightening, and a light haptic — all
// handled by GradientPressable so every PrimaryButton in the app feels
// identical.
export function PrimaryButton({ label, onPress, disabled = false, style }) {
  const common = useCommonStyles();
  return (
    <GradientPressable onPress={onPress} disabled={disabled} style={[common.cta, style]} accessibilityLabel={label}>
      <Text style={common.ctaText}>{label}</Text>
    </GradientPressable>
  );
}
