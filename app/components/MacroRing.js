import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HARVEST_GRADIENT } from '../theme/gradients';
import { useCountUp } from '../hooks/useCountUp';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Decorative framing arc used when there's no target to compare against
// (setting a target, or a recipe's flat per-serving calorie count) — not a
// data-encoded progress value in that case.
const DECORATIVE_ARC_FRACTION = 0.82;

// `target` is optional. Provide it (daily consumed vs. daily target) and the
// ring becomes a real progress arc with a "consumed / target" center label,
// matching the bar components below it. Omit it and the ring falls back to
// the original flat display: a single number + unit label, decorative arc.
// The stroke is always the one signature harvest gradient — every
// top-level progress signal in the app reuses it.
//
// `onHero` renders white text instead of ink, for the one context this
// sits on a dark hero card rather than a plain light/dark-themed surface.
// `pulseKey`, bumped by the caller whenever the ring's target is newly
// hit, fires a one-shot warm glow pulse around the ring (no confetti).
export function MacroRing({
  value,
  target,
  size = 148,
  unit = 'KCAL',
  label = 'KCAL / DAY',
  onHero = false,
  pulseKey = 0,
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors, onHero), [colors, onHero]);
  const stroke = Math.max(6, Math.round(size * 0.08));
  // The empty track reads as a thin, faint guide — the gradient progress
  // arc is the only thing meant to look substantial. Same radius as the
  // progress stroke (so they sit concentric, not nested circles of
  // different sizes) just a thinner, lower-opacity line.
  const trackStroke = Math.max(2, Math.round(stroke * 0.35));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const fraction = target > 0 ? Math.max(0, Math.min(1, value / target)) : DECORATIVE_ARC_FRACTION;
  const valueFontSize = Math.round(size * (target > 0 ? 0.18 : 0.2));
  const labelFontSize = Math.max(8, Math.round(size * 0.068));
  const gradientId = useMemo(() => `ringGrad${Math.round(Math.random() * 1e6)}`, []);

  const animatedFraction = useSharedValue(0);
  useEffect(() => {
    animatedFraction.value = withTiming(fraction, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [fraction]);
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedFraction.value),
  }));
  const displayValue = useCountUp(value);
  const displayTarget = useCountUp(target > 0 ? target : 0);

  const glow = useSharedValue(0);
  useEffect(() => {
    if (pulseKey > 0) {
      glow.value = withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 650 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulseKey]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Animated.View
        style={[styles.glow, glowStyle, { width: size * 1.3, height: size * 1.3, borderRadius: size * 0.65 }]}
        pointerEvents="none"
      />
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            {HARVEST_GRADIENT.map((c, i) => (
              <Stop key={c} offset={`${(i / (HARVEST_GRADIENT.length - 1)) * 100}%`} stopColor={c} />
            ))}
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.hairline}
          strokeWidth={trackStroke}
          strokeOpacity={0.6}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          rotation="-90"
          originX={size / 2}
          originY={size / 2}
        />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.value, { fontSize: valueFontSize }]}>{displayValue}</Text>
        {target > 0 ? (
          <Text style={[styles.label, { fontSize: labelFontSize }]}>
            / {displayTarget} {unit}
          </Text>
        ) : (
          <Text style={[styles.label, { fontSize: labelFontSize }]}>{label}</Text>
        )}
      </View>
    </View>
  );
}

function makeStyles(colors, onHero) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', justifyContent: 'center' },
    center: { position: 'absolute', alignItems: 'center' },
    glow: {
      position: 'absolute',
      backgroundColor: 'transparent',
      shadowColor: HARVEST_GRADIENT[1],
      shadowOffset: { width: 0, height: 0 },
      shadowRadius: 30,
      shadowOpacity: 1,
      elevation: 12,
    },
    value: { fontFamily: FONTS.displayExtraBold, color: onHero ? colors.onHero : colors.ink, letterSpacing: -0.5 },
    label: {
      fontFamily: FONTS.bodyBold,
      letterSpacing: 1.2,
      color: onHero ? colors.onHeroMuted : colors.inkMuted,
      marginTop: 2,
    },
  });
}
