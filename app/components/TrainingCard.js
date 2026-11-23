import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { FONTS } from '../theme/fonts';
import { useTheme, useCommonStyles } from '../context/ThemeContext';
import { trainingCarbMultiplier } from '../lib/targets';
import { WeekStrip } from './WeekStrip';
import { ChipRow } from './ChipRow';
import { IntensitySlider } from './IntensitySlider';
import { DiffChip } from './DiffChip';
import { SpringPressable } from './SpringPressable';

// Prominent "Training" card at the top of Profile — a week strip, a type
// chip row, an intensity dial, and a live one-line summary of what that
// combination actually does to today's targets. The calorie ring and
// macro bars below this card aren't touched directly here: they already
// animate off whatever `adjustedTargets` the parent computes from the
// same type/intensity this card is editing, so changing either one here
// is enough to make them move — this card's own job is just the editing
// surface plus the floating "+48g carbs" confirmation.
export function TrainingCard({
  weekStart, selectedDate, todayKey, trainingMap, types,
  selectedTypeId, selectedIntensity, baseTargets,
  onSelectDate, onChangeWeek, onChangeType, onChangeIntensity, onOpenTraining,
}) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const selectedType = useMemo(() => types.find((t) => t.id === selectedTypeId) || null, [types, selectedTypeId]);
  const chipOptions = useMemo(() => types.map((t) => ({ v: t.id, label: `${t.emoji} ${t.name}` })), [types]);

  const multiplier = trainingCarbMultiplier(selectedType, selectedIntensity);
  const adjustedCarbs = baseTargets?.carbsG != null ? Math.round(baseTargets.carbsG * multiplier) : null;

  // The floating "+48g carbs" confirmation — fires on any change to the
  // resolved carb target after the first render, never on mount (nothing
  // "changed" yet at mount, there's nothing to confirm).
  const [diffText, setDiffText] = useState('');
  const previousCarbsRef = useRef(adjustedCarbs);
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      previousCarbsRef.current = adjustedCarbs;
      return;
    }
    if (adjustedCarbs != null && previousCarbsRef.current != null && adjustedCarbs !== previousCarbsRef.current) {
      const delta = adjustedCarbs - previousCarbsRef.current;
      setDiffText(`${delta > 0 ? '+' : ''}${delta}g carbs`);
    }
    previousCarbsRef.current = adjustedCarbs;
  }, [adjustedCarbs]);

  const handleChangeType = (typeId) => {
    const next = selectedTypeId === typeId ? null : typeId;
    onChangeType(next);
  };

  const percent = Math.round((multiplier - 1) * 100);
  const summaryLine = selectedType
    ? `${selectedType.name} day · carbs ${percent >= 0 ? '+' : ''}${percent}%`
    : 'No training set for this day';

  return (
    <View style={common.card}>
      <SpringPressable onPress={onOpenTraining} haptic={null} style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIcon}>
            <Feather name="activity" size={16} color={colors.fat} />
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

      <View style={{ marginTop: 16 }}>
        <ChipRow options={chipOptions} value={selectedTypeId} onChange={handleChangeType} />
      </View>

      <View style={styles.intensityBlock}>
        <View style={{ position: 'relative' }}>
          <IntensitySlider
            value={selectedIntensity}
            onChange={onChangeIntensity}
            disabled={!selectedType}
          />
          <DiffChip text={diffText} style={styles.diffChip} />
        </View>
        {!selectedType && <Text style={styles.intensityHint}>Pick a type above to dial in intensity.</Text>}
      </View>

      <Text style={styles.summaryLine}>{summaryLine}</Text>
    </View>
  );
}

function makeStyles(colors) { return StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIcon: {
    width: 26, height: 26, borderRadius: 9, borderCurve: 'continuous',
    backgroundColor: `${colors.fat}22`, alignItems: 'center', justifyContent: 'center',
  },
  intensityBlock: { marginTop: 16 },
  intensityHint: { fontFamily: FONTS.bodyRegular, fontSize: 11.5, color: colors.inkMuted, marginTop: 8, textAlign: 'center' },
  diffChip: { top: -10, right: 4 },
  summaryLine: { fontFamily: FONTS.bodySemiBold, fontSize: 12.5, color: colors.inkMuted, marginTop: 12, textAlign: 'center' },
}); }
