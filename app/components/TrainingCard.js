import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme, useCommonStyles } from '../context/ThemeContext';
import { applyTrainingDayAdjustment, trainingCarbMultiplier } from '../lib/targets';
import { localDateString } from '../lib/mealLogs';
import { WeekStrip } from './WeekStrip';
import { GradientPressable } from './GradientPressable';
import { IntensitySlider } from './IntensitySlider';
import { DiffChip } from './DiffChip';
import { SpringPressable } from './SpringPressable';
import { BottomSheet } from './BottomSheet';
import { TrainingTypeForm } from './TrainingTypeForm';
import { createTrainingType, describeTrainingTypeError } from '../lib/trainingTypes';

// Prominent "Training" card at the top of Profile — a week strip, a type
// row, an intensity dial, and a live one-line summary of what that
// combination actually does to today's targets. The calorie ring and
// macro bars below this card aren't touched directly here: they already
// animate off whatever `adjustedTargets` the parent computes from the
// same type/intensity this card is editing, so changing either one here
// is enough to make them move — this card's own job is just the editing
// surface plus the floating "+48g carbs" confirmation.
export function TrainingCard({
  weekStart,
  selectedDate,
  todayKey,
  trainingMap,
  types,
  selectedTypeId,
  selectedIntensity,
  baseTargets,
  userId,
  onSelectDate,
  onChangeWeek,
  onChangeType,
  onChangeIntensity,
  onOpenTraining,
  onOpenAIBuilder,
  onTypeCreated,
}) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const selectedType = useMemo(() => types.find((t) => t.id === selectedTypeId) || null, [types, selectedTypeId]);

  // Every type — built-in and custom, never a subset — with whichever
  // ones already appear somewhere in this week's plan moved to the
  // front, so the types someone actually uses are the first thing they
  // see rather than always scrolling past Rest/Push/Pull/Legs/Cardio
  // first.
  const orderedTypes = useMemo(() => {
    const usedIds = new Set(
      Object.values(trainingMap || {})
        .map((e) => e?.typeId)
        .filter(Boolean),
    );
    const used = types.filter((t) => usedIds.has(t.id));
    const rest = types.filter((t) => !usedIds.has(t.id));
    return [...used, ...rest];
  }, [types, trainingMap]);

  const multiplier = trainingCarbMultiplier(selectedType, selectedIntensity);
  const adjusted = useMemo(
    () => applyTrainingDayAdjustment(baseTargets, selectedType, selectedIntensity),
    [baseTargets, selectedType, selectedIntensity],
  );
  const adjustedCarbs = adjusted?.carbsG ?? null;

  // The floating "+48g carbs" confirmation — fires only when the carbs
  // value actually changes for a day the user is actively editing, never
  // on mount and never just because the week strip moved to a different
  // day (that's a navigation, not an edit — comparing a new day's number
  // against whatever the previous day happened to show produced exactly
  // the contradictory "-57g" bubble next to a correct "+15%" line this
  // was built to fix). Switching days resyncs silently; only a same-day
  // type/intensity change shows the bubble.
  const [diffText, setDiffText] = useState('');
  const previousCarbsRef = useRef(adjustedCarbs);
  const previousDayKeyRef = useRef(localDateString(selectedDate));
  useEffect(() => {
    const dayKey = localDateString(selectedDate);
    if (dayKey !== previousDayKeyRef.current) {
      previousDayKeyRef.current = dayKey;
      previousCarbsRef.current = adjustedCarbs;
      return;
    }
    if (adjustedCarbs != null && previousCarbsRef.current != null && adjustedCarbs !== previousCarbsRef.current) {
      const delta = adjustedCarbs - previousCarbsRef.current;
      setDiffText(`${delta > 0 ? '+' : ''}${delta}g carbs`);
    }
    previousCarbsRef.current = adjustedCarbs;
  }, [adjustedCarbs, selectedDate]);

  const handleChangeType = (typeId) => {
    const next = selectedTypeId === typeId ? null : typeId;
    onChangeType(next);
  };

  const handleCreate = async ({ name, emoji, intensity }) => {
    setCreateError('');
    setCreating(true);
    const { data, error } = await createTrainingType({ userId, name, emoji, intensity });
    setCreating(false);
    if (error) {
      setCreateError(describeTrainingTypeError(error, name));
      return;
    }
    onTypeCreated?.(data);
    setCreatingOpen(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    handleChangeType(data.id);
  };

  // Single source of truth for the carb-effect percentage: the same
  // applyTrainingDayAdjustment used for the calorie ring and macro bars
  // below this card, never a second inline formula that could drift.
  const percent = Math.round((multiplier - 1) * 100);
  const summaryLine = selectedType
    ? `${selectedType.name} day · carbs ${percent >= 0 ? '+' : ''}${percent}%`
    : 'No training set for this day';

  return (
    <View style={common.card}>
      <SpringPressable onPress={onOpenTraining} haptic={null} style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIcon}>
            <Feather name="activity" size={16} color={colors.primary} />
          </View>
          <Text style={common.eyebrow}>TRAINING</Text>
        </View>
        <Feather name="chevron-right" size={18} color={colors.inkMuted} />
      </SpringPressable>

      <View style={{ marginTop: 14 }}>
        <WeekStrip
          weekStart={weekStart}
          selectedDate={selectedDate}
          todayKey={todayKey}
          trainingMap={trainingMap}
          types={types}
          onSelectDate={onSelectDate}
          onChangeWeek={onChangeWeek}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: 16 }}
        contentContainerStyle={styles.typeRow}
      >
        {orderedTypes.map((type) => {
          const active = selectedTypeId === type.id;
          const label = `${type.emoji} ${type.name}`;
          return active ? (
            <GradientPressable
              key={type.id}
              onPress={() => handleChangeType(type.id)}
              style={common.chip}
              accessibilityState={{ selected: true }}
              accessibilityLabel={label}
            >
              <Text style={[common.chipText, { color: colors.onGradient }]}>{label}</Text>
            </GradientPressable>
          ) : (
            <SpringPressable
              key={type.id}
              onPress={() => handleChangeType(type.id)}
              style={[common.chip, styles.inactiveChip]}
              accessibilityRole="button"
              accessibilityState={{ selected: false }}
              accessibilityLabel={label}
            >
              <Text style={[common.chipText, { color: colors.inkSecondary }]}>{label}</Text>
            </SpringPressable>
          );
        })}
        <SpringPressable
          onPress={() => setCreatingOpen(true)}
          haptic={null}
          style={[common.chip, styles.actionChip]}
          accessibilityLabel="New custom training type"
        >
          <Text style={[common.chipText, { color: colors.inkMuted }]}>+ Custom</Text>
        </SpringPressable>
        <SpringPressable
          onPress={onOpenAIBuilder}
          haptic={null}
          style={[common.chip, styles.actionChip]}
          accessibilityLabel="Build my training week with AI"
        >
          <Text style={[common.chipText, { color: colors.inkMuted }]}>✨ Build with AI</Text>
        </SpringPressable>
      </ScrollView>

      <View style={styles.intensityBlock}>
        <View style={{ position: 'relative' }}>
          <IntensitySlider value={selectedIntensity} onChange={onChangeIntensity} disabled={!selectedType} />
          <DiffChip text={diffText} style={styles.diffChip} />
        </View>
        {!selectedType && <Text style={styles.intensityHint}>Pick a type above to dial in intensity.</Text>}
      </View>

      <Text style={styles.summaryLine}>{summaryLine}</Text>

      <BottomSheet visible={creatingOpen} onClose={() => setCreatingOpen(false)}>
        <Text style={styles.sheetTitle}>New training type</Text>
        <TrainingTypeForm onSubmit={handleCreate} submitting={creating} error={createError} />
      </BottomSheet>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headerIcon: {
      width: 26,
      height: 26,
      borderRadius: 9,
      borderCurve: 'continuous',
      backgroundColor: `${colors.primary}22`,
      alignItems: 'center',
      justifyContent: 'center',
    },
    typeRow: { flexDirection: 'row', gap: 8, paddingRight: 4 },
    inactiveChip: { backgroundColor: colors.bg, borderWidth: 1.5, borderColor: colors.hairline },
    actionChip: {
      backgroundColor: 'transparent',
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: colors.hairline,
    },
    intensityBlock: { marginTop: 16 },
    intensityHint: {
      fontFamily: FONTS.bodyRegular,
      fontSize: 11.5,
      color: colors.inkMuted,
      marginTop: 8,
      textAlign: 'center',
    },
    diffChip: { top: -10, right: 4 },
    summaryLine: {
      fontFamily: FONTS.bodySemiBold,
      fontSize: 12.5,
      color: colors.inkMuted,
      marginTop: 12,
      textAlign: 'center',
    },
    sheetTitle: {
      fontFamily: FONTS.displayExtraBold,
      fontSize: 19,
      letterSpacing: -0.3,
      marginBottom: 12,
      color: colors.ink,
    },
  });
}
