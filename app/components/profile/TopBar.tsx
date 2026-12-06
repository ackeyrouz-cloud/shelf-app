import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { Icon } from '../Icon';
import { CelebrationBurst } from '../CelebrationBurst';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { SpringPressable } from '../SpringPressable';

interface Props {
  dayLabel: string;
  isToday: boolean;
  streak: number;
  /** Logged days this week, shown when there's no run (never a zero). */
  weekDays: number;
  /** Changes when a milestone is reached: the pill bursts once. */
  celebrateKey?: number;
  onPreviousDay: () => void;
  onNextDay: () => void;
  onOpenSettings: () => void;
}

// ‹ Today › on the left; streak and Settings on the right.
export function TopBar({
  dayLabel,
  isToday,
  streak,
  weekDays,
  celebrateKey = 0,
  onPreviousDay,
  onNextDay,
  onOpenSettings,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // Same haptic as swiping the ring between days.
  const previous = () => {
    Haptics.selectionAsync();
    onPreviousDay();
  };
  const next = () => {
    Haptics.selectionAsync();
    onNextDay();
  };

  // VoiceOver says the new day after a change (not on first appearance).
  const announced = useRef(dayLabel);
  useEffect(() => {
    if (announced.current === dayLabel) return;
    announced.current = dayLabel;
    AccessibilityInfo.announceForAccessibility(dayLabel);
  }, [dayLabel]);

  return (
    <View style={styles.row}>
      <View style={styles.dayPill}>
        <SpringPressable
          onPress={previous}
          haptic={null}
          style={styles.iconButton}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          onAccessibilityTap={previous}
        >
          <Feather name="chevron-left" size={TYPE.body} color={colors.ink} />
        </SpringPressable>
        <Text style={styles.dayLabel}>{dayLabel}</Text>
        <SpringPressable
          onPress={next}
          haptic={null}
          disabled={isToday}
          style={[styles.iconButton, isToday && styles.disabled]}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Next day"
          onAccessibilityTap={isToday ? undefined : next}
        >
          <Feather name="chevron-right" size={TYPE.body} color={colors.ink} />
        </SpringPressable>
      </View>

      <View style={styles.right}>
        {/* A run shows its length; without one, this week's kitchen days.
            Nothing at all rather than a zero, and never a red or warning state. */}
        {streak > 0 ? (
          // The burst skips itself under Reduce Motion.
          <CelebrationBurst pulseKey={celebrateKey} color={colors.primary}>
            <View style={styles.streak} accessible accessibilityLabel={`${streak} kitchen days in a row`}>
              <Icon name="flame" size={TYPE.body} color={colors.accentText} />
              <Text style={styles.streakText}>
                {streak} day{streak === 1 ? '' : 's'}
              </Text>
            </View>
          </CelebrationBurst>
        ) : weekDays > 0 ? (
          <View style={styles.streak} accessible accessibilityLabel={`${weekDays} kitchen days this week`}>
            <Icon name="calendar" size={TYPE.body} color={colors.ink} />
            <Text style={styles.streakText}>
              {weekDays} day{weekDays === 1 ? '' : 's'} this week
            </Text>
          </View>
        ) : null}
        <SpringPressable
          onPress={onOpenSettings}
          style={styles.iconButton}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Settings"
          onAccessibilityTap={onOpenSettings}
        >
          <Feather name="settings" size={22} color={colors.ink} />
        </SpringPressable>
      </View>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    dayPill: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: RADIUS.pill,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    iconButton: { width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
    disabled: { opacity: 0.32 },
    dayLabel: {
      minWidth: 48,
      textAlign: 'center',
      fontFamily: FONTS.displayExtraBold,
      fontSize: TYPE.small,
      color: colors.ink,
    },
    right: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    streak: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.xs,
      minHeight: SPACE.xl,
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    streakText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink },
  });
}
