import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { getWeekRecap } from '../../lib/recapData';
import { SpringPressable } from '../../components/SpringPressable';
import { Skeleton } from '../../components/Skeleton';
import { devHandle } from '../../navigation/devLinking';
import { GLASS_JAR_WIDTH, GlassJar } from '../../components/shelf/GlassJar';
import { DARK_COLORS } from '../../theme/colors';
import { MAX_BANDS } from '../../lib/shelf';

const dayLabel = (d) => d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

// Your week in the kitchen: only what happened. In the app only for now; the
// share card comes with the next native rebuild.
export function RecapScreen({ navigation }) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [recap, setRecap] = useState(null);
  const [error, setError] = useState('');
  const [jarsWidth, setJarsWidth] = useState(0);

  useEffect(() => {
    let live = true;
    getWeekRecap().then(({ recap: data, error: loadError }) => {
      if (!live) return;
      if (loadError) setError("Couldn't load your week. Check your connection and try again.");
      else setRecap(data);
    });
    // Dev builds only: sample numbers for screenshots (no writes).
    if (devHandle) devHandle.preview.recap = (sample) => setRecap(sample);
    return () => {
      live = false;
      if (devHandle) delete devHandle.preview.recap;
    };
  }, []);

  const stats = recap
    ? [
        [recap.kitchenDays, `kitchen day${recap.kitchenDays === 1 ? '' : 's'}`],
        [recap.meals, `meal${recap.meals === 1 ? '' : 's'} logged`],
        [recap.recipesCooked, `recipe${recap.recipesCooked === 1 ? '' : 's'} cooked`],
        [recap.newStamps, `new cookbook stamp${recap.newStamps === 1 ? '' : 's'}`],
      ]
    : [];
  // Up to 7 jars, shrunk only if the card is narrower than they are.
  const jarDays = recap ? (recap.dayMeals ?? Array(recap.kitchenDays).fill(MAX_BANDS)).slice(0, 7) : [];
  const jarScale =
    jarsWidth > 0 && jarDays.length > 0 ? Math.min(1, jarsWidth / (jarDays.length * GLASS_JAR_WIDTH)) : 1;
  return (
    <SafeAreaView style={[common.safe, { backgroundColor: colors.canvas }]} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.meta}>{dayLabel(new Date())}</Text>
        <Text style={styles.title} accessibilityRole="header">
          Your week in the kitchen
        </Text>

        {!!error && <Text style={styles.meta}>{error}</Text>}
        {!recap && !error && <Skeleton width="100%" height={SPACE.xl * 8} radius={RADIUS.card} />}

        {recap && (
          <View
            style={styles.card}
            accessible
            accessibilityLabel={`This week: ${stats.map(([n, l]) => `${n} ${l}`).join(', ')}.${recap.mostCooked ? ` Most cooked: ${recap.mostCooked}.` : ''}`}
          >
            <View
              style={styles.jars}
              onLayout={(e) => setJarsWidth(e.nativeEvent.layout.width)}
              accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {/* The hero card is always dark, so the jars use the dark set. */}
              {jarDays.map((n, i) => (
                <GlassJar key={i} bands={n} palette={DARK_COLORS} scale={jarScale} />
              ))}
            </View>
            <View style={styles.grid}>
              {stats.map(([n, label]) => (
                <View key={label} style={styles.stat}>
                  <Text style={styles.statValue}>{n}</Text>
                  <Text style={styles.statLabel}>{label}</Text>
                </View>
              ))}
            </View>
            {!!recap.mostCooked && <Text style={styles.statLabel}>Most cooked: {recap.mostCooked}</Text>}
          </View>
        )}

        <Text style={styles.meta}>Only what happened this week. No calories, weight or comparisons.</Text>
        <SpringPressable
          onPress={() => navigation.goBack()}
          style={styles.done}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Done"
        >
          <Text style={styles.doneText}>Done</Text>
        </SpringPressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    content: { padding: SPACE.l, paddingTop: SPACE.xl, gap: SPACE.m },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.title, color: colors.ink },
    meta: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    // The dark hero card (one per screen), with its own on-hero text tokens.
    card: { gap: SPACE.m, padding: SPACE.l, borderRadius: RADIUS.card, backgroundColor: colors.heroFallback },
    // GlassJar pads itself (4 pt each side); centred, scaled down to fit.
    jars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACE.m },
    stat: { width: '50%', gap: SPACE.xs },
    statValue: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.title, color: colors.onHero },
    statLabel: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.onHeroSecondary },
    done: {
      minHeight: HIT,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: RADIUS.pill,
      backgroundColor: colors.solid,
    },
    doneText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.onSolid },
  });
}
