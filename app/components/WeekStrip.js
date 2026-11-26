import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, runOnJS } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HARVEST_GRADIENT, HARVEST_GRADIENT_START, HARVEST_GRADIENT_END } from '../theme/gradients';
import { localDateString } from '../lib/mealLogs';
import { trainingWeekDates } from '../lib/trainingDay';

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const SWIPE_THRESHOLD = 50;
const SPRING = { damping: 18, stiffness: 260, mass: 0.7 };

// A tiny wrapper so each bubble is independently tappable without a
// spring-scale press effect (SpringPressable's scale would conflict with
// reading the strip's own emoji/number at a glance — the "press
// feedback" here is the selection ring, not a scale animation).
function DayButton({ date, isToday, isSelected, emoji, colors, onSelectDate }) {
  const styles = useMemo(() => makeBubbleStyles(colors), [colors]);
  const dayNum = date.getDate();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onSelectDate(date);
      }}
      hitSlop={4}
      style={styles.col}
    >
      <Text style={styles.letter}>{DAY_LETTERS[(date.getDay() + 6) % 7]}</Text>
      <View style={[styles.bubbleOuter, isSelected && !isToday && styles.bubbleSelected]}>
        {isToday ? (
          <View style={styles.ringWrap}>
            <LinearGradient
              colors={HARVEST_GRADIENT}
              start={HARVEST_GRADIENT_START}
              end={HARVEST_GRADIENT_END}
              style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.bubbleInner}>
              <Text style={styles.bubbleGlyph}>{emoji || dayNum}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.bubbleInner}>
            <Text style={[styles.bubbleGlyph, !emoji && styles.bubbleGlyphMuted]}>{emoji || dayNum}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

// 7 day bubbles for one calendar week — today gets the harvest-gradient
// ring, any day with a type set shows that type's emoji instead of its
// date number. Swiping the strip left/right moves a whole week at a
// time; tapping any bubble (past or future, within the shown week)
// selects it. The horizontal Pan uses the same activeOffsetX/failOffsetY
// shape as RecipeCard's swipe so it never fights the screen's own
// vertical scroll.
export function WeekStrip({ weekStart, selectedDate, todayKey, trainingMap, types, onSelectDate, onChangeWeek }) {
  const { colors } = useTheme();
  const translateX = useSharedValue(0);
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

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      translateX.value = e.translationX;
    })
    .onEnd((e) => {
      if (e.translationX < -SWIPE_THRESHOLD) {
        runOnJS(changeWeek)(1);
      } else if (e.translationX > SWIPE_THRESHOLD) {
        runOnJS(changeWeek)(-1);
      }
      translateX.value = withSpring(0, SPRING);
    });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ flexDirection: 'row', justifyContent: 'space-between' }, style]}>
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
              emoji={type?.emoji}
              colors={colors}
              onSelectDate={onSelectDate}
            />
          );
        })}
      </Animated.View>
    </GestureDetector>
  );
}

function makeBubbleStyles(colors) {
  return StyleSheet.create({
    col: { alignItems: 'center', gap: 6, width: 38 },
    letter: { fontFamily: FONTS.bodyBold, fontSize: 10, color: colors.inkMuted, letterSpacing: 0.4 },
    bubbleOuter: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    bubbleSelected: { borderWidth: 2, borderColor: colors.primary, borderRadius: 18 },
    ringWrap: {
      width: 36,
      height: 36,
      borderRadius: 18,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: HARVEST_GRADIENT[0], // fallback if the gradient layer fails to paint
    },
    bubbleInner: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
      margin: 3,
    },
    bubbleGlyph: { fontFamily: FONTS.bodyBold, fontSize: 13, color: colors.ink },
    bubbleGlyphMuted: { color: colors.inkMuted, fontFamily: FONTS.bodySemiBold },
  });
}
