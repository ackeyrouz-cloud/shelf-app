import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../../theme/layout';
import { DURATION, SPRING } from '../../theme/motion';
import { fillEvent, jarLook, nextReaction, type JarMood } from '../../lib/jarMood';
import { Jar, type JarMotion } from '../jar/Jar';
import { CelebrationBurst } from '../CelebrationBurst';
import { SpringPressable } from '../SpringPressable';

const JAR_SIZE = 150;

interface Props {
  /** Meals logged on the day shown. */
  count: number;
  isToday: boolean;
  /** 'YYYY-MM-DD' of the day shown. */
  dayKey: string;
  /** False while the day's meals are still loading: nothing animates then. */
  settled: boolean;
  /** Kitchen days before today (0 = brand new: Jar introduces itself). */
  kitchenDays: number;
  /** Hide rewards: a plain jar, no face, no bubble. */
  plain: boolean;
  calories: number;
  calorieTarget: number;
}

// The Today hero (direction B, chosen style): Jar's line in a bubble, Jar
// itself, and a compact calories card. A layer pours in for each log, the
// first log of the day pops the lid; nothing counts what's left. Only a
// real increase on the same day animates (never the first load).
export function JarHero({ count, isToday, dayKey, settled, kitchenDays, plain, calories, calorieTarget }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reducedMotion = useReducedMotion();
  const look = jarLook({ count, isToday, kitchenDays });

  const rise = useSharedValue(1);
  const pop = useSharedValue(look.lidOn ? 0 : 1);
  const splash = useSharedValue(0);
  const tilt = useSharedValue(0);
  const squash = useSharedValue(1);
  // Stable, so the memoised Jar never re-renders for a new object.
  const motion: JarMotion = useMemo(() => ({ rise, pop, splash, tilt, squash }), [rise, pop, splash, tilt, squash]);
  const [burstKey, setBurstKey] = useState(0);

  // Fill events: compare with the last count seen for this same day.
  const seen = useRef<{ day: string; count: number } | null>(null);
  useEffect(() => {
    if (!settled) return;
    const previous = seen.current?.day === dayKey ? seen.current.count : null;
    seen.current = { day: dayKey, count };
    const event = isToday ? fillEvent(previous, count) : 'none';
    if (event === 'none') {
      // Rest state: lid on or off as the day says, layers in place.
      rise.set(1);
      pop.set(look.lidOn ? 0 : 1);
      return;
    }
    // Hide rewards: the layer still fills with a light tap, but the first-log
    // celebration (burst and the bigger haptic) is a reward, so it's skipped.
    const celebrate = event === 'pop' && !plain;
    Haptics.impactAsync(celebrate ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    if (celebrate) setBurstKey((k) => k + 1);
    if (reducedMotion) {
      rise.set(1);
      pop.set(1);
      return;
    }
    if (event === 'pop') {
      pop.set(0);
      pop.set(withTiming(1, { duration: DURATION.enter }));
    }
    if (event !== 'splash') {
      rise.set(0);
      rise.set(withDelay(event === 'pop' ? DURATION.fast : 0, withSpring(1, SPRING.arrive)));
    }
    splash.set(withSequence(
      withTiming(1, { duration: DURATION.fast }),
      withTiming(0, { duration: DURATION.enter }),
    ));
    squash.set(withSequence(withTiming(0.96, { duration: DURATION.fast }), withSpring(1, SPRING.arrive)));
    // look.lidOn follows count, which is in the deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, dayKey, isToday, settled, reducedMotion, plain]);

  // Tap: a wiggle, a giggle or a blink, in turn. Cosmetic only.
  const taps = useRef(0);
  const [reaction, setReaction] = useState<JarMood | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const onTap = () => {
    if (plain) return;
    const r = nextReaction(taps.current++);
    if (timer.current) clearTimeout(timer.current);
    if (r === 'wiggle') {
      if (!reducedMotion) {
        tilt.set(withSequence(
          withTiming(-8, { duration: DURATION.fast / 2 }),
          withTiming(8, { duration: DURATION.fast }),
          withSpring(0, SPRING.press),
        ));
      }
      return;
    }
    setReaction(r);
    if (r === 'giggle' && !reducedMotion) {
      squash.set(withSequence(withTiming(1.05, { duration: DURATION.fast }), withSpring(1, SPRING.arrive)));
    }
    timer.current = setTimeout(() => setReaction(null), r === 'giggle' ? 700 : 180);
  };

  const mood = reaction ?? look.mood;
  const kcal = Math.round(calories).toLocaleString();
  const target = Math.round(calorieTarget).toLocaleString();
  return (
    <View style={styles.wrap}>
      {!plain && (
        <View style={styles.bubbleWrap}>
          <Text style={styles.bubble} accessibilityRole="text">
            {look.line}
          </Text>
          <View style={styles.tail} />
        </View>
      )}
      <CelebrationBurst pulseKey={burstKey} color={colors.primary}>
        <SpringPressable
          onPress={onTap}
          haptic={plain ? null : undefined}
          accessible
          accessibilityRole={plain ? 'image' : 'button'}
          accessibilityLabel={plain ? `Today's jar, ${count} meal${count === 1 ? '' : 's'} logged` : look.label}
          accessibilityHint={plain ? undefined : 'Tap to say hi'}
        >
          <Jar
            size={JAR_SIZE}
            layers={look.layers}
            lidOn={!plain}
            mood={mood}
            plain={plain}
            colors={colors}
            motion={motion}
          />
        </SpringPressable>
      </CelebrationBurst>
      <View style={styles.calories} accessible accessibilityLabel={`${kcal} of ${target} calories`}>
        <Text style={styles.kcal}>{kcal}</Text>
        <Text style={styles.kcalOf}>of {target} kcal</Text>
      </View>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', gap: SPACE.s },
    bubbleWrap: { alignItems: 'center', maxWidth: '86%' },
    bubble: {
      overflow: 'hidden',
      paddingVertical: SPACE.s + SPACE.xs,
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
      fontFamily: FONTS.bodyBold,
      fontSize: TYPE.body,
      color: colors.ink,
      textAlign: 'center',
    },
    tail: {
      width: SPACE.m - SPACE.xs,
      height: SPACE.m - SPACE.xs,
      marginTop: -(SPACE.s - 2),
      borderRadius: 3,
      backgroundColor: colors.card,
      transform: [{ rotate: '45deg' }],
    },
    calories: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      paddingVertical: SPACE.m,
      paddingHorizontal: SPACE.l,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    kcal: {
      fontFamily: FONTS.displayExtraBold,
      fontSize: TYPE.title,
      letterSpacing: -1.5,
      fontVariant: ['tabular-nums'],
      color: colors.ink,
    },
    kcalOf: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
  });
}
