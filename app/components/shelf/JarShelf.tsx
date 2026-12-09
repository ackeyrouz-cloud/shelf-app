import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../../theme/layout';
import { DURATION } from '../../theme/motion';
import { MAX_BANDS, type Jar, type Unlock } from '../../lib/shelf';

// A new band rises in; layout animations follow the system Reduce Motion
// setting, so it simply appears there.
const BAND_IN = FadeInUp.duration(DURATION.enter);
const PER_ROW = 7;

interface Props {
  jars: Jar[];
  total: number;
  unlocked: Unlock[];
  next: Unlock | null;
  today: string;
}

// "The shelf that fills": one jar per kitchen day, a band per meal (up to
// four). Everything comes from meal logs; nothing here writes.
export function JarShelf({ jars, total, unlocked, next, today }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // One light haptic when today's jar gains a band while you're here (or on
  // the first look after logging elsewhere), never on the first load.
  const todayBands = jars.find((j) => j.day === today)?.bands ?? 0;
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (seen.current != null && todayBands > seen.current) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    seen.current = todayBands;
  }, [todayBands]);

  const rows: Jar[][] = [];
  for (let i = 0; i < jars.length; i += PER_ROW) rows.push(jars.slice(i, i + PER_ROW));
  if (rows.length === 0) rows.push([]);

  const summary = `${total} kitchen day${total === 1 ? '' : 's'}`;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>Your shelf</Text>
        <Text style={styles.meta}>{summary}</Text>
      </View>

      <View accessible accessibilityLabel={`${summary}. One jar for each day you logged, filled by that day's meals.`}>
        {rows.map((row, r) => (
          <View key={r}>
            <View style={styles.row}>
              {row.map((jar) => (
                <View key={jar.day} style={styles.jar}>
                  <View style={styles.lid} />
                  <View style={styles.body}>
                    {Array.from({ length: jar.bands }, (_, b) => (
                      <Animated.View key={b} entering={jar.day === today ? BAND_IN : undefined} style={styles.band} />
                    ))}
                  </View>
                </View>
              ))}
            </View>
            <View style={styles.plank} />
          </View>
        ))}
      </View>

      {unlocked.length > 0 && (
        <View style={styles.items}>
          {unlocked.map((u) => (
            <View key={u.days} style={styles.item}>
              <Text style={styles.itemText}>{u.item}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Information only: what comes next, never a countdown. */}
      {next && (
        <View style={styles.items}>
          <View style={[styles.item, styles.itemNext]}>
            <Text style={styles.meta}>
              {next.item} at {next.days} kitchen days
            </Text>
          </View>
        </View>
      )}

      <Text style={styles.meta}>
        {total === 0
          ? 'Log a meal and its jar appears here.'
          : `One jar for each day you log, a band for each meal, up to ${MAX_BANDS}.`}
      </Text>
    </View>
  );
}

const JAR_W = SPACE.l + SPACE.s; // 32
function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      gap: SPACE.s,
      padding: SPACE.m,
      marginBottom: SPACE.m,
      borderRadius: RADIUS.card,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    title: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
    meta: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: SPACE.s,
      minHeight: SPACE.xl * 2,
      paddingHorizontal: SPACE.s,
    },
    jar: { alignItems: 'center' },
    lid: { width: JAR_W - SPACE.s, height: SPACE.s, borderRadius: SPACE.xs, backgroundColor: colors.solid },
    body: {
      width: JAR_W,
      height: SPACE.xl + SPACE.m,
      padding: SPACE.xs,
      gap: 2,
      flexDirection: 'column-reverse',
      borderRadius: SPACE.s,
      borderWidth: 2,
      borderColor: colors.track,
      backgroundColor: colors.card,
    },
    band: { height: SPACE.s, borderRadius: 2, backgroundColor: colors.primary },
    plank: { height: SPACE.s, borderRadius: SPACE.xs, backgroundColor: colors.track },
    items: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.s },
    item: {
      minHeight: SPACE.xl,
      paddingHorizontal: SPACE.m,
      justifyContent: 'center',
      borderRadius: RADIUS.pill,
      backgroundColor: colors.chip,
    },
    itemNext: { backgroundColor: 'transparent', borderWidth: 2, borderStyle: 'dashed', borderColor: colors.track },
    itemText: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.ink },
  });
}
