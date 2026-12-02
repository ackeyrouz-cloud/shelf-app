import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../theme/layout';
import { InkButton } from './InkButton';

interface Props {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

// A calm note: information and one way forward. Never red, never shaming.
export function SoftNote({ message, actionLabel, onAction }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.card} accessible={!actionLabel} accessibilityRole="text">
      <View style={styles.row}>
        <Feather name="info" size={TYPE.body} color={colors.ink} />
        <Text style={styles.text}>{message}</Text>
      </View>
      {!!actionLabel && !!onAction && <InkButton label={actionLabel} tone="soft" onPress={onAction} />}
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
      backgroundColor: colors.chip,
      alignItems: 'flex-start',
    },
    row: { flexDirection: 'row', gap: SPACE.s, alignItems: 'flex-start' },
    text: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.ink },
  });
}
