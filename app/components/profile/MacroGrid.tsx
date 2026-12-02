import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useTransitionMs } from '../../hooks/useTransitionMs';
import { goalMet } from '../../lib/targets';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { SPACE, TYPE } from '../../theme/layout';
import { DIM, DURATION, SPRING } from '../../theme/motion';
import { CelebrationBurst } from '../CelebrationBurst';

export interface Macro {
  label: string;
  consumed: number;
  /** Absent for profiles saved before this target existed (fiber). */
  target?: number | null;
  color: string;
  /** A goal to reach (protein, fiber) gets a check once it's met. */
  goal?: boolean;
  /** Bumped when the user's logging just met the goal: the reward plays. */
  goalKey?: number;
}

type Styles = ReturnType<typeof makeStyles>;

// A scale of exactly 0 is a singular transform on iOS; start just above it.
const EMPTY = 0.001;

function MacroCell({ label, consumed, target, color, goal, goalKey = 0, styles }: Macro & { styles: Styles }) {
  const { colors } = useTheme();
  const eaten = Math.round(consumed);
  const max = target != null ? Math.round(target) : null;
  const fraction = max && max > 0 ? Math.min(1, eaten / max) : 0;
  const reached = !!goal && goalMet(consumed, target);

  // scaleX, not width: a transform stays on the UI thread without relayout.
  const progress = useSharedValue(EMPTY);
  useEffect(() => {
    progress.value = withTiming(Math.max(EMPTY, fraction), {
      duration: DURATION.hero,
      easing: Easing.out(Easing.cubic),
    });
  }, [fraction, progress]);
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  // The reward lands when the bar finishes filling: the dot bursts (as
  // water's does) and the check springs in. A goal already met when the
  // screen opened just shows its check, no reward.
  // `revealedKey` lags `goalKey` until the reward plays, which hides the
  // check in the very render the new total arrives (no flash before it).
  const [burstKey, setBurstKey] = useState(0);
  const [revealedKey, setRevealedKey] = useState(goalKey);
  const check = useSharedValue(1);
  useEffect(() => {
    if (goalKey === revealedKey) return undefined;
    const timer = setTimeout(() => {
      check.value = EMPTY;
      check.value = withSpring(1, SPRING.snap);
      setBurstKey((k) => k + 1);
      setRevealedKey(goalKey);
    }, DURATION.hero);
    return () => clearTimeout(timer);
  }, [goalKey, revealedKey, check]);
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: Math.max(EMPTY, check.value) }] }));

  let a11y = max != null ? `${label}: ${eaten} of ${max} grams` : `${label}: ${eaten} grams`;
  if (reached) a11y += ', goal reached';

  return (
    <View style={styles.cell} accessible accessibilityLabel={a11y}>
      <View style={styles.head}>
        <CelebrationBurst pulseKey={burstKey} color={color}>
          <View style={[styles.dot, { backgroundColor: color }]} />
        </CelebrationBurst>
        <Text style={styles.label}>{label}</Text>
        {reached && revealedKey === goalKey && (
          <Animated.View style={checkStyle}>
            <Feather name="check" size={TYPE.small} color={colors.ink} />
          </Animated.View>
        )}
      </View>
      <Text style={styles.value}>
        {eaten}
        <Text style={styles.unit}>{max != null ? ` / ${max} g` : ' g'}</Text>
      </Text>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { backgroundColor: color }, fillStyle]} />
      </View>
    </View>
  );
}

interface Props {
  macros: Macro[];
  /** Dims the numbers while the shown day's meals are still loading. */
  pending?: boolean;
}

// Two by two: color lives in the dot and the bar, never in the text.
export function MacroGrid({ macros, pending = false }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const dimMs = useTransitionMs(DURATION.fast);
  return (
    <Animated.View
      style={[styles.grid, { opacity: pending ? DIM : 1, transitionProperty: 'opacity', transitionDuration: dimMs }]}
    >
      {[macros.slice(0, 2), macros.slice(2)].map((pair) => (
        <View key={pair[0]?.label} style={styles.row}>
          {pair.map((macro) => (
            <MacroCell key={macro.label} {...macro} styles={styles} />
          ))}
        </View>
      ))}
    </Animated.View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    grid: { gap: SPACE.l },
    row: { flexDirection: 'row', gap: SPACE.l },
    cell: { flex: 1, gap: SPACE.s },
    head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    dot: { width: SPACE.s, height: SPACE.s, borderRadius: SPACE.xs },
    label: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    value: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    unit: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    track: { height: SPACE.xs, borderRadius: 2, backgroundColor: colors.track, overflow: 'hidden' },
    fill: { height: SPACE.xs, width: '100%', borderRadius: 2, transformOrigin: 'left' },
  });
}
