import React, { memo, useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTransitionMs } from '../hooks/useTransitionMs';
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
  type SharedValue,
} from 'react-native-reanimated';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HARVEST_GRADIENT } from '../theme/gradients';
import { RING_SIZE, SPACE, TYPE } from '../theme/layout';
import { DIM, DURATION } from '../theme/motion';
import { useCountUp } from '../hooks/useCountUp';

export const RING_STROKE = 16;
export const RING_TRACK_STROKE = 6;
// Gap between the ring's centre line and the edge of its layout box.
export const RING_INSET = 12;
// How far the warm halo reaches past the layout box.
export const RING_GLOW_REACH = 64;
const PARTICLE_COUNT = 24; // within the agreed ≤40 budget
// Furthest particle travel, as a multiple of the radius.
const BURST_REACH = 1.4;
const PARTICLE_MAX_R = 3.5;

export interface CalorieRingProps {
  value: number;
  target: number;
  size?: number;
  pulseKey?: number;
  /** Dims the numbers while the shown day's data is still loading. */
  pending?: boolean;
}

interface Seed {
  angle: number;
  distance: number;
  r: number;
  color: string;
}

// Stable pseudo-random in [0, 1) per index, so the burst looks scattered but
// rendering stays pure.
function jitter(i: number): number {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function BurstParticle({ seed, burst, cx, cy }: { seed: Seed; burst: SharedValue<number>; cx: number; cy: number }) {
  const x = useDerivedValue(() => cx + Math.cos(seed.angle) * seed.distance * burst.value, [burst]);
  const y = useDerivedValue(() => cy + Math.sin(seed.angle) * seed.distance * burst.value, [burst]);
  const opacity = useDerivedValue(() => Math.max(0, 1 - burst.value) * (burst.value > 0 ? 1 : 0), [burst]);
  return <Circle cx={x} cy={y} r={seed.r} color={seed.color} opacity={opacity} />;
}

interface CanvasProps {
  fraction: number;
  pulseKey: number;
  size: number;
  colors: ThemeColors;
}

// The drawing only. Memoised so the count-up text beside it (which
// re-renders on every number) never re-renders the Skia tree.
const RingCanvas = memo(function RingCanvas({ fraction, pulseKey, size, colors }: CanvasProps) {
  const reducedMotion = useReducedMotion();
  const radius = size / 2 - RING_INSET;
  const cx = size / 2;
  const cy = size / 2;

  // Skia 2.x paths are immutable: build shapes with a factory (or
  // Skia.PathBuilder), never by mutating Skia.Path.Make().
  const circlePath = useMemo(() => Skia.Path.Circle(cx, cy, radius), [cx, cy, radius]);
  // The canvas is larger than the ring's layout box on every side, so the
  // halo, burst and glow are never cut off at the ring's edges.
  const bleed = Math.ceil(Math.max(RING_GLOW_REACH, radius * BURST_REACH + PARTICLE_MAX_R - size / 2));
  const canvasSize = size + bleed * 2;

  // Progress sweep, rotated -90° (via the Group below) to start at 12 o'clock.
  const animatedEnd = useSharedValue(0);
  useEffect(() => {
    animatedEnd.value = withTiming(fraction, { duration: DURATION.hero, easing: Easing.out(Easing.cubic) });
  }, [fraction, animatedEnd]);

  // One shared value drives every particle, so the cost stays flat.
  const burst = useSharedValue(0);
  const burstSeeds = useMemo<Seed[]>(
    () =>
      Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
        angle: (i / PARTICLE_COUNT) * Math.PI * 2 + (jitter(i) - 0.5) * 0.4,
        distance: radius * (0.9 + jitter(i + 100) * (BURST_REACH - 0.9)),
        r: 1.5 + jitter(i + 200) * (PARTICLE_MAX_R - 1.5),
        color: HARVEST_GRADIENT[i % HARVEST_GRADIENT.length],
      })),
    [radius],
  );
  const glow = useSharedValue(0);
  // Only a pulseKey that CHANGES while mounted celebrates; the parent
  // remounts this on focus, so a non-zero value alone would replay it.
  const seenPulseRef = useRef(pulseKey);
  useEffect(() => {
    if (pulseKey === seenPulseRef.current) return;
    seenPulseRef.current = pulseKey;
    if (reducedMotion) return;
    glow.value = withSequence(
      withTiming(1, { duration: DURATION.glowIn }),
      withTiming(0, { duration: DURATION.glowOut }),
    );
    burst.value = 0;
    burst.value = withSequence(
      withTiming(1, { duration: DURATION.burst, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 1, easing: Easing.linear }),
    );
  }, [pulseKey, reducedMotion, glow, burst]);

  const arcStart = vec(cx - radius, cy - radius);
  const arcEnd = vec(cx + radius, cy + radius);

  return (
    <View style={{ position: 'absolute', top: -bleed, left: -bleed }} pointerEvents="none">
      <Canvas style={{ width: canvasSize, height: canvasSize }}>
        <Group transform={[{ translateX: bleed }, { translateY: bleed }]}>
          <Circle cx={cx} cy={cy} r={size / 2 + RING_GLOW_REACH}>
            <RadialGradient
              c={vec(cx, cy)}
              r={size / 2 + RING_GLOW_REACH}
              colors={[colors.glowInner, colors.glowMid, colors.glowOuter]}
              positions={[0, 0.55, 1]}
            />
          </Circle>
          {/* Celebration glow — in Skia because an iOS shadow on a fully
              transparent view renders nothing. */}
          <Group opacity={glow}>
            <Circle cx={cx} cy={cy} r={radius} style="stroke" strokeWidth={RING_STROKE * 2} color={HARVEST_GRADIENT[1]}>
              <BlurMask blur={RING_STROKE} style="normal" />
            </Circle>
          </Group>
          <Circle cx={cx} cy={cy} r={radius} style="stroke" strokeWidth={RING_TRACK_STROKE} color={colors.track} />
          <Group origin={vec(cx, cy)} transform={[{ rotate: -Math.PI / 2 }]}>
            {/* Resting glow: a blurred copy BEHIND the crisp stroke. */}
            <Path
              path={circlePath}
              style="stroke"
              strokeWidth={RING_STROKE}
              strokeCap="round"
              start={0}
              end={animatedEnd}
              opacity={0.28}
            >
              <LinearGradient start={arcStart} end={arcEnd} colors={[...HARVEST_GRADIENT]} />
              <BlurMask blur={SPACE.s} style="normal" />
            </Path>
            <Path
              path={circlePath}
              style="stroke"
              strokeWidth={RING_STROKE}
              strokeCap="round"
              start={0}
              end={animatedEnd}
            >
              <LinearGradient start={arcStart} end={arcEnd} colors={[...HARVEST_GRADIENT]} />
            </Path>
          </Group>
          {burstSeeds.map((seed, i) => (
            <BurstParticle key={i} seed={seed} burst={burst} cx={cx} cy={cy} />
          ))}
        </Group>
      </Canvas>
    </View>
  );
});

// The Profile hero ring: warm halo, thin track, harvest-gradient arc with a
// soft glow, and a one-shot glow + particle burst when `pulseKey` changes
// (the parent fires the haptic).
//
// Reduce Motion: the sweep and count-up go through withTiming, which follows
// the system setting; the celebration is skipped outright.
export function SkiaCalorieRing({ value, target, size = RING_SIZE, pulseKey = 0, pending = false }: CalorieRingProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const dimMs = useTransitionMs(DURATION.fast);
  const fraction = target > 0 ? Math.max(0, Math.min(1, value / target)) : 0;

  const displayValue = useCountUp(value);
  const displayTarget = useCountUp(target > 0 ? target : 0);
  const difference = displayTarget - displayValue;
  const remaining =
    difference >= 0 ? `${difference.toLocaleString()} left` : `${Math.abs(difference).toLocaleString()} over`;

  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${Math.round(value)} of ${Math.round(target)} calories`}
    >
      <RingCanvas fraction={fraction} pulseKey={pulseKey} size={size} colors={colors} />
      <Animated.View
        style={[
          styles.center,
          { opacity: pending ? DIM : 1, transitionProperty: 'opacity', transitionDuration: dimMs },
        ]}
        pointerEvents="none"
      >
        <Text style={styles.value} maxFontSizeMultiplier={1.2}>
          {displayValue.toLocaleString()}
        </Text>
        <Text style={styles.label} maxFontSizeMultiplier={1.2}>
          of {displayTarget.toLocaleString()} kcal · {remaining}
        </Text>
      </Animated.View>
    </View>
  );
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
