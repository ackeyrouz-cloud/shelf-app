import React, { useEffect, useMemo, useRef } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import type { ThemeColors } from '../theme/colors';
import { View, Text, StyleSheet } from 'react-native';
import {
  Canvas,
  Path,
  Circle,
  Group,
  LinearGradient,
  RadialGradient,
  BlurMask,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import {
  useSharedValue,
  useDerivedValue,
  withTiming,
  withSequence,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HARVEST_GRADIENT } from '../theme/gradients';
import { SPACE, TYPE } from '../theme/layout';
import { DURATION } from '../theme/motion';
import { useCountUp } from '../hooks/useCountUp';

const STROKE = 16;
const TRACK_STROKE = 6;
// Gap between the ring's centre line and the edge of its layout box.
const INSET = 12;
// How far the warm halo reaches past the layout box.
const GLOW_REACH = 64;
const PARTICLE_COUNT = 24; // within the agreed ≤40 budget
// Furthest particle travel, as a multiple of the radius.
const BURST_REACH = 1.4;
const PARTICLE_MAX_R = 3.5;

// The Profile hero ring, drawn in Skia: a warm radial halo, a thin track, the
// harvest-gradient progress arc with a soft glow, and a one-shot glow +
// particle burst when `pulseKey` changes (the parent fires the haptic, so
// this only reacts visually).
//
// Reduce Motion: the sweep and count-up go through withTiming, which follows
// the system setting; the celebration is skipped outright.
export interface CalorieRingProps {
  value: number;
  target: number;
  size?: number;
  pulseKey?: number;
}

export function SkiaCalorieRing({ value, target, size = 256, pulseKey = 0 }: CalorieRingProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reducedMotion = useReducedMotion();

  const radius = size / 2 - INSET;
  const cx = size / 2;
  const cy = size / 2;
  const fraction = target > 0 ? Math.max(0, Math.min(1, value / target)) : 0;

  // Skia 2.x paths are immutable: build shapes with a factory (or
  // Skia.PathBuilder), never by mutating Skia.Path.Make().
  const circlePath = useMemo(() => Skia.Path.Circle(cx, cy, radius), [cx, cy, radius]);
  // The canvas is larger than the ring's layout box by this much on every
  // side, so the halo, burst and glow are never cut off at the ring's edges.
  const bleed = Math.ceil(Math.max(GLOW_REACH, radius * BURST_REACH + PARTICLE_MAX_R - size / 2));
  const canvasSize = size + bleed * 2;

  // Progress sweep — rotated -90° (via the Group below) so it starts at 12
  // o'clock.
  const animatedEnd = useSharedValue(0);
  useEffect(() => {
    animatedEnd.value = withTiming(fraction, { duration: DURATION.hero, easing: Easing.out(Easing.cubic) });
  }, [fraction, animatedEnd]);

  // One-shot particle burst on a target hit — a single shared value drives
  // every particle, so the cost stays flat regardless of count.
  const burst = useSharedValue(0);
  const burstSeeds = useMemo(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, i) => {
        const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        return {
          angle,
          distance: radius * (0.9 + Math.random() * (BURST_REACH - 0.9)),
          r: 1.5 + Math.random() * (PARTICLE_MAX_R - 1.5),
          color: HARVEST_GRADIENT[i % HARVEST_GRADIENT.length],
        };
      }),
    [radius],
  );
  const glow = useSharedValue(0);
  // Only a pulseKey that CHANGES while mounted celebrates. The parent
  // remounts this on every tab focus, so reacting to any non-zero value
  // would replay an old celebration each time.
  const seenPulseRef = useRef(pulseKey);
  useEffect(() => {
    if (pulseKey === seenPulseRef.current) return;
    seenPulseRef.current = pulseKey;
    if (reducedMotion) return;
    glow.value = withSequence(withTiming(1, { duration: 220 }), withTiming(0, { duration: 650 }));
    burst.value = 0;
    burst.value = withSequence(
      withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 1, easing: Easing.linear }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pulseKey]);

  const displayValue = useCountUp(value);
  const displayTarget = useCountUp(target > 0 ? target : 0);
  const difference = displayTarget - displayValue;
  const remaining =
    difference >= 0 ? `${difference.toLocaleString()} left` : `${Math.abs(difference).toLocaleString()} over`;
  const arcStart = vec(cx - radius, cy - radius);
  const arcEnd = vec(cx + radius, cy + radius);

  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${Math.round(value)} of ${Math.round(target)} calories`}
    >
      <View style={{ position: 'absolute', top: -bleed, left: -bleed }} pointerEvents="none">
        <Canvas style={{ width: canvasSize, height: canvasSize }}>
          <Group transform={[{ translateX: bleed }, { translateY: bleed }]}>
            <Circle cx={cx} cy={cy} r={size / 2 + GLOW_REACH}>
              <RadialGradient
                c={vec(cx, cy)}
                r={size / 2 + GLOW_REACH}
                colors={[colors.glowInner, colors.glowMid, colors.glowOuter]}
                positions={[0, 0.55, 1]}
              />
            </Circle>
            {/* Celebration glow — drawn in Skia because an iOS shadow on a
                fully transparent view renders nothing. */}
            <Group opacity={glow}>
              <Circle cx={cx} cy={cy} r={radius} style="stroke" strokeWidth={STROKE * 2} color={HARVEST_GRADIENT[1]}>
                <BlurMask blur={STROKE} style="normal" />
              </Circle>
            </Group>
            <Circle cx={cx} cy={cy} r={radius} style="stroke" strokeWidth={TRACK_STROKE} color={colors.track} />
            <Group origin={vec(cx, cy)} transform={[{ rotate: -Math.PI / 2 }]}>
              {/* Resting glow: a blurred copy BEHIND the crisp stroke. */}
              <Path
                path={circlePath}
                style="stroke"
                strokeWidth={STROKE}
                strokeCap="round"
                start={0}
                end={animatedEnd}
                opacity={0.28}
              >
                <LinearGradient start={arcStart} end={arcEnd} colors={[...HARVEST_GRADIENT]} />
                <BlurMask blur={SPACE.s} style="normal" />
              </Path>
              <Path path={circlePath} style="stroke" strokeWidth={STROKE} strokeCap="round" start={0} end={animatedEnd}>
                <LinearGradient start={arcStart} end={arcEnd} colors={[...HARVEST_GRADIENT]} />
              </Path>
            </Group>
            {burstSeeds.map((seed, i) => (
              <BurstParticle key={i} seed={seed} burst={burst} cx={cx} cy={cy} />
            ))}
          </Group>
        </Canvas>
      </View>
      <View style={styles.center} pointerEvents="none">
        <Text style={styles.value} maxFontSizeMultiplier={1.2}>
          {displayValue.toLocaleString()}
        </Text>
        <Text style={styles.label} maxFontSizeMultiplier={1.2}>
          of {displayTarget.toLocaleString()} kcal · {remaining}
        </Text>
      </View>
    </View>
  );
}

interface Seed {
  angle: number;
  distance: number;
  r: number;
  color: string;
}

function BurstParticle({ seed, burst, cx, cy }: { seed: Seed; burst: SharedValue<number>; cx: number; cy: number }) {
  const x = useDerivedValue(() => cx + Math.cos(seed.angle) * seed.distance * burst.value, [burst]);
  const y = useDerivedValue(() => cy + Math.sin(seed.angle) * seed.distance * burst.value, [burst]);
  const opacity = useDerivedValue(() => Math.max(0, 1 - burst.value) * (burst.value > 0 ? 1 : 0), [burst]);
  return <Circle cx={x} cy={y} r={seed.r} color={seed.color} opacity={opacity} />;
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', justifyContent: 'center' },
    center: { position: 'absolute', alignItems: 'center' },
    value: {
      fontFamily: FONTS.displayExtraBold,
      fontSize: TYPE.hero,
      letterSpacing: -2,
      color: colors.ink,
    },
    label: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted, marginTop: SPACE.s },
  });
}
