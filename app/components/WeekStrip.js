import React, { useMemo } from 'react';
import { Text, Pressable, StyleSheet } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, useReducedMotion, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { SPACE, TYPE } from '../theme/layout';
import { DURATION, SPRING } from '../theme/motion';
import { useTransitionMs } from '../hooks/useTransitionMs';
import { localDateString } from '../lib/mealLogs';
import { trainingWeekDates } from '../lib/trainingDay';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SWIPE_THRESHOLD = 50;
const CIRCLE = 40;
// Longer names don't fit a seventh of the width, so their emoji stands in.
const MAX_NAME_LENGTH = 6;
// The swipe's equivalent for VoiceOver.
const WEEK_ACTIONS = [
  { name: 'previousWeek', label: 'Previous week' },
  { name: 'nextWeek', label: 'Next week' },
];

// No press-scale here: the selected circle is the feedback, and scaling would
// make the number and type name harder to read mid-tap.
function DayButton({ date, isToday, isSelected, type, styles, fade, onSelectDate, onChangeWeek }) {
  const typeName = type?.name;
  const shortName = typeName && typeName.length > MAX_NAME_LENGTH ? type.emoji : typeName;
  const strong = isSelected && styles.strong;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onSelectDate(date);
      }}
      style={styles.col}
      accessibilityActions={WEEK_ACTIONS}
      onAccessibilityAction={(e) => onChangeWeek(e.nativeEvent.actionName === 'nextWeek' ? 1 : -1)}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric' })}, ${
        typeName || 'no training set'
      }${isToday ? ', today' : ''}`}
    >
      <Text style={[styles.text, strong]}>{DAY_LETTERS[(date.getDay() + 6) % 7]}</Text>
      <Animated.View
        style={[
          styles.circle,
          !typeName && styles.circleEmpty,
          isToday && styles.circleToday,
          isSelected && styles.circleSelected,
          { transitionProperty: ['backgroundColor', 'borderColor'], transitionDuration: fade },
        ]}
      >
        <Animated.Text
          style={[
            styles.number,
            isSelected && styles.numberSelected,
            { transitionProperty: 'color', transitionDuration: fade },
          ]}
        >
          {date.getDate()}
        </Animated.Text>
      </Animated.View>
      <Text style={[styles.text, strong]} numberOfLines={1}>
        {shortName || '—'}
      </Text>
    </Pressable>
  );
}

// 7 days of one calendar week. Swiping the strip moves a whole week; tapping
// a day selects it. The horizontal Pan uses activeOffsetX/failOffsetY so it
// never fights vertical scrolling.
export function WeekStrip({ weekStart, selectedDate, todayKey, trainingMap, types, onSelectDate, onChangeWeek }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const translateX = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  const fade = useTransitionMs(DURATION.fast);
  const dates = useMemo(() => trainingWeekDates(weekStart), [weekStart]);
  const typeById = useMemo(() => {
    const map = {};
    for (const t of types || []) map[t.id] = t;
    return map;
  }, [types]);

  const changeWeek = (direction) => {
    Haptics.selectionAsync();
    onChangeWeek(direction);
  };

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-10, 10],
    onUpdate: (e) => {
      'worklet';
      if (!reducedMotion) translateX.value = e.translationX;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationX < -SWIPE_THRESHOLD) {
        scheduleOnRN(changeWeek, 1);
      } else if (e.translationX > SWIPE_THRESHOLD) {
        scheduleOnRN(changeWeek, -1);
      }
    },
    onFinalize: () => {
      'worklet';
      translateX.value = withSpring(0, SPRING.snap);
    },
  });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.row, style]}>
        {dates.map((date) => {
          const key = localDateString(date);
          const entry = trainingMap[key];
          const type = entry?.typeId ? typeById[entry.typeId] : null;
          return (
            <DayButton
              key={key}
              date={date}
              isToday={key === todayKey}
              isSelected={key === localDateString(selectedDate)}
              type={type}
              styles={styles}
              fade={fade}
              onSelectDate={onSelectDate}
              onChangeWeek={changeWeek}
            />
          );
        })}
      </Animated.View>
    </GestureDetector>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    row: { flexDirection: 'row' },
    col: { flex: 1, alignItems: 'center', gap: SPACE.s },
    text: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    strong: { fontFamily: FONTS.displayExtraBold, color: colors.ink },
    circle: {
      width: CIRCLE,
      height: CIRCLE,
      borderRadius: CIRCLE / 2,
      borderWidth: 2,
      borderColor: 'transparent',
      backgroundColor: colors.chip,
      alignItems: 'center',
      justifyContent: 'center',
    },
    circleEmpty: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: colors.track },
    circleToday: { borderStyle: 'solid', borderColor: colors.solid },
    circleSelected: { borderStyle: 'solid', borderColor: colors.solid, backgroundColor: colors.solid },
    number: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.small, color: colors.ink },
    numberSelected: { color: colors.onSolid },
  });
}
