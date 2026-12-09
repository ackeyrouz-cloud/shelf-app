import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { RADIUS, SPACE } from '../theme/layout';
import { Skeleton } from './Skeleton';

// The shape of a recipe card while recipes are written: title, meta line,
// the "uses what you have" bar and macro chips. Shown with the progressive
// status text above it, so a long wait still says what's happening.
export function RecipeCardSkeleton() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.card}>
      <Skeleton width="70%" height={SPACE.m + SPACE.xs} />
      <Skeleton width="40%" height={SPACE.m - SPACE.xs} style={styles.meta} />
      <Skeleton width="100%" height={SPACE.s} radius={SPACE.xs} style={styles.bar} />
      <View style={styles.chips}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} width={SPACE.xl * 2} height={SPACE.l} radius={RADIUS.pill} />
        ))}
      </View>
    </View>
  );
}

/** Three cards, hidden from VoiceOver: the status text above says it all. */
export function RecipeSkeletonList() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <RecipeCardSkeleton />
      <RecipeCardSkeleton />
      <RecipeCardSkeleton />
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      padding: SPACE.m,
      marginBottom: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.card,
      boxShadow: colors.cardShadow,
    },
    meta: { marginTop: SPACE.s },
    bar: { marginTop: SPACE.m },
    chips: { flexDirection: 'row', gap: SPACE.s, marginTop: SPACE.m },
  });
}
