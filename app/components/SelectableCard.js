import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  interpolateColor,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Feather from '@expo/vector-icons/Feather';
import { Icon } from './Icon';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';

const PRESS_SPRING = { damping: 14, stiffness: 300, mass: 0.5 };

// Large tappable option card — used where a plain chip reads as too small/
// low-stakes (sex, activity level): icon + label + optional description.
// Selected state is a soft tint of the card's own accent color (never a
// solid saturated fill behind text) — several of the accent colors this
// takes (fat, destructive) fail WCAG AA as either white-on-fill or
// ink-on-fill, so the tint keeps the card legible no matter which accent a
// screen passes, while staying unmistakably "selected" via its border,
// icon color, and checkmark badge. Label/description text is always ink,
// never dependent on which accent is active.
export function SelectableCard({ icon, label, description, selected, onPress, accentColor }) {
  const { colors } = useTheme();
  const resolvedAccentColor = accentColor || colors.primary;
  const tintColor = `${resolvedAccentColor}28`;
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const IconComponent = Icon;
  const pressed = useSharedValue(0);
  const selectedProgress = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    selectedProgress.value = withTiming(selected ? 1 : 0, { duration: 200 });
  }, [selected]);

  const tap = useTapGesture({
    onBegin: () => {
      'worklet';
      pressed.set(withSpring(1, PRESS_SPRING));
    },
    onFinalize: () => {
      'worklet';
      pressed.set(withSpring(0, PRESS_SPRING));
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(Haptics.selectionAsync);
      scheduleOnRN(onPress);
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.get() * 0.04 }],
    backgroundColor: interpolateColor(selectedProgress.value, [0, 1], [colors.surfaceSoft, tintColor]),
    borderColor: interpolateColor(selectedProgress.value, [0, 1], [colors.hairline, resolvedAccentColor]),
  }));

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        style={[styles.card, cardStyle]}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={description ? `${label}. ${description}` : label}
      >
        <View style={[styles.iconBadge, { backgroundColor: selected ? colors.bg : colors.surfaceAlt }]}>
          <IconComponent name={icon} size={24} color={resolvedAccentColor} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
          {!!description && <Text style={[styles.description, { color: colors.inkMuted }]}>{description}</Text>}
        </View>
        {selected && (
          <View style={[styles.checkBadge, { backgroundColor: colors.bg }]}>
            <Feather name="check" size={14} color={resolvedAccentColor} />
          </View>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      minHeight: 72,
      borderRadius: 18,
      borderCurve: 'continuous',
      borderWidth: 2,
      padding: 14,
    },
    iconBadge: {
      width: 44,
      height: 44,
      borderRadius: 14,
      borderCurve: 'continuous',
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: { fontFamily: FONTS.displaySemiBold, fontSize: 16 },
    description: { fontFamily: FONTS.bodyRegular, fontSize: 12.5, marginTop: 3, lineHeight: 17 },
    checkBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
