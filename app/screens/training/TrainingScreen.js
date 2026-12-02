import React, { useCallback, useMemo, useRef, useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { KeyboardAvoider } from '../../components/KeyboardAvoider';
import Feather from '@expo/vector-icons/Feather';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, FadeInUp } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { HERO_GRADIENT, HERO_GRADIENT_START, HERO_GRADIENT_END } from '../../theme/gradients';
import { SpringPressable } from '../../components/SpringPressable';
import { Toast } from '../../components/Toast';
import { QuickSetupSheet } from '../../components/QuickSetupSheet';
import { TrainingTypePickerSheet } from '../../components/TrainingTypePickerSheet';
import { TrainingTypeForm } from '../../components/TrainingTypeForm';
import { useAuth } from '../../context/AuthContext';
import { useProfile } from '../../context/ProfileContext';
import { localDateString } from '../../lib/mealLogs';
import {
  trainingWeekStart,
  trainingWeekDates,
  getTrainingDaysForWeek,
  setTrainingDayForDate,
  clearTrainingDayForDate,
  copyLastWeek,
  describeTrainingDayError,
} from '../../lib/trainingDay';
import {
  getTrainingTypes,
  createTrainingType,
  deleteTrainingType,
  describeTrainingTypeError,
  INTENSITY_LEVELS,
  nextIntensity,
} from '../../lib/trainingTypes';
import { buildPresetPlan } from '../../lib/trainingPresets';
import { applyTrainingDayAdjustment, trainingCarbPercent, formatCarbPercent } from '../../lib/targets';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ROW_HEIGHT = 56;
const ROW_GAP = 8;
const INTENSITY_LABEL = Object.fromEntries(INTENSITY_LEVELS.map((l) => [l.v, l.label]));
function intensityLabel(v) {
  return INTENSITY_LABEL[v] || 'Moderate';
}

function addDays(date, delta) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

// One compact ~56px row: day, choice (emoji + name, or a muted "Rest /
// not planned" with a small +), an intensity pill when something's set,
// and a drag handle. Tapping anywhere but the handle opens the shared
// picker sheet for this day; dragging the handle lifts the row and
// swaps it directly with whichever row the drag ends over (not a full
// reorder — a direct swap of two days, computed from translationY
// against the fixed row height).
function DayRow({ index, date, entry, types, onOpenPicker, onDragSwap }) {
  const { colors } = useTheme();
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

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onActivate: () => {
      'worklet';
      zIndex.value = 10;
      scale.value = withSpring(1.03, { damping: 14, stiffness: 300 });
    },
    onUpdate: (e) => {
      'worklet';
      translateY.value = e.translationY;
      const steps = Math.round(e.translationY / (ROW_HEIGHT + ROW_GAP));
      if (steps !== crossedRef.value) {
        crossedRef.value = steps;
        scheduleOnRN(Haptics.selectionAsync);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      const steps = Math.round(e.translationY / (ROW_HEIGHT + ROW_GAP));
      translateY.value = withSpring(0, { damping: 16, stiffness: 260 });
      scale.value = withSpring(1, { damping: 16, stiffness: 260 });
      zIndex.value = 0;
      crossedRef.value = 0;
      if (steps !== 0) scheduleOnRN(commitSwap, steps);
    },
  });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
    zIndex: zIndex.value,
  }));

  return (
    <Animated.View style={[styles.row, animatedStyle, isToday && styles.rowToday]}>
      <SpringPressable onPress={() => onOpenPicker(index)} haptic={null} style={styles.rowMain}>
        <Text style={styles.dayLabel}>{DAY_NAMES[index].slice(0, 3)}</Text>
        {type ? (
          <>
            <Text style={styles.rowEmoji}>{type.emoji}</Text>
            <Text style={styles.rowChoiceText} numberOfLines={1}>
              {type.name}
            </Text>
            <View style={styles.intensityPill}>
              <Text style={styles.intensityPillText}>{intensityLabel(entry.intensity)}</Text>
            </View>
          </>
        ) : (
          <Text style={styles.rowChoiceMuted}>Rest / not planned</Text>
        )}
      </SpringPressable>

      <GestureDetector gesture={pan}>
        <Animated.View style={styles.dragHandle}>
          <Feather name="menu" size={16} color={colors.inkMuted} />
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

export function TrainingScreen({ navigation }) {
  const { userId } = useAuth();
  const { profile } = useProfile();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toastRef = useRef(null);

  const [types, setTypes] = useState([]);
  const [typesLoading, setTypesLoading] = useState(true);
  const weekStart = useMemo(() => trainingWeekStart(new Date()), []);
  const weekDates = useMemo(() => trainingWeekDates(weekStart), [weekStart]);
  const [weekMap, setWeekMap] = useState({});
  const [weekLoading, setWeekLoading] = useState(true);
  const [hasLastWeekData, setHasLastWeekData] = useState(false);
  const [copying, setCopying] = useState(false);

  const [pickerDayIndex, setPickerDayIndex] = useState(null);
  const [pickerCreating, setPickerCreating] = useState(false);
  const [pickerCreateError, setPickerCreateError] = useState('');

  const [quickSetupVisible, setQuickSetupVisible] = useState(false);
  const [quickSetupApplying, setQuickSetupApplying] = useState(false);
  const hasOfferedQuickSetupRef = useRef(false);

  const [creatingLibraryType, setCreatingLibraryType] = useState(false);
  const [libraryCreateError, setLibraryCreateError] = useState('');
  const [savingLibraryType, setSavingLibraryType] = useState(false);

  const fetchAll = useCallback(async () => {
    setTypesLoading(true);
    setWeekLoading(true);
    const previousWeekStart = addDays(weekStart, -7);
    const [{ data: typesData }, { data: weekData }, { data: lastWeekData }] = await Promise.all([
      getTrainingTypes(),
      getTrainingDaysForWeek(weekStart),
      getTrainingDaysForWeek(previousWeekStart),
    ]);
    setTypes(typesData);
    setWeekMap(weekData);
    setHasLastWeekData(Object.values(lastWeekData).some((e) => e?.typeId));
    setTypesLoading(false);
    setWeekLoading(false);

    // Offer quick setup once per visit to a genuinely empty week — not
    // every time this screen refocuses, so dismissing it (or filling in
    // a day by hand) doesn't bring it back uninvited.
    if (!hasOfferedQuickSetupRef.current && Object.values(weekData).every((e) => !e?.typeId)) {
      hasOfferedQuickSetupRef.current = true;
      setQuickSetupVisible(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStart.getTime()]);

  useFocusEffect(
    useCallback(() => {
      fetchAll();
    }, [fetchAll]),
  );

  const todayKey = localDateString(new Date());
  const todayIndex = weekDates.findIndex((d) => localDateString(d) === todayKey);
  const todayEntry = weekMap[todayKey] || { typeId: null, intensity: 'moderate' };
  const todayType = types.find((t) => t.id === todayEntry.typeId) || null;

  const baseTargets = useMemo(
    () => ({
      calories: profile?.target_calories,
      proteinG: profile?.target_protein_g,
      carbsG: profile?.target_carbs_g,
      fatG: profile?.target_fat_g,
      fiberG: profile?.target_fiber_g,
    }),
    [profile],
  );
  const adjustedTargets = useMemo(
    () => applyTrainingDayAdjustment(baseTargets, todayType, todayEntry.intensity),
    [baseTargets, todayType, todayEntry.intensity],
  );
  const carbPercent = formatCarbPercent(trainingCarbPercent(todayType, todayEntry.intensity));

  const writeDay = async (index, nextEntry) => {
    const date = weekDates[index];
    const key = localDateString(date);
    const previous = weekMap[key];
    setWeekMap((prev) => ({ ...prev, [key]: nextEntry }));
    const { error } = nextEntry.typeId
      ? await setTrainingDayForDate(userId, nextEntry, date)
      : await clearTrainingDayForDate(date);
    if (error) {
      setWeekMap((prev) => ({ ...prev, [key]: previous }));
      toastRef.current?.show({ text: describeTrainingDayError(error), haptic: Haptics.NotificationFeedbackType.Error });
    }
    return { previous, error };
  };

  const handlePick = async (typeId) => {
    if (pickerDayIndex == null) return;
    const dayIndex = pickerDayIndex;
    const date = weekDates[dayIndex];
    const key = localDateString(date);
    const previous = weekMap[key];
    if (typeId == null) {
      if (!previous?.typeId) return; // already clear — nothing to undo
      const previousType = types.find((t) => t.id === previous.typeId);
      await writeDay(dayIndex, { typeId: null, intensity: 'moderate' });
      if (previousType) {
        toastRef.current?.show({
          text: `Cleared ${DAY_NAMES[dayIndex].slice(0, 3)}`,
          actionLabel: 'Undo',
          haptic: null,
          onAction: () => writeDay(dayIndex, previous),
        });
      }
      return;
    }
    const type = types.find((t) => t.id === typeId);
    const previousType = types.find((t) => t.id === previous?.typeId);
    const intensity = nextIntensity(previousType, previous, type);
    await writeDay(dayIndex, { typeId, intensity });
  };

  const handleCreateFromPicker = async ({ name, emoji, intensity }) => {
    setPickerCreateError('');
    setPickerCreating(true);
    const { data, error } = await createTrainingType({ userId, name, emoji, intensity });
    setPickerCreating(false);
    if (error) {
      setPickerCreateError(describeTrainingTypeError(error, name));
      return null;
    }
    setTypes((prev) => [...prev, data]);
    toastRef.current?.show({ text: `Created "${data.name}"`, haptic: Haptics.NotificationFeedbackType.Success });
    return data;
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

    const writeFor = (date, entry) =>
      entry.typeId ? setTrainingDayForDate(userId, entry, date) : clearTrainingDayForDate(date);
    const [a, b] = await Promise.all([writeFor(fromDate, toEntry), writeFor(toDate, fromEntry)]);
    if (a.error || b.error) {
      setWeekMap((prev) => ({ ...prev, [fromKey]: fromEntry, [toKey]: toEntry }));
      toastRef.current?.show({
        text: describeTrainingDayError(a.error || b.error),
        haptic: Haptics.NotificationFeedbackType.Error,
      });
      // One of the two writes may have succeeded — show what's really saved.
      const { data: saved, error: reloadError } = await getTrainingDaysForWeek(weekStart);
      if (!reloadError) setWeekMap(saved);
    }
  };

  const handleCopyLastWeek = async () => {
    setCopying(true);
    const { error, copiedCount } = await copyLastWeek(userId, weekStart);
    setCopying(false);
    await fetchAll();
    if (error) {
      toastRef.current?.show({ text: describeTrainingDayError(error), haptic: Haptics.NotificationFeedbackType.Error });
      return;
    }
    toastRef.current?.show({ text: `Copied ${copiedCount} day${copiedCount === 1 ? '' : 's'} from last week` });
  };

  // Every write's error is checked before claiming success — a toast that
  // says "set up" when some (or all) of the 7 writes actually failed is
  // worse than no toast at all, since it tells the user to stop looking
  // for the problem. fetchAll() always runs afterward so the week reflects
  // whatever really did make it to the database, partial failure included.
  const applyQuickSetup = async (presetKey) => {
    setQuickSetupApplying(true);
    const { plan } = await buildPresetPlan(presetKey, types);
    if (presetKey !== 'none' && plan.every((entry) => entry == null)) {
      setQuickSetupApplying(false);
      toastRef.current?.show({
        text: 'This preset needs the latest training-types migration — ask your developer to run it, then try again.',
        haptic: Haptics.NotificationFeedbackType.Error,
      });
      return;
    }
    const writes = plan.map((entry, i) =>
      entry ? setTrainingDayForDate(userId, entry, weekDates[i]) : clearTrainingDayForDate(weekDates[i]),
    );
    const results = await Promise.all(writes);
    const failures = results.filter((r) => r.error);
    setQuickSetupApplying(false);
    setQuickSetupVisible(false);
    await fetchAll();
    if (failures.length > 0) {
      toastRef.current?.show({
        text:
          failures.length === results.length
            ? describeTrainingDayError(failures[0].error)
            : `Only ${results.length - failures.length} of ${results.length} days saved — ${describeTrainingDayError(failures[0].error)}`,
        haptic: Haptics.NotificationFeedbackType.Error,
      });
      return;
    }
    toastRef.current?.show({ text: 'Your week is set up', haptic: Haptics.NotificationFeedbackType.Success });
  };

  const customTypes = types.filter((t) => !!t.user_id);

  const handleCreateLibraryType = async ({ name, emoji, intensity }) => {
    setLibraryCreateError('');
    setSavingLibraryType(true);
    const { data, error } = await createTrainingType({ userId, name, emoji, intensity });
    setSavingLibraryType(false);
    if (error) {
      setLibraryCreateError(describeTrainingTypeError(error, name));
      return;
    }
    setTypes((prev) => [...prev, data]);
    setCreatingLibraryType(false);
    toastRef.current?.show({ text: `Created "${data.name}"`, haptic: Haptics.NotificationFeedbackType.Success });
  };

  const handleDeleteType = async (type) => {
    setTypes((prev) => prev.filter((t) => t.id !== type.id));
    const { error } = await deleteTrainingType(type);
    if (error) {
      setTypes((prev) => [...prev, type]);
      toastRef.current?.show({ text: "Couldn't delete that type.", haptic: Haptics.NotificationFeedbackType.Error });
      return;
    }
    toastRef.current?.show({
      text: `Deleted ${type.name}`,
      actionLabel: 'Undo',
      onAction: async () => {
        const { data, error: undoError } = await createTrainingType({
          userId,
          name: type.name,
          emoji: type.emoji,
          intensity: type.intensity,
        });
        if (undoError) {
          toastRef.current?.show({
            text: describeTrainingTypeError(undoError, type.name),
            haptic: Haptics.NotificationFeedbackType.Error,
          });
          return;
        }
        setTypes((prev) => [...prev, data]);
      },
    });
  };

  const pickerDate = pickerDayIndex != null ? weekDates[pickerDayIndex] : null;

  return (
    <SafeAreaView style={common.safe}>
      <KeyboardAvoider behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={common.wrap} keyboardShouldPersistTaps="handled">
          <View style={[common.header, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <SpringPressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityLabel="Back">
              <Feather name="chevron-left" size={24} color={colors.ink} />
            </SpringPressable>
            <Text style={[common.h1, { marginTop: 0 }]}>Training</Text>
          </View>

          {/* Today — always shows something: the type + intensity + carb
            effect, or a tappable "not set" prompt that opens today's picker. */}
          <Animated.View entering={FadeInUp.duration(320)}>
            <SpringPressable
              onPress={() => {
                if (!todayType && todayIndex >= 0) setPickerDayIndex(todayIndex);
              }}
              haptic={null}
              disabled={!!todayType}
              style={[common.hero, { marginTop: 8, padding: 20 }]}
            >
              <LinearGradient
                colors={HERO_GRADIENT}
                start={HERO_GRADIENT_START}
                end={HERO_GRADIENT_END}
                style={StyleSheet.absoluteFill}
              />
              <Text style={styles.todayLabel}>TODAY</Text>
              {todayType ? (
                <>
                  <Text style={styles.todayType}>
                    {todayType.emoji} {todayType.name}
                  </Text>
                  <Text style={styles.todayIntensity}>
                    {intensityLabel(todayEntry.intensity)} intensity · carbs {carbPercent}
                  </Text>
                  <View style={styles.compareRow}>
                    <View style={styles.compareCol}>
                      <Text style={styles.compareLabel}>BASE</Text>
                      <Text style={styles.compareValue}>{Math.round(baseTargets.calories || 0)} kcal</Text>
                      <Text style={styles.compareSub}>{Math.round(baseTargets.carbsG || 0)}g carbs</Text>
                    </View>
                    <Feather name="arrow-right" size={16} color={colors.onHeroMuted} />
                    <View style={styles.compareCol}>
                      <Text style={styles.compareLabel}>ADJUSTED</Text>
                      <Text style={styles.compareValue}>{Math.round(adjustedTargets.calories || 0)} kcal</Text>
                      <Text style={styles.compareSub}>{Math.round(adjustedTargets.carbsG || 0)}g carbs</Text>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.todayType}>😌 Not set</Text>
                  <Text style={styles.todayIntensity}>Tap to choose today's training</Text>
                </>
              )}
            </SpringPressable>
          </Animated.View>

          {/* Weekly plan */}
          <View style={{ marginTop: 20 }}>
            <View style={styles.sectionHeader}>
              <View style={{ flex: 1 }}>
                <Text style={common.filterTitle}>Your usual week</Text>
                <Text style={styles.sectionSubtitle}>Repeats every week. Change any single day from Profile.</Text>
              </View>
              {hasLastWeekData && (
                <SpringPressable onPress={handleCopyLastWeek} disabled={copying} haptic={null} style={styles.copyBtn}>
                  {copying ? (
                    <ActivityIndicator size="small" color={colors.ink} />
                  ) : (
                    <>
                      <Feather name="copy" size={13} color={colors.ink} />
                      <Text style={styles.copyBtnText}>Copy last week</Text>
                    </>
                  )}
                </SpringPressable>
              )}
            </View>

            <View style={{ flexDirection: 'row', gap: 16 }}>
              <SpringPressable onPress={() => setQuickSetupVisible(true)} haptic={null} style={styles.quickSetupLink}>
                <Feather name="zap" size={13} color={colors.primary} />
                <Text style={styles.quickSetupLinkText}>Quick setup</Text>
              </SpringPressable>
              <SpringPressable
                onPress={() => navigation.navigate('TrainingAIBuilder')}
                haptic={null}
                style={styles.quickSetupLink}
              >
                <Text style={styles.quickSetupLinkText}>✨ Build with AI</Text>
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
                      onOpenPicker={setPickerDayIndex}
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
                    <Text style={styles.typeCardName} numberOfLines={1}>
                      {type.name}
                    </Text>
                    <Text style={styles.typeCardIntensity}>{intensityLabel(type.intensity)}</Text>
                  </SpringPressable>
                ))}
                <SpringPressable
                  onPress={() => setCreatingLibraryType((v) => !v)}
                  haptic={null}
                  style={[styles.typeCard, styles.newTypeCard]}
                >
                  <Feather name="plus" size={20} color={colors.inkMuted} />
                  <Text style={styles.typeCardName}>New type</Text>
                </SpringPressable>
              </View>
            )}
            {customTypes.length > 0 && <Text style={styles.deleteHint}>Long-press a card to delete it.</Text>}

            {creatingLibraryType && (
              <Animated.View entering={FadeInUp.duration(220)}>
                <View style={[common.card, { marginTop: 14 }]}>
                  <TrainingTypeForm
                    onSubmit={handleCreateLibraryType}
                    submitting={savingLibraryType}
                    error={libraryCreateError}
                  />
                </View>
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoider>

      <TrainingTypePickerSheet
        visible={pickerDayIndex != null}
        onClose={() => {
          setPickerDayIndex(null);
          setPickerCreateError('');
        }}
        types={types}
        dayLabel={pickerDate ? (localDateString(pickerDate) === todayKey ? 'today' : DAY_NAMES[pickerDayIndex]) : null}
        onPick={handlePick}
        onCreateType={handleCreateFromPicker}
        creating={pickerCreating}
        createError={pickerCreateError}
      />

      <QuickSetupSheet
        visible={quickSetupVisible}
        onClose={() => setQuickSetupVisible(false)}
        onPick={applyQuickSetup}
        applying={quickSetupApplying}
        onOpenAIBuilder={() => {
          setQuickSetupVisible(false);
          navigation.navigate('TrainingAIBuilder');
        }}
      />

      <Toast ref={toastRef} />
    </SafeAreaView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    todayLabel: { fontFamily: FONTS.bodyBold, fontSize: 10.5, letterSpacing: 1.2, color: colors.onHeroMuted },
    todayType: {
      fontFamily: FONTS.displayExtraBold,
      fontSize: 26,
      color: colors.onHero,
      marginTop: 4,
      letterSpacing: -0.5,
    },
    todayIntensity: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: colors.onHeroSecondary, marginTop: 4 },
    compareRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 20 },
    compareCol: {
      alignItems: 'center',
      backgroundColor: colors.onHeroTint,
      borderRadius: 14,
      borderCurve: 'continuous',
      paddingVertical: 10,
      paddingHorizontal: 16,
      minWidth: 110,
    },
    compareLabel: { fontFamily: FONTS.bodyBold, fontSize: 9, letterSpacing: 0.8, color: colors.onHeroMuted },
    compareValue: { fontFamily: FONTS.displaySemiBold, fontSize: 16, color: colors.onHero, marginTop: 4 },
    compareSub: { fontFamily: FONTS.bodySemiBold, fontSize: 11.5, color: colors.onHeroSecondary, marginTop: 2 },

    sectionHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
    sectionSubtitle: { fontFamily: FONTS.bodyRegular, fontSize: 11.5, color: colors.inkMuted, marginTop: 2 },
    copyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      paddingVertical: 8,
      paddingHorizontal: 12,
      minHeight: 36,
    },
    copyBtnText: { fontFamily: FONTS.bodyBold, fontSize: 11.5, color: colors.ink },
    quickSetupLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      marginTop: 10,
      minHeight: 32,
    },
    quickSetupLinkText: { fontFamily: FONTS.bodyBold, fontSize: 12.5, color: colors.accentText },

    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
    typeCard: {
      width: '31%',
      aspectRatio: 1,
      backgroundColor: colors.surfaceSoft,
      borderRadius: 16,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.hairline,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      padding: 6,
    },
    newTypeCard: { backgroundColor: colors.bg, borderStyle: 'dashed' },
    typeCardEmoji: { fontSize: 24 },
    typeCardName: { fontFamily: FONTS.bodyBold, fontSize: 11.5, color: colors.ink, textAlign: 'center' },
    typeCardIntensity: { fontFamily: FONTS.bodyRegular, fontSize: 9.5, color: colors.inkMuted },
    deleteHint: {
      fontFamily: FONTS.bodyRegular,
      fontSize: 11,
      color: colors.inkMuted,
      marginTop: 10,
      textAlign: 'center',
    },
  });
}

function makeRowStyles(colors) {
  return StyleSheet.create({
    row: {
      backgroundColor: colors.surfaceSoft,
      borderRadius: 14,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.hairline,
      overflow: 'hidden',
    },
    rowToday: { borderColor: colors.primary },
    rowMain: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: ROW_HEIGHT,
      paddingHorizontal: 14,
      paddingRight: 48,
    },
    dayLabel: { fontFamily: FONTS.bodyBold, fontSize: 11, color: colors.inkMuted, width: 32 },
    rowEmoji: { fontSize: 18 },
    rowChoiceText: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: 14, color: colors.ink },
    rowChoiceMuted: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 13.5, color: colors.inkMuted },
    intensityPill: { backgroundColor: colors.surfaceAlt, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 9 },
    intensityPillText: { fontFamily: FONTS.bodyBold, fontSize: 10, color: colors.inkSecondary },
    dragHandle: {
      position: 'absolute',
      right: 0,
      top: 0,
      bottom: 0,
      width: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
