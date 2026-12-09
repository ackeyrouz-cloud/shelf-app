import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { MAX_BANDS, type Unlock } from '../../lib/shelf';
import { BottomSheet } from '../BottomSheet';
import { SpringPressable } from '../SpringPressable';

interface Props {
  visible: boolean;
  meals: number;
  next: Unlock | null;
  onClose: () => void;
}

const WORDS = ['', 'One', 'Two', 'Three', 'Four'];

// The day-logged moment: today's jar with its lid on. Optional and calm:
// it closes the day, it doesn't count toward anything.
export function DayLoggedSheet({ visible, meals, next, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const bands = Math.min(MAX_BANDS, meals);
  const mealsText = `${meals > 4 ? meals : WORDS[meals] || meals} meal${meals === 1 ? '' : 's'} in`;
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.jar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.lid} />
          <View style={styles.body}>
            {Array.from({ length: bands }, (_, i) => (
              <View key={i} style={styles.band} />
            ))}
          </View>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          Day logged
        </Text>
        <Text style={styles.body1}>
          {mealsText}, {bands} band{bands === 1 ? '' : 's'} in today’s jar. The lid’s on.
        </Text>
        <Text style={styles.note}>
          Your meals already count; this just closes the day.
          {next ? ` Next on your shelf: ${next.item} at ${next.days} kitchen days.` : ''}
        </Text>
        <SpringPressable
          onPress={onClose}
          style={styles.done}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Done"
          onAccessibilityTap={onClose}
        >
          <Text style={styles.doneText}>Done</Text>
        </SpringPressable>
      </View>
    </BottomSheet>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', gap: SPACE.m, paddingBottom: SPACE.s },
    jar: { alignItems: 'center' },
    lid: { width: SPACE.xl + SPACE.l, height: SPACE.m, borderRadius: SPACE.s, backgroundColor: colors.solid },
    body: {
      width: SPACE.xl * 2 + SPACE.s,
      height: SPACE.xl * 2 + SPACE.m,
      padding: SPACE.s,
      gap: SPACE.xs,
      flexDirection: 'column-reverse',
      borderRadius: SPACE.m,
      borderWidth: 2,
      borderColor: colors.track,
      backgroundColor: colors.card,
    },
    band: { height: SPACE.m - SPACE.xs, borderRadius: SPACE.xs, backgroundColor: colors.primary },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.title, color: colors.ink },
    body1: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.body, color: colors.inkSecondary, textAlign: 'center' },
    note: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted, textAlign: 'center' },
    done: {
      alignSelf: 'stretch',
      minHeight: HIT,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: RADIUS.pill,
      backgroundColor: colors.solid,
    },
    doneText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.onSolid },
  });
}
