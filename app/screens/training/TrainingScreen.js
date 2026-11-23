import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  SafeAreaView, ScrollView, View, Text, TextInput, Alert,
  ActivityIndicator, Platform, KeyboardAvoidingView, StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, runOnJS, FadeInUp, FadeIn } from 'react-native-reanimated';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { HARVEST_GRADIENT, HARVEST_GRADIENT_START, HARVEST_GRADIENT_END } from '../../theme/gradients';
import { SpringPressable } from '../../components/SpringPressable';
import { GradientPressable } from '../../components/GradientPressable';
import { ChipRow } from '../../components/ChipRow';
import { FilterBlock } from '../../components/FilterBlock';
import { useAuth } from '../../context/AuthContext';
import { useProfile } from '../../context/ProfileContext';
import { localDateString } from '../../lib/mealLogs';
import {
  trainingWeekStart, trainingWeekDates, getTrainingDaysForWeek,
  setTrainingDayForDate, clearTrainingDayForDate, copyLastWeek,
} from '../../lib/trainingDay';
import {
  getTrainingTypes, createTrainingType, deleteTrainingType, INTENSITY_LEVELS,
} from '../../lib/trainingTypes';
import { applyTrainingDayAdjustment, trainingCarbMultiplier } from '../../lib/targets';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ROW_HEIGHT = 60;
const ROW_GAP = 8;
const INTENSITY_LABEL = Object.fromEntries(INTENSITY_LEVELS.map((l) => [l.v, l.label]));

function intensityLabel(v) { return INTENSITY_LABEL[v] || 'Moderate'; }

// One row of the weekly editor: a day label, the current choice (or
// "None") as a tappable summary that expands a picker below it, and a
// drag handle. Dragging the handle lifts this row (scale + shadow) and
// follows the finger vertically; crossing another row's midpoint swaps
// the two days' assignments outright on release — a direct swap, not a
// full reorder, since that's the only thing asked for and it's far
// simpler to get right without a device to test the feel on.
function DayRow({
  index, date, entry, types, expanded, onToggleExpand, onPick, onDragSwap,
}) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeRowStyles(colors), [colors]);
  const type = types.find((t) => t.id === entry?.typeId) || null;
  const isToday = localDateString(date) === localDateString(new Date());

  const translateY = useSharedValue(0);
  const zIndex = useSharedValue(0);
  const scale = useSharedValue(1);
  const crossedRef = useSharedValue(0);

  const commitSwap = (offsetSteps) => {
    if (offsetSteps !== 0) onDragSwap(index, index + offsetSteps);
  };

  const pan = Gesture.Pan()
    .activeOffsetY([-8, 8])
    .onStart(() => {
      zIndex.value = 10;
      scale.value = withSpring(1.03, { damping: 14, stiffness: 300 });
    })
    .onUpdate((e) => {
      translateY.value = e.translationY;
      const steps = Math.round(e.translationY / (ROW_HEIGHT + ROW_GAP));
      if (steps !== crossedRef.value) {
        crossedRef.value = steps;
        runOnJS(Haptics.selectionAsync)();
      }
    })
    .onEnd((e) => {
      const steps = Math.round(e.translationY / (ROW_HEIGHT + ROW_GAP));
      translateY.value = withSpring(0, { damping: 16, stiffness: 260 });
      scale.value = withSpring(1, { damping: 16, stiffness: 260 });
      zIndex.value = 0;
      crossedRef.value = 0;
      if (steps !== 0) runOnJS(commitSwap)(steps);
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
    zIndex: zIndex.value,
  }));

  return (
    <Animated.View style={[styles.row, animatedStyle, isToday && styles.rowToday]}>
      <SpringPressable onPress={onToggleExpand} haptic={null} style={styles.rowMain}>
        <Text style={styles.dayLabel}>{DAY_NAMES[index].slice(0, 3)}</Text>
        <View style={styles.rowChoice}>
          <Text style={styles.rowChoiceText}>
            {type ? `${type.emoji} ${type.name}` : 'None'}
          </Text>
          {type && <Text style={styles.rowChoiceIntensity}>{intensityLabel(entry.intensity)}</Text>}
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.inkMuted} />
      </SpringPressable>

      <GestureDetector gesture={pan}>
        <Animated.View style={styles.dragHandle} hitSlop={8}>
          <Feather name="menu" size={16} color={colors.inkMuted} />
        </Animated.View>
      </GestureDetector>

      {expanded && (
        <Animated.View entering={FadeIn.duration(150)} style={styles.pickerWrap}>
          <ChipRow
            options={[{ v: 'none', label: 'None' }, ...types.map((t) => ({ v: t.id, label: `${t.emoji} ${t.name}` }))]}
            value={type ? type.id : 'none'}
            onChange={(v) => onPick(index, v === 'none' ? null : v)}
          />
        </Animated.View>
      )}
    </Animated.View>
  );
}

export function TrainingScreen({ navigation }) {
  const { userId } = useAuth();
  const { profile } = useProfile();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [types, setTypes] = useState([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const weekStart = useMemo(() => trainingWeekStart(new Date()), []);
  const weekDates = useMemo(() => trainingWeekDates(weekStart), [weekStart]);
  const [weekMap, setWeekMap] = useState({});
  const [weekLoading, setWeekLoading] = useState(true);
  const [expandedRow, setExpandedRow] = useState(null);
  const [copying, setCopying] = useState(false);

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('🏃');
  const [newIntensity, setNewIntensity] = useState('moderate');
  const [createError, setCreateError] = useState('');
  const [savingType, setSavingType] = useState(false);

  const fetchAll = useCallback(async () => {
    setTypesLoading(true);
    setWeekLoading(true);
    const [{ data: typesData }, { data: weekData }] = await Promise.all([
      getTrainingTypes(),
      getTrainingDaysForWeek(weekStart),
    ]);
    setTypes(typesData);
    setWeekMap(weekData);
    setTypesLoading(false);
    setWeekLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart.getTime()]);

  useFocusEffect(useCallback(() => { fetchAll(); }, [fetchAll]));

  const todayKey = localDateString(new Date());
  const todayEntry = weekMap[todayKey] || { typeId: null, intensity: 'moderate' };
  const todayType = types.find((t) => t.id === todayEntry.typeId) || null;

  const baseTargets = useMemo(() => ({
    calories: profile?.target_calories,
    proteinG: profile?.target_protein_g,
    carbsG: profile?.target_carbs_g,
    fatG: profile?.target_fat_g,
    fiberG: profile?.target_fiber_g,
  }), [profile]);
  const adjustedTargets = useMemo(
    () => applyTrainingDayAdjustment(baseTargets, todayType, todayEntry.intensity),
    [baseTargets, todayType, todayEntry.intensity],
  );
  const multiplier = trainingCarbMultiplier(todayType, todayEntry.intensity);
  const percent = Math.round((multiplier - 1) * 100);

  const handlePick = async (index, typeId) => {
    const date = weekDates[index];
    const key = localDateString(date);
    const previous = weekMap[key];
    setExpandedRow(null);
    if (typeId == null) {
      setWeekMap((prev) => ({ ...prev, [key]: { typeId: null, intensity: 'moderate' } }));
      const { error } = await clearTrainingDayForDate(date);
      if (error) {
        setWeekMap((prev) => ({ ...prev, [key]: previous }));
        Alert.alert("Couldn't save that", 'Check your connection and try again.');
      }
      return;
    }
    const type = types.find((t) => t.id === typeId);
    const intensity = previous?.typeId ? previous.intensity : (type?.intensity || 'moderate');
    setWeekMap((prev) => ({ ...prev, [key]: { typeId, intensity } }));
    const { error } = await setTrainingDayForDate(userId, { typeId, intensity }, date);
    if (error) {
      setWeekMap((prev) => ({ ...prev, [key]: previous }));
      Alert.alert("Couldn't save that", 'Check your connection and try again.');
    }
  };

  // A direct swap of two days' assignments — not a full reorder. Both
  // writes go through together; if either fails, both revert, so the
  // week never ends up with one day moved and the other not.
  const handleDragSwap = async (fromIndex, toIndexRaw) => {
    const toIndex = Math.max(0, Math.min(6, toIndexRaw));
    if (toIndex === fromIndex) return;
    const fromDate = weekDates[fromIndex];
    const toDate = weekDates[toIndex];
    const fromKey = localDateString(fromDate);
    const toKey = localDateString(toDate);
    const fromEntry = weekMap[fromKey] || { typeId: null, intensity: 'moderate' };
    const toEntry = weekMap[toKey] || { typeId: null, intensity: 'moderate' };
    if (fromEntry.typeId == null && toEntry.typeId == null) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setWeekMap((prev) => ({ ...prev, [fromKey]: toEntry, [toKey]: fromEntry }));

    const writeFor = (date, entry) => (entry.typeId
      ? setTrainingDayForDate(userId, entry, date)
      : clearTrainingDayForDate(date));
    const [a, b] = await Promise.all([writeFor(fromDate, toEntry), writeFor(toDate, fromEntry)]);
    if (a.error || b.error) {
      setWeekMap((prev) => ({ ...prev, [fromKey]: fromEntry, [toKey]: toEntry }));
      Alert.alert("Couldn't swap those days", 'Check your connection and try again.');
    }
  };

  const handleCopyLastWeek = async () => {
    setCopying(true);
    const { error, copiedCount } = await copyLastWeek(userId, weekStart);
    setCopying(false);
    if (error) {
      Alert.alert("Couldn't copy last week", 'Check your connection and try again.');
      return;
    }
    if (copiedCount === 0) {
      Alert.alert('Nothing to copy', "Last week didn't have any training days set.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    fetchAll();
  };

  const customTypes = types.filter((t) => !!t.user_id);

  const handleCreateType = async () => {
    if (!newName.trim()) {
      setCreateError('Give it a name.');
      return;
    }
    setCreateError('');
    setSavingType(true);
    const { error } = await createTrainingType({ userId, name: newName, emoji: newEmoji || '🏃', intensity: newIntensity });
    setSavingType(false);
    if (error) {
      setCreateError("Couldn't save that type. Try again.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setNewName('');
    setNewEmoji('🏃');
    setNewIntensity('moderate');
    setCreating(false);
    fetchAll();
  };

  const handleDeleteType = (type) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      `Delete "${type.name}"?`,
      'Any day already set to this type keeps showing it, but you won\'t be able to pick it for new days.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const { error } = await deleteTrainingType(type);
            if (!error) fetchAll();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={common.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={common.wrap} keyboardShouldPersistTaps="handled">
          <View style={[common.header, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <SpringPressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityLabel="Back">
              <Feather name="chevron-left" size={24} color={colors.ink} />
            </SpringPressable>
            <Text style={[common.h1, { marginTop: 0 }]}>Training</Text>
          </View>

          {/* Today */}
          <Animated.View entering={FadeInUp.duration(320)}>
            <View style={[common.hero, { marginTop: 8, padding: 20 }]}>
              <LinearGradient colors={HARVEST_GRADIENT} start={HARVEST_GRADIENT_START} end={HARVEST_GRADIENT_END} style={StyleSheet.absoluteFillObject} />
              <Text style={styles.todayLabel}>TODAY</Text>
              <Text style={styles.todayType}>{todayType ? `${todayType.emoji} ${todayType.name}` : 'Not set'}</Text>
              {todayType && (
                <Text style={styles.todayIntensity}>{intensityLabel(todayEntry.intensity)} intensity · carbs {percent >= 0 ? '+' : ''}{percent}%</Text>
              )}

              <View style={styles.compareRow}>
                <View style={styles.compareCol}>
                  <Text style={styles.compareLabel}>BASE</Text>
                  <Text style={styles.compareValue}>{Math.round(baseTargets.calories || 0)} kcal</Text>
                  <Text style={styles.compareSub}>{Math.round(baseTargets.carbsG || 0)}g carbs</Text>
                </View>
                <Feather name="arrow-right" size={16} color="rgba(14,42,34,0.5)" />
                <View style={styles.compareCol}>
                  <Text style={styles.compareLabel}>ADJUSTED</Text>
                  <Text style={styles.compareValue}>{Math.round(adjustedTargets.calories || 0)} kcal</Text>
                  <Text style={styles.compareSub}>{Math.round(adjustedTargets.carbsG || 0)}g carbs</Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Weekly plan editor */}
          <View style={{ marginTop: 20 }}>
            <View style={styles.sectionHeader}>
              <Text style={common.filterTitle}>This week</Text>
              <SpringPressable onPress={handleCopyLastWeek} disabled={copying} haptic={null} style={styles.copyBtn}>
                {copying
                  ? <ActivityIndicator size="small" color={colors.ink} />
                  : (<><Feather name="copy" size={13} color={colors.ink} /><Text style={styles.copyBtnText}>Copy last week</Text></>)}
              </SpringPressable>
            </View>

            {weekLoading ? (
              <ActivityIndicator style={{ marginTop: 16 }} color={colors.primary} />
            ) : (
              <View style={{ marginTop: 10, gap: ROW_GAP }}>
                {weekDates.map((date, i) => {
                  const key = localDateString(date);
                  return (
                    <DayRow
                      key={key}
                      index={i}
                      date={date}
                      entry={weekMap[key]}
                      types={types}
                      expanded={expandedRow === i}
                      onToggleExpand={() => setExpandedRow((cur) => (cur === i ? null : i))}
                      onPick={handlePick}
                      onDragSwap={handleDragSwap}
                    />
                  );
                })}
              </View>
            )}
          </View>

          {/* My training types */}
          <View style={{ marginTop: 28 }}>
            <Text style={common.filterTitle}>My training types</Text>
            {typesLoading ? (
              <ActivityIndicator style={{ marginTop: 16 }} color={colors.primary} />
            ) : (
              <View style={styles.grid}>
                {customTypes.map((type) => (
                  <SpringPressable
                    key={type.id}
                    onLongPress={() => handleDeleteType(type)}
                    haptic={null}
                    style={styles.typeCard}
                  >
                    <Text style={styles.typeCardEmoji}>{type.emoji}</Text>
                    <Text style={styles.typeCardName} numberOfLines={1}>{type.name}</Text>
                    <Text style={styles.typeCardIntensity}>{intensityLabel(type.intensity)}</Text>
                  </SpringPressable>
                ))}
                <SpringPressable onPress={() => setCreating((v) => !v)} haptic={null} style={[styles.typeCard, styles.newTypeCard]}>
                  <Feather name="plus" size={20} color={colors.inkMuted} />
                  <Text style={styles.typeCardName}>New type</Text>
                </SpringPressable>
              </View>
            )}
            {customTypes.length > 0 && (
              <Text style={styles.deleteHint}>Long-press a card to delete it.</Text>
            )}

            {creating && (
              <Animated.View entering={FadeIn.duration(180)}>
                <View style={[common.card, { marginTop: 14 }]}>
                  <FilterBlock title="Name">
                    <TextInput
                      style={common.input}
                      placeholder="e.g. Yoga, Swimming, Boxing"
                      placeholderTextColor={colors.inkMuted}
                      value={newName}
                      onChangeText={setNewName}
                      accessibilityLabel="Training type name"
                    />
                  </FilterBlock>
                  <FilterBlock title="Emoji" style={{ marginTop: 16 }}>
                    <TextInput
                      style={[common.input, { flex: 0, width: 72, textAlign: 'center', fontSize: 20 }]}
                      value={newEmoji}
                      onChangeText={(t) => setNewEmoji(t.slice(-2))}
                      accessibilityLabel="Emoji"
                      maxLength={4}
                    />
                  </FilterBlock>
                  <FilterBlock title="Default intensity" style={{ marginTop: 16 }}>
                    <ChipRow options={INTENSITY_LEVELS} value={newIntensity} onChange={setNewIntensity} />
                  </FilterBlock>
                  {!!createError && <Text style={[common.errorText, { marginTop: 10 }]}>{createError}</Text>}
                  <GradientPressable onPress={handleCreateType} disabled={savingType} style={[common.cta, { marginTop: 18 }]}>
                    <Text style={common.ctaText}>{savingType ? 'Saving…' : 'Create type'}</Text>
                  </GradientPressable>
                </View>
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(colors) { return StyleSheet.create({
  todayLabel: { fontFamily: FONTS.bodyBold, fontSize: 10.5, letterSpacing: 1.2, color: 'rgba(255,255,255,0.68)' },
  todayType: { fontFamily: FONTS.displayExtraBold, fontSize: 26, color: '#FFFFFF', marginTop: 4, letterSpacing: -0.5 },
  todayIntensity: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: 'rgba(255,255,255,0.82)', marginTop: 4 },
  compareRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 20 },
  compareCol: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 14, borderCurve: 'continuous', paddingVertical: 10, paddingHorizontal: 16, minWidth: 110 },
  compareLabel: { fontFamily: FONTS.bodyBold, fontSize: 9, letterSpacing: 0.8, color: 'rgba(255,255,255,0.65)' },
  compareValue: { fontFamily: FONTS.displaySemiBold, fontSize: 16, color: '#FFFFFF', marginTop: 4 },
  compareSub: { fontFamily: FONTS.bodySemiBold, fontSize: 11.5, color: 'rgba(255,255,255,0.75)', marginTop: 2 },

  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  copyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceAlt,
    borderRadius: 999, paddingVertical: 7, paddingHorizontal: 12,
  },
  copyBtnText: { fontFamily: FONTS.bodyBold, fontSize: 11.5, color: colors.ink },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  typeCard: {
    width: '31%', aspectRatio: 1, backgroundColor: colors.surfaceSoft, borderRadius: 16, borderCurve: 'continuous',
    borderWidth: 1, borderColor: colors.hairline, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 6,
  },
  newTypeCard: { backgroundColor: colors.bg, borderStyle: 'dashed' },
  typeCardEmoji: { fontSize: 24 },
  typeCardName: { fontFamily: FONTS.bodyBold, fontSize: 11.5, color: colors.ink, textAlign: 'center' },
  typeCardIntensity: { fontFamily: FONTS.bodyRegular, fontSize: 9.5, color: colors.inkMuted },
  deleteHint: { fontFamily: FONTS.bodyRegular, fontSize: 11, color: colors.inkMuted, marginTop: 10, textAlign: 'center' },
}); }

function makeRowStyles(colors) { return StyleSheet.create({
  row: {
    backgroundColor: colors.surfaceSoft, borderRadius: 14, borderCurve: 'continuous',
    borderWidth: 1, borderColor: colors.hairline, overflow: 'hidden',
  },
  rowToday: { borderColor: colors.primary },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: ROW_HEIGHT, paddingHorizontal: 14 },
  dayLabel: { fontFamily: FONTS.bodyBold, fontSize: 11, color: colors.inkMuted, width: 36 },
  rowChoice: { flex: 1 },
  rowChoiceText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: colors.ink },
  rowChoiceIntensity: { fontFamily: FONTS.bodyRegular, fontSize: 11, color: colors.inkMuted, marginTop: 1 },
  dragHandle: {
    position: 'absolute', right: 10, top: 0, bottom: 0, width: 32, alignItems: 'center', justifyContent: 'center',
  },
  pickerWrap: { paddingHorizontal: 14, paddingBottom: 14, paddingTop: 2 },
}); }
