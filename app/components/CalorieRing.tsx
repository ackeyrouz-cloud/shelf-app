import React, { Component, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { HARVEST_GRADIENT } from '../theme/gradients';
import { SPACE, TYPE } from '../theme/layout';
import { SkiaCalorieRing, type CalorieRingProps } from './SkiaCalorieRing';

const STROKE = 16;
const TRACK_STROKE = 6;
const INSET = 12;

// Plain SVG version of the ring: same layout and numbers, no halo or burst.
// Shown only if the Skia ring throws.
export function FallbackCalorieRing({ value, target, size = 256 }: CalorieRingProps) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const radius = size / 2 - INSET;
  const circumference = 2 * Math.PI * radius;
  const fraction = target > 0 ? Math.max(0, Math.min(1, value / target)) : 0;
  const eaten = Math.round(value);
  const goal = Math.round(target);
  const difference = goal - eaten;
  const remaining =
    difference >= 0 ? `${difference.toLocaleString()} left` : `${Math.abs(difference).toLocaleString()} over`;

  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${eaten} of ${goal} calories`}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="harvest" x1="0" y1="0" x2="1" y2="1">
            {HARVEST_GRADIENT.map((color, i) => (
              <Stop key={color} offset={i / (HARVEST_GRADIENT.length - 1)} stopColor={color} />
            ))}
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={colors.track} strokeWidth={TRACK_STROKE} />
        {fraction > 0 && (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="url(#harvest)"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${circumference * fraction} ${circumference}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      <Text style={styles.value} maxFontSizeMultiplier={1.2}>
        {eaten.toLocaleString()}
      </Text>
      <Text style={styles.label} maxFontSizeMultiplier={1.2}>
        of {goal.toLocaleString()} kcal · {remaining}
      </Text>
    </View>
  );
}

class RingBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (__DEV__) console.error('[CalorieRing] Skia ring failed, showing fallback', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// The calorie ring Profile uses: the Skia hero ring, with a plain SVG ring
// standing in if Skia ever fails, so the screen never goes down with it.
export function CalorieRing(props: CalorieRingProps) {
  return (
    <RingBoundary fallback={<FallbackCalorieRing {...props} />}>
      <SkiaCalorieRing {...props} />
    </RingBoundary>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    value: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.hero, letterSpacing: -2, color: colors.ink },
    label: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted, marginTop: SPACE.s },
  });
}
