import React, { Component, useMemo, type ReactNode } from 'react';
import Animated from 'react-native-reanimated';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { HARVEST_GRADIENT } from '../theme/gradients';
import { RING_SIZE, SPACE, TYPE } from '../theme/layout';
import { useTransitionMs } from '../hooks/useTransitionMs';
import { DIM, DURATION } from '../theme/motion';
import {
  RING_GLOW_REACH,
  RING_INSET,
  RING_STROKE,
  RING_TRACK_STROKE,
  SkiaCalorieRing,
  type CalorieRingProps,
} from './SkiaCalorieRing';

// Plain SVG version of the ring: same halo, layout and numbers; no sweep,
// glow or burst.
// Shown only if the Skia ring throws.
export function FallbackCalorieRing({ value, target, size = RING_SIZE, pending = false }: CalorieRingProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const dimMs = useTransitionMs(DURATION.fast);
  const radius = size / 2 - RING_INSET;
  const halo = size + RING_GLOW_REACH * 2;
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
      <Svg
        width={halo}
        height={halo}
        style={{ position: 'absolute', top: -RING_GLOW_REACH, left: -RING_GLOW_REACH }}
        pointerEvents="none"
      >
        <Defs>
          <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
            <Stop offset={0} stopColor={colors.glowInner} />
            <Stop offset={0.55} stopColor={colors.glowMid} />
            <Stop offset={1} stopColor={colors.glowOuter} />
          </RadialGradient>
          <LinearGradient id="harvest" x1="0" y1="0" x2="1" y2="1">
            {HARVEST_GRADIENT.map((color, i) => (
              <Stop key={color} offset={i / (HARVEST_GRADIENT.length - 1)} stopColor={color} />
            ))}
          </LinearGradient>
        </Defs>
        <Circle cx={halo / 2} cy={halo / 2} r={halo / 2} fill="url(#halo)" />
        <Circle
          cx={halo / 2}
          cy={halo / 2}
          r={radius}
          fill="none"
          stroke={colors.track}
          strokeWidth={RING_TRACK_STROKE}
        />
        {fraction > 0 && (
          <Circle
            cx={halo / 2}
            cy={halo / 2}
            r={radius}
            fill="none"
            stroke="url(#harvest)"
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            strokeDasharray={`${circumference * fraction} ${circumference}`}
            transform={`rotate(-90 ${halo / 2} ${halo / 2})`}
          />
        )}
      </Svg>
      <Animated.View
        style={{
          alignItems: 'center',
          opacity: pending ? DIM : 1,
          transitionProperty: 'opacity',
          transitionDuration: dimMs,
        }}
      >
        <Text style={styles.value} maxFontSizeMultiplier={1.2}>
          {eaten.toLocaleString()}
        </Text>
        <Text style={styles.label} maxFontSizeMultiplier={1.2}>
          of {goal.toLocaleString()} kcal · {remaining}
        </Text>
      </Animated.View>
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
