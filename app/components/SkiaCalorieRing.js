import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Canvas, Path, Circle, Group, SweepGradient, BlurMask, Skia, vec } from '@shopify/react-native-skia';
import {
  useSharedValue,
  useDerivedValue,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HARVEST_GRADIENT } from '../theme/gradients';
import { useCountUp } from '../hooks/useCountUp';

const DECORATIVE_ARC_FRACTION = 0.82;
const PARTICLE_COUNT = 24; // within the agreed ≤40 budget
const WAVE_SEGMENTS = 24; // cheap: a few quadratic segments, not a per-pixel shader
// Furthest particle travel, as a multiple of the radius. Kept under the
// hero card's 28px padding (the card clips its children).
const BURST_REACH = 1.4;
const PARTICLE_MAX_R = 3.5;

// The Profile hero ring, rebuilt in Skia: a gradient-stroke progress arc
// with a soft glow (one resting blur layer, plus one that only shows during
// a celebration), a liquid wave
// fill that rises as calories are logged, and a one-shot particle burst
// when `pulseKey` changes (the parent already fires the haptic itself —
// this only reacts visually, so there's never a double-haptic). Every
// other MacroRing usage (RecipeCard, onboarding review) is untouched —
// this is a drop-in swap for Profile's hero card only, so a revert is a
// one-line import change if Skia ever misbehaves on a real device.
//
// Reduce Motion: the progress sweep itself already goes through
// Reanimated's withTiming, which defaults to ReduceMotion.System (snaps
// instead of animating). The two purely decorative, continuous/one-shot
// effects — the wave's looping phase and the particle burst — are
// explicitly skipped here instead, since respecting the OS setting means
// "no non-essential motion," not just "animate it slower."
export function SkiaCalorieRing({ value, target, size = 148, onHero = false, pulseKey = 0 }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors, onHero), [colors, onHero]);
  const reducedMotion = useReducedMotion();
  const isFocused = useIsFocused();

  const stroke = Math.max(6, Math.round(size * 0.08));
  const trackStroke = Math.max(2, Math.round(stroke * 0.35));
  const radius = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const fraction = target > 0 ? Math.max(0, Math.min(1, value / target)) : DECORATIVE_ARC_FRACTION;

  const circlePath = useMemo(() => Skia.Path.Make().addCircle(cx, cy, radius), [cx, cy, radius]);
  const clipPath = useMemo(
    () => Skia.Path.Make().addCircle(cx, cy, radius - trackStroke),
    [cx, cy, radius, trackStroke],
  );
  // The canvas is larger than the ring's layout box by this much on every
  // side, so the burst and glow are never cut off at the ring's edges.
  const bleed = Math.ceil(Math.max(radius * BURST_REACH + PARTICLE_MAX_R - size / 2, stroke * 3));
  const canvasSize = size + bleed * 2;

  // Progress sweep — rotated -90° (via the Group transform below) so it
  // starts at 12 o'clock, same as the ring this replaces.
  const animatedEnd = useSharedValue(0);
  useEffect(() => {
    animatedEnd.value = withTiming(fraction, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [fraction]);

  // Liquid wave fill — paused (frozen, not just slowed) whenever this
  // screen isn't focused or Reduce Motion is on, so it never burns a
  // frame budget nobody can see or doesn't want to see.
  const wavePhase = useSharedValue(0);
  useEffect(() => {
    if (reducedMotion || !isFocused) return undefined;
    wavePhase.value = withRepeat(withTiming(Math.PI * 2, { duration: 2600, easing: Easing.linear }), -1, false);
    return () => {
      wavePhase.value = 0;
    };
  }, [reducedMotion, isFocused]);

  const waterLevel = useSharedValue(cy + radius);
  useEffect(() => {
    waterLevel.value = withTiming(cy + radius - fraction * (radius * 2), {
      duration: 900,
      easing: Easing.out(Easing.cubic),
    });
  }, [fraction, cy, radius]);

  const wavePath = useDerivedValue(() => {
    'worklet';
    const amplitude = reducedMotion ? 0 : 3.5;
    const p = Skia.Path.Make();
    const left = cx - radius - trackStroke;
    const right = cx + radius + trackStroke;
    const step = (right - left) / WAVE_SEGMENTS;
    p.moveTo(left, waterLevel.value);
    for (let i = 0; i <= WAVE_SEGMENTS; i++) {
      const x = left + i * step;
      const y = waterLevel.value + Math.sin(x / 14 + wavePhase.value) * amplitude;
      p.lineTo(x, y);
    }
    p.lineTo(right, cy + radius + trackStroke);
    p.lineTo(left, cy + radius + trackStroke);
    p.close();
    return p;
  }, [waterLevel, wavePhase, reducedMotion]);

  // One-shot particle burst on a target hit — a single shared value
  // drives every particle's position/opacity, not one animation per
  // particle, so the cost stays flat regardless of count.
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
  // remounts this card on every tab focus, so reacting to any non-zero
  // value would replay an old celebration each time.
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
  const valueFontSize = Math.round(size * (target > 0 ? 0.18 : 0.2));
  const labelFontSize = Math.max(8, Math.round(size * 0.068));

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <View style={{ position: 'absolute', top: -bleed, left: -bleed }} pointerEvents="none">
        <Canvas style={{ width: canvasSize, height: canvasSize }}>
          <Group transform={[{ translateX: bleed }, { translateY: bleed }]}>
            {/* Celebration glow — drawn in Skia because an iOS shadow on a
                fully transparent view renders nothing. */}
            <Group opacity={glow}>
              <Circle cx={cx} cy={cy} r={radius} style="stroke" strokeWidth={stroke * 2} color={HARVEST_GRADIENT[1]}>
                <BlurMask blur={stroke} style="normal" />
              </Circle>
            </Group>
            <Group clip={clipPath}>
              <Path path={wavePath} color={`${HARVEST_GRADIENT[1]}33`} />
            </Group>
            <Group origin={vec(cx, cy)} transform={[{ rotate: -Math.PI / 2 }]}>
              <Path path={circlePath} style="stroke" strokeWidth={trackStroke} color={colors.hairline} opacity={0.6} />
              {/* Resting halo: one blurred, wider, lower-opacity copy BEHIND the
                  crisp stroke — blurring the crisp stroke itself would soften
                  away its own sharpness instead of haloing it. */}
              <Path
                path={circlePath}
                style="stroke"
                strokeWidth={stroke * 1.7}
                strokeCap="round"
                start={0}
                end={animatedEnd}
                opacity={0.55}
              >
                <SweepGradient c={vec(cx, cy)} colors={HARVEST_GRADIENT} />
                <BlurMask blur={stroke * 0.6} style="normal" />
              </Path>
              <Path path={circlePath} style="stroke" strokeWidth={stroke} strokeCap="round" start={0} end={animatedEnd}>
                <SweepGradient c={vec(cx, cy)} colors={HARVEST_GRADIENT} />
              </Path>
            </Group>
            {burstSeeds.map((seed, i) => (
              <BurstParticle key={i} seed={seed} burst={burst} cx={cx} cy={cy} />
            ))}
          </Group>
        </Canvas>
      </View>
      <View style={styles.center} pointerEvents="none">
        <Text style={[styles.value, { fontSize: valueFontSize }]}>{displayValue}</Text>
        {target > 0 ? (
          <Text style={[styles.label, { fontSize: labelFontSize }]}>/ {displayTarget} KCAL</Text>
        ) : (
          <Text style={[styles.label, { fontSize: labelFontSize }]}>KCAL / DAY</Text>
        )}
      </View>
    </View>
  );
}

function BurstParticle({ seed, burst, cx, cy }) {
  const x = useDerivedValue(() => cx + Math.cos(seed.angle) * seed.distance * burst.value, [burst]);
  const y = useDerivedValue(() => cy + Math.sin(seed.angle) * seed.distance * burst.value, [burst]);
  const opacity = useDerivedValue(() => Math.max(0, 1 - burst.value) * (burst.value > 0 ? 1 : 0), [burst]);
  return <Circle cx={x} cy={y} r={seed.r} color={seed.color} opacity={opacity} />;
}

function makeStyles(colors, onHero) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', justifyContent: 'center' },
    center: { position: 'absolute', alignItems: 'center' },
    value: { fontFamily: FONTS.displayExtraBold, color: onHero ? '#FFFFFF' : colors.ink, letterSpacing: -0.5 },
    label: {
      fontFamily: FONTS.bodyBold,
      letterSpacing: 1.2,
      color: onHero ? 'rgba(255,255,255,0.68)' : colors.inkMuted,
      marginTop: 2,
    },
  });
}
