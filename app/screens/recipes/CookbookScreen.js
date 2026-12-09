import React, { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Feather from '@expo/vector-icons/Feather';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { getCookbook } from '../../lib/cookbook';
import { RecipeCard } from '../../components/RecipeCard';
import { SpringPressable } from '../../components/SpringPressable';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { devHandle } from '../../navigation/devLinking';

const dateLabel = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

// Every recipe cooked, stamped with how many times. Only cooked recipes
// appear: there are no empty slots to fill. Tap one to cook it again.
export function CookbookScreen({ navigation }) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      getCookbook().then(({ data, error: loadError }) => {
        if (!live) return;
        if (loadError) {
          setError("Couldn't load your cookbook. Check your connection and try again.");
          return;
        }
        setError('');
        setEntries(data);
      });
      // Dev builds only: sample entries for screenshots (no writes).
      if (devHandle) devHandle.preview.cookbook = (list) => setEntries(list);
      return () => {
        live = false;
        if (devHandle) delete devHandle.preview.cookbook;
      };
    }, []),
  );

  const open = entries?.find((e) => e.id === openId);
  return (
    <SafeAreaView style={[common.safe, { backgroundColor: colors.canvas }]} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <SpringPressable
          onPress={() => navigation.goBack()}
          style={styles.back}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Feather name="chevron-left" size={TYPE.body + SPACE.xs} color={colors.ink} />
        </SpringPressable>
        <Text style={styles.title} accessibilityRole="header">
          Your cookbook
        </Text>
        <Text style={styles.meta}>
          {entries == null
            ? ' '
            : entries.length === 0
              ? 'Recipes you cook are stamped here.'
              : `Every recipe you’ve cooked, stamped. ${entries.length} so far.`}
        </Text>

        {!!error && <Text style={styles.meta}>{error}</Text>}

        {open && (
          <View style={styles.openCard}>
            <RecipeCard recipe={open.recipe} open onToggle={() => setOpenId(null)} />
          </View>
        )}

        {entries == null && !error ? (
          <View style={styles.grid}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} width="47%" height={SPACE.xl * 4} radius={RADIUS.card} />
            ))}
          </View>
        ) : entries?.length === 0 ? (
          <EmptyState
            icon="book-open"
            title="Nothing stamped yet"
            note="Tap Cooked it on a recipe and it lands here."
          />
        ) : (
          <View style={styles.grid}>
            {(entries || []).map((e) => (
              <SpringPressable
                key={e.id}
                onPress={() => setOpenId(e.id === openId ? null : e.id)}
                style={styles.card}
                accessible
                accessibilityRole="button"
                accessibilityLabel={`${e.title}, cooked ${e.times_cooked} time${e.times_cooked === 1 ? '' : 's'}. Open to cook again.`}
              >
                <Text style={styles.cardTitle} numberOfLines={3}>
                  {e.title}
                </Text>
                <Text style={styles.meta}>First cooked {dateLabel(e.first_cooked_at)}</Text>
                <View style={styles.stamp}>
                  <Text style={styles.stampText}>{e.times_cooked}×</Text>
                </View>
              </SpringPressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    content: { padding: SPACE.l, gap: SPACE.m, paddingBottom: SPACE.xl * 2 },
    back: { width: HIT, height: HIT, justifyContent: 'center' },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.title, color: colors.ink },
    meta: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    openCard: { marginBottom: SPACE.s },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.m },
    card: {
      width: '47%',
      gap: SPACE.s,
      padding: SPACE.m,
      borderRadius: RADIUS.card,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    cardTitle: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
    // The stamp: the AA-safe accent token, as an ink-stamp ring.
    stamp: {
      alignSelf: 'flex-end',
      width: SPACE.xl + SPACE.l,
      height: SPACE.xl + SPACE.l,
      borderRadius: (SPACE.xl + SPACE.l) / 2,
      borderWidth: 2,
      borderColor: colors.accentText,
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '-12deg' }],
    },
    stampText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.accentText },
  });
}
