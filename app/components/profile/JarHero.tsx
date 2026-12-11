import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeIn,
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
import { JAR_BODY, JAR_VIEW, Jar, type JarMotion } from '../jar/Jar';
import { CelebrationBurst } from '../CelebrationBurst';
import { SpringPressable } from '../SpringPressable';
import { Skeleton } from '../Skeleton';
import { devHandle } from '../../navigation/devLinking';

const JAR_SIZE = 150;
// The first-log burst rings the whole jar: centred on the glass body, starting
// just outside it, drawn behind it, so it never crosses the face.
const JAR_SCALE = JAR_SIZE / JAR_VIEW.w;
const BURST = {
  size: Math.round(Math.max(JAR_BODY.w, JAR_BODY.h) * JAR_SCALE * 1.3),
  offsetY: Math.round((JAR_BODY.cy - JAR_VIEW.h / 2) * JAR_SCALE),
  reach: SPACE.xl + SPACE.xs,
  grow: 0.35,
} as const;
// The real state arriving after the neutral loading jar.
const FADE_IN = FadeIn.duration(DURATION.base);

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
  /** True during a pull-to-refresh: new counts are taken in without animating. */
  quiet?: boolean;
  calories: number;
  calorieTarget: number;
}

// The Today hero (direction B, chosen style): Jar's line in a bubble, Jar
// itself, and a compact calories card. A layer pours in for each log, the
// first log of the day pops the lid; nothing counts what's left. Only a
// real increase on the same day animates (never the first load).
export function JarHero({
  count,
  isToday,
  dayKey,
  settled,
  kitchenDays,
  plain,
  quiet = false,
  calories,
  calorieTarget,
}: Props) {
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
    // While loading, forget the last count: whatever arrives next is shown
    // as it is, never animated as if it had just been logged.
    // Rest state: lid on or off as the day says, layers in place, and any
    // splash, squash or tilt still running stopped (a delete, a day change).
    const rest = () => {
      rise.set(1);
      pop.set(look.lidOn ? 0 : 1);
      splash.set(0);
      squash.set(1);
      tilt.set(0);
    };
    if (!settled) {
      seen.current = null;
      rest();
      return;
    }
    const previous = seen.current?.day === dayKey ? seen.current.count : null;
    seen.current = { day: dayKey, count };
    const event = isToday && !quiet ? fillEvent(previous, count) : 'none';
    if (event === 'none') {
      rest();
      return;
    }
    if (plain) {
      // Hide rewards: the jar just fills. No haptic, burst, splash or squash
      // (the log screen already confirmed the save).
      rest();
      if (event !== 'splash' && !reducedMotion) {
        rise.set(0);
        rise.set(withSpring(1, SPRING.arrive));
      }
      return;
    }
    Haptics.impactAsync(event === 'pop' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    if (event === 'pop') setBurstKey((k) => k + 1);
    if (reducedMotion) {
      rest();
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
    splash.set(withSequence(withTiming(1, { duration: DURATION.fast }), withTiming(0, { duration: DURATION.enter })));
    squash.set(withSequence(withTiming(0.96, { duration: DURATION.fast }), withSpring(1, SPRING.arrive)));
    // look.lidOn follows count, which is in the deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, dayKey, isToday, settled, reducedMotion, plain, quiet]);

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
    // Any tap ends the previous reaction first, so a blink can't stick.
    if (timer.current) clearTimeout(timer.current);
    setReaction(null);
    if (r === 'wiggle') {
      if (!reducedMotion) {
        tilt.set(
          withSequence(
            withTiming(-8, { duration: DURATION.fast / 2 }),
            withTiming(8, { duration: DURATION.fast }),
            withSpring(0, SPRING.press),
          ),
        );
      }
      return;
    }
    setReaction(r);
    if (r === 'giggle' && !reducedMotion) {
      squash.set(withSequence(withTiming(1.05, { duration: DURATION.fast }), withSpring(1, SPRING.arrive)));
    }
    timer.current = setTimeout(() => setReaction(null), r === 'giggle' ? 700 : 180);
  };

  // Dev builds only: the test harness taps Jar without a touch. Like a real
  // touch, it does nothing while the neutral loading jar is showing.
  const tapRef = useRef<(() => void) | null>(onTap);
  useEffect(() => {
    tapRef.current = settled ? onTap : null;
  });
  useEffect(() => {
    if (!devHandle) return undefined;
    devHandle.preview.jarTap = () => tapRef.current?.();
    return () => {
      if (devHandle) delete devHandle.preview.jarTap;
    };
  }, []);

  const mood = reaction ?? look.mood;
  const kcal = Math.round(calories).toLocaleString();
  const target = Math.round(calorieTarget).toLocaleString();

  // Until the day's meals are confirmed, a neutral jar: no face, no layers,
  // no lid, no line (the bubble keeps its space so nothing jumps). Never the
  // hungry state before the data says so. The real state then fades in
  // (layout animations follow Reduce Motion, so it's instant there).
  if (!settled) {
    return (
      <View
        style={styles.wrap}
        accessible
        accessibilityLabel={isToday ? 'Loading today’s jar' : 'Loading this day’s jar'}
      >
        {!plain && (
          <View style={[styles.bubbleWrap, styles.hidden]} importantForAccessibility="no-hide-descendants">
            <Text style={styles.bubble}>…</Text>
            <View style={styles.tail} />
          </View>
        )}
        <View style={styles.jarLayer}>
          <Jar size={JAR_SIZE} layers={0} lidOn={false} mood="happy" plain colors={colors} motion={motion} />
        </View>
        <View style={styles.calories}>
          <Skeleton width={SPACE.xl * 3} height={TYPE.title} />
          <Text style={styles.kcalOf}>of {target} kcal</Text>
        </View>
      </View>
    );
  }

  return (
    <Animated.View key={`ready-${dayKey}`} entering={FADE_IN} style={styles.wrap}>
      {!plain && (
        <View style={styles.bubbleWrap}>
          <Text style={styles.bubble} accessibilityRole="text">
            {look.line}
          </Text>
          <View style={styles.tail} />
        </View>
      )}
      {/* Above the calories card, so the burst's lower arc isn't cut off. */}
      <View style={styles.jarLayer}>
        <CelebrationBurst
          pulseKey={burstKey}
          color={colors.primary}
          size={BURST.size}
          offsetY={BURST.offsetY}
          reach={BURST.reach}
          grow={BURST.grow}
          dotsFromRing
        >
          <SpringPressable
            onPress={onTap}
            disabled={plain}
            haptic={plain ? null : undefined}
            scaleTo={plain ? 1 : undefined}
            accessible
            accessibilityRole={plain ? 'image' : 'button'}
            accessibilityLabel={
              plain
                ? `${isToday ? 'Today’s' : 'This day’s'} jar, ${count} meal${count === 1 ? '' : 's'} logged`
                : look.label
            }
            accessibilityHint={plain ? undefined : 'Tap to say hi'}
            onAccessibilityTap={plain ? undefined : onTap}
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
      </View>
      <View style={styles.calories} accessible accessibilityLabel={`${kcal} of ${target} calories`}>
        <Text style={styles.kcal}>{kcal}</Text>
        <Text style={styles.kcalOf}>of {target} kcal</Text>
      </View>
    </Animated.View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', gap: SPACE.s },
    // Above the jar layer, which reaches up under it: a tap on the bubble
    // must not reach Jar (the lid pop and burst pass behind it).
    bubbleWrap: { alignItems: 'center', maxWidth: '86%', zIndex: 2 },
    bubble: {
      overflow: 'hidden',
      paddingVertical: SPACE.s + SPACE.xs,
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.heroEdge,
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
      // The two edges that meet at the point, so the hairline runs round it.
      borderRightWidth: 1,
      borderBottomWidth: 1,
      borderColor: colors.heroEdge,
      backgroundColor: colors.card,
      transform: [{ rotate: '45deg' }],
    },
    hidden: { opacity: 0 },
    // The canvas has empty room above the jar (for the lid): pull it up into
    // that room so the bubble sits close. The lid pop may rise past the bubble.
    jarLayer: { zIndex: 1, marginTop: -SPACE.l },
    calories: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      flexWrap: 'wrap', // large Dynamic Type: "of X kcal" drops under the number
      alignItems: 'baseline',
      justifyContent: 'space-between',
      columnGap: SPACE.s,
      marginTop: SPACE.s + SPACE.xs, // room under Jar's shadow
      paddingVertical: SPACE.m,
      paddingHorizontal: SPACE.l,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.heroEdge,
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
