import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useCommonStyles, useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../../theme/layout';
import { InkButton } from '../InkButton';
import { MealLogEntry } from '../MealLogEntry';
import { Skeleton } from '../Skeleton';

interface Props {
  heading: string;
  isToday: boolean;
  loading: boolean;
  error: string;
  logs: { id: string }[];
  onLogMeal: () => void;
  onChanged: () => void;
}

export function MealsSection({ heading, isToday, loading, error, logs, onLogMeal, onChanged }: Props) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.heading} accessibilityRole="header" numberOfLines={1}>
          {heading}
        </Text>
        <InkButton label="Log meal" icon="plus" onPress={onLogMeal} accessibilityLabel="Log a meal" />
      </View>

      {loading ? (
        <View style={[styles.card, styles.loading]}>
          {[0, 1].map((i) => (
            <View key={i} style={styles.skeleton}>
              <Skeleton width="55%" height={TYPE.body} />
              <Skeleton width="30%" height={TYPE.small} />
            </View>
          ))}
        </View>
      ) : logs.length === 0 ? (
        !error && (
          <View style={[styles.card, styles.empty]}>
            <Text style={styles.emptyTitle}>Nothing logged {isToday ? 'yet' : 'this day'}</Text>
            <Text style={styles.emptyNote}>Tap Log meal, or use "Log this meal" on a recipe.</Text>
          </View>
        )
      ) : (
        <View style={styles.card}>
          {logs.map((log, i) => (
            <MealLogEntry key={log.id} log={log} onChanged={onChanged} divider={i > 0} />
          ))}
        </View>
      )}

      {!!error && (
        <View style={common.errorBox}>
          <Text style={common.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.m },
    heading: { flexShrink: 1, fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    card: {
      marginTop: SPACE.m,
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    loading: { paddingVertical: SPACE.m, gap: SPACE.m },
    skeleton: { gap: SPACE.s },
    empty: { alignItems: 'center', paddingVertical: SPACE.l, gap: SPACE.s },
    emptyTitle: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    emptyNote: { fontFamily: FONTS.bodyRegular, fontSize: TYPE.small, color: colors.inkMuted, textAlign: 'center' },
  });
}
