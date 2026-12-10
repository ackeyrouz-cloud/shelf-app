import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../../theme/layout';
import { DURATION } from '../../theme/motion';
import { MILESTONE_NOTE } from '../../lib/milestones';
import { Icon } from '../Icon';
import { SpringPressable } from '../SpringPressable';

// Layout animations follow the system Reduce Motion setting by default: the
// note then simply appears and disappears, no slide.
const IN = FadeInDown.duration(DURATION.enter);
const OUT = FadeOut.duration(DURATION.base);

interface Props {
  milestone: number;
  onDone: () => void;
}

// A short, warm note when a run reaches a milestone. Closes itself; a tap
// closes it sooner. It never asks for anything.
export function MilestoneNote({ milestone, onDone }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // The latest onDone, so a parent re-render never restarts the hold.
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const timer = setTimeout(() => onDoneRef.current(), DURATION.noteHold);
    return () => clearTimeout(timer);
  }, [milestone]);

  return (
    <Animated.View entering={IN} exiting={OUT}>
      <SpringPressable
        onPress={onDone}
        haptic={null}
        style={styles.note}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${MILESTONE_NOTE[milestone]} Tap to close.`}
        onAccessibilityTap={onDone}
      >
        <Icon name="flame" size={TYPE.body} color={colors.accentText} />
        <Text style={styles.text}>{MILESTONE_NOTE[milestone]}</Text>
      </SpringPressable>
    </Animated.View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    note: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.s,
      minHeight: SPACE.xl + SPACE.m,
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.card,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    text: { flex: 1, fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
  });
}
