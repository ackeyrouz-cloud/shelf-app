import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../../theme/layout';
import { InkButton } from '../InkButton';

// A calm question, not an error: the calorie estimate looks high for these
// stats, which usually means the activity level was set higher than a
// typical week. No red, no alarm; one link to fix it.
export function TargetsNotice({ onCheckActivity }: { onCheckActivity: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.row}>
        <Feather name="info" size={TYPE.body} color={colors.ink} />
        <Text style={styles.text}>This looks high for your stats. Check your activity level.</Text>
      </View>
      <InkButton label="Check activity level" tone="soft" onPress={onCheckActivity} />
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      gap: SPACE.s,
      padding: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
      alignItems: 'flex-start',
    },
    row: { flexDirection: 'row', gap: SPACE.s, alignItems: 'flex-start' },
    text: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.ink },
  });
}
