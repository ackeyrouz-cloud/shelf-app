import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { SPACE, TYPE } from '../../theme/layout';
import { DURATION } from '../../theme/motion';

export interface Macro {
  label: string;
  consumed: number;
  /** Absent for profiles saved before this target existed (fiber). */
  target?: number | null;
  color: string;
}

type Styles = ReturnType<typeof makeStyles>;

function MacroCell({ label, consumed, target, color, styles }: Macro & { styles: Styles }) {
  const eaten = Math.round(consumed);
  const goal = target != null ? Math.round(target) : null;
  const fraction = goal && goal > 0 ? Math.min(1, eaten / goal) : 0;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(fraction, { duration: DURATION.hero, easing: Easing.out(Easing.cubic) });
  }, [fraction, progress]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View
      style={styles.cell}
      accessible
      accessibilityLabel={goal != null ? `${label}: ${eaten} of ${goal} grams` : `${label}: ${eaten} grams`}
    >
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text style={styles.value}>
        {eaten}
        <Text style={styles.unit}>{goal != null ? ` / ${goal} g` : ' g'}</Text>
      </Text>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { backgroundColor: color }, fillStyle]} />
      </View>
    </View>
  );
}

// Two by two: color lives in the dot and the bar, never in the text.
export function MacroGrid({ macros }: { macros: Macro[] }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.grid}>
      {[macros.slice(0, 2), macros.slice(2)].map((pair) => (
        <View key={pair[0]?.label} style={styles.row}>
          {pair.map((macro) => (
            <MacroCell key={macro.label} {...macro} styles={styles} />
          ))}
        </View>
      ))}
    </View>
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
    fill: { height: SPACE.xs, borderRadius: 2 },
  });
}
