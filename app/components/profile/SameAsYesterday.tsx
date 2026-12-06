import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { Icon } from '../Icon';
import { SpringPressable } from '../SpringPressable';

interface Props {
  meals: number;
  calories: number;
  busy: boolean;
  onPress: () => void;
}

// "Same as yesterday": one tap logs yesterday's meals again, today. Undo is
// offered in the toast that follows, so a mistaken tap costs nothing.
export function SameAsYesterday({ meals, calories, busy, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const summary = `${meals} meal${meals === 1 ? '' : 's'} · ${calories.toLocaleString()} kcal`;
  return (
    <SpringPressable
      onPress={onPress}
      disabled={busy}
      style={[styles.row, busy && styles.busy]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`Log the same as yesterday: ${meals} meals, ${calories} calories`}
      accessibilityState={{ busy, disabled: busy }}
      onAccessibilityTap={onPress}
    >
      <Icon name="repeat" size={TYPE.body} color={colors.ink} />
      <View style={styles.text}>
        <Text style={styles.title}>Same as yesterday</Text>
        <Text style={styles.summary}>{summary}</Text>
      </View>
      <Text style={styles.action}>{busy ? 'Logging…' : 'Log all'}</Text>
    </SpringPressable>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.m,
      minHeight: HIT + SPACE.m,
      paddingHorizontal: SPACE.m,
      marginBottom: SPACE.s,
      borderRadius: RADIUS.card,
      backgroundColor: colors.chip,
    },
    busy: { opacity: 0.6 },
    text: { flex: 1, gap: SPACE.xs / 2 },
    title: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
    summary: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    action: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.accentText },
  });
}
