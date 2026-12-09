import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useCommonStyles, useTheme } from '../../context/ThemeContext';
import { useTransitionMs } from '../../hooks/useTransitionMs';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../../theme/layout';
import { DURATION } from '../../theme/motion';
import { EmptyState } from '../EmptyState';
import { InkButton } from '../InkButton';
import { MealLogEntry } from '../MealLogEntry';
import { Skeleton } from '../Skeleton';

interface Props {
  heading: string;
  isToday: boolean;
  /** True only when this day has nothing loaded yet; refreshes keep the list. */
  loading: boolean;
  error: string;
  logs: { id: string }[];
  /** Meals that just appeared (logged since the last load of this day). */
  freshIds: Set<string>;
  onLogMeal: () => void;
  onChanged: () => void;
  /** Shown above the list on today, e.g. Same as yesterday. */
  offer?: React.ReactNode;
  /** Under the list on today, e.g. That's my day. */
  footer?: React.ReactNode;
  /** Under the list: quick re-logs (today only). */
  again?: React.ReactNode;
}

const ARRIVE = FadeInDown.duration(DURATION.enter);

type Styles = ReturnType<typeof makeStyles>;

// One wrapper type for every row, so a row never remounts (and loses its
// expanded state) when it stops being new. A new row is the reward for
// logging a meal: it slides in, stays warmly tinted for a moment, then fades
// to the card. The logging screen already gave the success haptic. The
// slide follows Reduce Motion; the fade is a dissolve, kept.
function MealRow({
  log,
  fresh,
  first,
  last,
  onChanged,
  styles,
}: {
  log: { id: string };
  fresh: boolean;
  first: boolean;
  last: boolean;
  onChanged: () => void;
  styles: Styles;
}) {
  const [lit, setLit] = useState(fresh);
  const fadeMs = useTransitionMs(DURATION.highlightFade);
  // Keyed on `lit`, not `fresh`: the next fetch clears `fresh` early, and
  // the tint must still fade.
  useEffect(() => {
    if (!lit) return undefined;
    const timer = setTimeout(() => setLit(false), DURATION.enter + DURATION.highlightHold);
    return () => clearTimeout(timer);
  }, [lit]);
  return (
    <Animated.View
      entering={fresh ? ARRIVE : undefined}
      style={[
        styles.row,
        first && styles.rowFirst,
        last && styles.rowLast,
        lit && styles.rowLit,
        { transitionProperty: 'backgroundColor', transitionDuration: fadeMs },
      ]}
    >
      <MealLogEntry log={log} onChanged={onChanged} divider={!first} />
    </Animated.View>
  );
}

export function MealsSection({
  heading,
  isToday,
  loading,
  error,
  logs,
  freshIds,
  onLogMeal,
  onChanged,
  offer,
  footer,
  again,
}: Props) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.heading} accessibilityRole="header" numberOfLines={1}>
          {heading}
        </Text>
        {/* Meals always save to today, so on a past day the button says so. */}
        <InkButton
          label={isToday ? 'Log meal' : 'Log today'}
          icon="plus"
          onPress={onLogMeal}
          accessibilityLabel={isToday ? 'Log a meal' : 'Log a meal for today'}
        />
      </View>

      {!loading && !!offer && <View style={styles.offer}>{offer}</View>}

      {loading ? (
        <View style={[styles.card, styles.loading]} accessible accessibilityLabel="Loading meals">
          {[0, 1].map((i) => (
            <View key={i} style={styles.skeleton}>
              <Skeleton width="55%" height={SPACE.l} />
              <Skeleton width="30%" height={SPACE.m} />
            </View>
          ))}
        </View>
      ) : logs.length === 0 ? (
        !error && (
          <View style={[styles.card, styles.empty]}>
            {isToday ? (
              <EmptyState
                icon="coffee"
                title={again ? 'Nothing logged yet today' : 'Your first meal goes here'}
                // With Same as yesterday above, one instruction is enough.
                note={offer ? undefined : 'Tap Log meal to search, scan or describe what you ate.'}
              />
            ) : (
              <EmptyState icon="calendar" title="Nothing logged this day" note="Meals you log are added to today." />
            )}
          </View>
        )
      ) : (
        <View style={styles.card}>
          {logs.map((log, i) => (
            <MealRow
              key={log.id}
              log={log}
              fresh={freshIds.has(log.id)}
              first={i === 0}
              last={i === logs.length - 1}
              onChanged={onChanged}
              styles={styles}
            />
          ))}
        </View>
      )}

      {!loading && !!again && <View style={styles.again}>{again}</View>}

      {!loading && !!footer && <View style={styles.footer}>{footer}</View>}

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
    offer: { marginTop: SPACE.m },
    footer: { marginTop: SPACE.s, alignItems: 'flex-start' },
    again: { marginTop: SPACE.m },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.m },
    heading: { flexShrink: 1, fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    card: {
      marginTop: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    loading: { padding: SPACE.m, gap: SPACE.m },
    skeleton: { gap: SPACE.s },
    empty: { paddingHorizontal: SPACE.m },
    // Each row owns its padding, so its tint reaches the card's edges and,
    // on the first and last rows, follows the card's rounded corners.
    row: { paddingHorizontal: SPACE.m, backgroundColor: 'transparent' },
    rowFirst: { borderTopLeftRadius: RADIUS.card, borderTopRightRadius: RADIUS.card, borderCurve: 'continuous' },
    rowLast: { borderBottomLeftRadius: RADIUS.card, borderBottomRightRadius: RADIUS.card, borderCurve: 'continuous' },
    rowLit: { backgroundColor: colors.highlight },
  });
}
