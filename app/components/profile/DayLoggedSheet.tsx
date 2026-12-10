import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { MAX_BANDS, type Unlock } from '../../lib/shelf';
import { BottomSheet } from '../BottomSheet';
import { GlassJar } from '../shelf/GlassJar';
import { SpringPressable } from '../SpringPressable';

interface Props {
  visible: boolean;
  meals: number;
  next: Unlock | null;
  onClose: () => void;
}

const WORDS = ['', 'One', 'Two', 'Three', 'Four'];
const BAND_WORDS = ['no', 'one', 'two', 'three', 'four'];
const JAR_SCALE = 2.25; // the shelf jar, sized for the moment

// The day-logged moment: today's jar with its lid on. Optional and calm:
// it closes the day, it doesn't count toward anything.
export function DayLoggedSheet({ visible, meals, next, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const bands = Math.min(MAX_BANDS, meals);
  // A new key per open: the lid lands each time, and the jar stays mounted
  // while the sheet slides away (no jump).
  const [openCount, setOpenCount] = useState(0);
  useEffect(() => {
    if (visible) setOpenCount((n) => n + 1);
  }, [visible]);
  const mealsText = `${meals > 4 ? meals : WORDS[meals] || meals} meal${meals === 1 ? '' : 's'} in`;
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.wrap}>
        <GlassJar key={openCount} bands={bands} palette={colors} scale={JAR_SCALE} lidDrop />
        <Text style={styles.title} accessibilityRole="header">
          Day logged
        </Text>
        <Text style={styles.body1}>
          {mealsText}, {BAND_WORDS[bands]} band{bands === 1 ? '' : 's'} in today’s jar. The lid’s on.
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
