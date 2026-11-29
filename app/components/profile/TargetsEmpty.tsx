import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { RADIUS, RING_SIZE, SPACE, TYPE, HIT_LARGE } from '../../theme/layout';
import { GradientPressable } from '../GradientPressable';
import { RING_INSET, RING_TRACK_STROKE } from '../SkiaCalorieRing';

// Shown in the ring's place when no targets are saved yet: the empty ring
// itself, with the one step that fills it. "Set targets" is the screen's
// gradient element in this state, since the ring has nothing to show.
export function TargetsEmpty({ onSetTargets }: { onSetTargets: () => void }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.wrap}>
      <View style={styles.ring}>
        <View style={styles.track} pointerEvents="none" />
        <Text style={styles.title} accessibilityRole="header">
          No targets yet
        </Text>
        <GradientPressable onPress={onSetTargets} style={styles.button} accessibilityLabel="Set targets">
          <Text style={styles.buttonText}>Set targets</Text>
        </GradientPressable>
      </View>
      <Text style={styles.note}>
        A few questions and Shelf works out your calories and macros, then tracks them here.
      </Text>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { alignItems: 'center', gap: SPACE.l },
    ring: { width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center', gap: SPACE.m },
    track: {
      position: 'absolute',
      top: RING_INSET - RING_TRACK_STROKE / 2,
      left: RING_INSET - RING_TRACK_STROKE / 2,
      right: RING_INSET - RING_TRACK_STROKE / 2,
      bottom: RING_INSET - RING_TRACK_STROKE / 2,
      borderRadius: RADIUS.pill,
      borderWidth: RING_TRACK_STROKE,
      borderColor: colors.track,
    },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    button: { minHeight: HIT_LARGE, paddingHorizontal: SPACE.l, alignItems: 'center', justifyContent: 'center' },
    buttonText: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.onGradient },
    note: { fontFamily: FONTS.bodyRegular, fontSize: TYPE.small, color: colors.inkMuted, textAlign: 'center' },
  });
}
