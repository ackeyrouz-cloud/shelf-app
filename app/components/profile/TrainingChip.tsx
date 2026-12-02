import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { resizeTransition } from '../../theme/motion';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { SpringPressable } from '../SpringPressable';

// Follows the system Reduce Motion setting.
const RESIZE = resizeTransition();

interface Props {
  label: string;
  /** Kept whole even when a long type name has to be cut. */
  detail?: string;
  onPress: () => void;
}

// What today's training does to the targets, in one line; opens the sheet.
export function TrainingChip({ label, detail, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <SpringPressable
      onPress={onPress}
      style={styles.chip}
      layout={RESIZE}
      accessible
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityHint="Opens training for this week"
      onAccessibilityTap={onPress}
    >
      <Feather name="activity" size={TYPE.body} color={colors.ink} />
      <View style={styles.text}>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        {!!detail && <Text style={styles.detail}>· {detail}</Text>}
      </View>
      <Feather name="chevron-down" size={TYPE.small} color={colors.ink} />
    </SpringPressable>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    chip: {
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.s,
      minHeight: HIT,
      maxWidth: '100%',
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.chip,
      // Text is laid out at its final width while the chip springs.
      overflow: 'hidden',
    },
    // Label and detail read as one phrase: a space's width apart.
    text: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, flexShrink: 1 },
    label: { flexShrink: 1, fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink },
    detail: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink },
  });
}
