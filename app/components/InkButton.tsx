import React, { useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import type * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE, HIT_LARGE } from '../theme/layout';
import { SpringPressable } from './SpringPressable';

interface Props {
  /** Omit for an icon-only button, and give an accessibilityLabel. */
  label?: string;
  onPress: () => void;
  icon?: keyof typeof Feather.glyphMap;
  /** `solid` is ink on cream (inverted in dark); `soft` a quiet chip; `raised` a card. */
  tone?: 'solid' | 'soft' | 'raised';
  size?: 'regular' | 'large';
  disabled?: boolean;
  accessibilityLabel?: string;
  /** null when the handler fires its own haptic. */
  haptic?: Haptics.ImpactFeedbackStyle | null;
}

// The action button for everything that isn't a screen's one gradient element.
export function InkButton({
  label,
  onPress,
  icon,
  tone = 'solid',
  size = 'regular',
  disabled = false,
  accessibilityLabel,
  haptic,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const foreground = tone === 'solid' ? colors.onSolid : colors.ink;

  return (
    <SpringPressable
      onPress={onPress}
      disabled={disabled}
      haptic={haptic}
      style={[styles.button, styles[tone], size === 'large' && styles.large, disabled && styles.disabled]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onAccessibilityTap={disabled ? undefined : onPress}
    >
      {icon && <Feather name={icon} size={TYPE.body} color={foreground} />}
      {!!label && (
        <Text style={[styles.label, size === 'large' && styles.labelLarge, { color: foreground }]}>{label}</Text>
      )}
    </SpringPressable>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACE.s,
      minHeight: HIT,
      minWidth: HIT,
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.pill,
      borderCurve: 'continuous',
    },
    solid: { backgroundColor: colors.solid },
    soft: { backgroundColor: colors.chip },
    raised: { backgroundColor: colors.card, boxShadow: colors.shadow },
    large: { minHeight: HIT_LARGE },
    disabled: { opacity: 0.4 },
    label: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.small },
    labelLarge: { fontSize: TYPE.body },
  });
}
