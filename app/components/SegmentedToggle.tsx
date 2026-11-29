import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../theme/layout';
import { SPRING } from '../theme/motion';
import { SpringPressable } from './SpringPressable';

interface Option<T extends string> {
  value: T;
  label: string;
  /** Spoken label, if the visible one is an abbreviation ("kg" → "kilograms"). */
  a11yLabel?: string;
}

interface Props<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}

// Segments as wide as their labels, with an ink pill that measures the
// chosen one and springs to its x and width. No spring on the first layout,
// and none under Reduce Motion.
export function SegmentedToggle<T extends string>({ options, value, onChange, accessibilityLabel }: Props<T>) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reducedMotion = useReducedMotion();
  const [frames, setFrames] = useState<{ x: number; width: number }[]>([]);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const frame = frames[index];
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const placed = useSharedValue(false);

  useEffect(() => {
    if (!frame) return;
    if (reducedMotion || !placed.value) {
      x.value = frame.x;
      w.value = frame.width;
      placed.value = true;
      return;
    }
    x.value = withSpring(frame.x, SPRING.snap);
    w.value = withSpring(frame.width, SPRING.snap);
  }, [frame, reducedMotion, x, w, placed]);

  const pillStyle = useAnimatedStyle(() => ({ width: w.value, transform: [{ translateX: x.value }] }));

  const measure = (i: number) => (e: LayoutChangeEvent) => {
    const { x: fx, width } = e.nativeEvent.layout;
    setFrames((prev) => {
      if (prev[i]?.x === fx && prev[i]?.width === width) return prev;
      const next = [...prev];
      next[i] = { x: fx, width };
      return next;
    });
  };

  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {!!frame && <Animated.View style={[styles.pill, pillStyle]} />}
      {options.map((o, i) => {
        const selected = o.value === value;
        const pick = () => {
          if (selected) return;
          Haptics.selectionAsync();
          onChange(o.value);
        };
        return (
          <View key={o.value} onLayout={measure(i)}>
            <SpringPressable
              onPress={pick}
              haptic={null}
              style={styles.segment}
              accessible
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={o.a11yLabel ?? o.label}
              onAccessibilityTap={pick}
            >
              <Text style={[styles.label, selected && styles.labelSelected]} maxFontSizeMultiplier={1.4}>
                {o.label}
              </Text>
            </SpringPressable>
          </View>
        );
      })}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    track: {
      flexDirection: 'row',
      alignSelf: 'center',
      padding: SPACE.xs,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.chip,
    },
    // Positioned from the padding box, so offset by the track's padding.
    pill: {
      position: 'absolute',
      top: SPACE.xs,
      bottom: SPACE.xs,
      left: 0,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.solid,
    },
    segment: {
      minHeight: HIT,
      minWidth: 88,
      paddingHorizontal: SPACE.m,
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink },
    labelSelected: { color: colors.onSolid },
  });
}
