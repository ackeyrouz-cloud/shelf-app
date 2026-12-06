import React, { useMemo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../theme/layout';

interface Props {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  /** What to do next, in one sentence. */
  /** Left out when something nearby already says what to do. */
  note?: string;
  /** Optional button under the note. */
  action?: ReactNode;
}

// The app's one empty-state layout: what's missing and the next step.
export function EmptyState({ icon, title, note, action }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}>
        <Feather name={icon} size={TYPE.body} color={colors.ink} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {!!note && <Text style={styles.note}>{note}</Text>}
      {action}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', gap: SPACE.s, paddingVertical: SPACE.l },
    icon: {
      width: SPACE.xl + SPACE.s,
      height: SPACE.xl + SPACE.s,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink, textAlign: 'center' },
    note: { fontFamily: FONTS.bodyRegular, fontSize: TYPE.small, color: colors.inkMuted, textAlign: 'center' },
  });
}
