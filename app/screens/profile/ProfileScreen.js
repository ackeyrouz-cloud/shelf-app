import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  Alert,
  ActivityIndicator,
  StyleSheet,
  RefreshControl,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { HERO_GRADIENT, HERO_GRADIENT_START, HERO_GRADIENT_END } from '../../theme/gradients';
import { MacroRing } from '../../components/MacroRing';
// Hero-only: the living Skia ring (gradient glow, liquid fill, particle
// burst). Every other MacroRing usage (RecipeCard, onboarding review)
// stays on the plain version above — if Skia ever misbehaves on-device,
// reverting this one screen is a one-line swap back to <MacroRing>.
import { SkiaCalorieRing } from '../../components/SkiaCalorieRing';
import { NutrientProgressBar } from '../../components/NutrientProgressBar';
import { MealLogEntry } from '../../components/MealLogEntry';
import { TrainingCard } from '../../components/TrainingCard';
import { PreferencesPrompt } from '../../components/PreferencesPrompt';
import { FloatingChip } from '../../components/FloatingChip';
import { StreakFlame } from '../../components/StreakFlame';
import { CelebrationBurst } from '../../components/CelebrationBurst';
import { Skeleton } from '../../components/Skeleton';
import { SpringPressable } from '../../components/SpringPressable';
import { GradientPressable } from '../../components/GradientPressable';
import { useAuth } from '../../context/AuthContext';
import { useProfile } from '../../context/ProfileContext';
import { getMealLogsForDate, localDateString } from '../../lib/mealLogs';
import {
  quickAddAmounts,
  mlToDisplay,
  displayToMl,
  displayUnitLabel,
  formatWaterAmount,
  getWaterForDate,
  addWater,
  resetWaterForDate,
} from '../../lib/water';
import {
  trainingWeekStart,
  getTrainingDaysForWeek,
  setTrainingDayForDate,
  clearTrainingDayForDate,
  describeTrainingDayError,
} from '../../lib/trainingDay';
import { getTrainingTypes } from '../../lib/trainingTypes';
import { applyTrainingDayAdjustment } from '../../lib/targets';
import { getLoggingStreak } from '../../lib/streak';

function addDays(date, delta) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

function dateLabel(date) {
  const today = new Date();
  if (localDateString(date) === localDateString(today)) return 'Today';
  if (localDateString(date) === localDateString(addDays(today, -1))) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function ProfileScreen({ navigation }) {
  const { profile } = useProfile();
  const { userId } = useAuth();
  const { colors, isDark } = useTheme();
  const common = useCommonStyles();
  const dateNavStyles = useMemo(() => makeDateNavStyles(colors), [colors]);

  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsError, setLogsError] = useState('');

  const [waterMl, setWaterMl] = useState(0);
  const [waterLoading, setWaterLoading] = useState(true);
  const [waterBusy, setWaterBusy] = useState(false);
  const [customWaterOpen, setCustomWaterOpen] = useState(false);
  const [customWaterText, setCustomWaterText] = useState('');

  // Training types (built-in + this user's custom ones) rarely change —
  // fetched once and refreshed on focus so a type created on the full
  // Training screen shows up here without a manual reload. trainingWeekMap
  // holds the currently-displayed week's 7 days as { 'YYYY-MM-DD': {
  // typeId, intensity } } — absence of an entry (or a null typeId) means
  // "not set for this day," baseline profile targets apply unchanged.
  const [trainingTypes, setTrainingTypes] = useState([]);
  const [trainingWeekMap, setTrainingWeekMap] = useState({});
  const todayKey = localDateString(new Date());
  const trainingWeekStartDate = useMemo(() => trainingWeekStart(selectedDate), [selectedDate.getTime()]);
  const selectedDayKey = localDateString(selectedDate);
  const selectedDayEntry = trainingWeekMap[selectedDayKey] || { typeId: null, intensity: 'moderate' };
  const selectedTrainingType = useMemo(
    () => trainingTypes.find((t) => t.id === selectedDayEntry.typeId) || null,
    [trainingTypes, selectedDayEntry.typeId],
  );

  // Which day (or week) the data on screen actually belongs to. Responses
  // for a day the user has since left are dropped, and celebrations only
  // run once all three match the selected date.
  const [logsDate, setLogsDate] = useState(null);
  const [waterDate, setWaterDate] = useState(null);
  const [trainingLoadedWeek, setTrainingLoadedWeek] = useState(null);
  const selectedWeekKey = localDateString(trainingWeekStartDate);
  const selectedDayRef = useRef(selectedDayKey);
  const selectedWeekRef = useRef(selectedWeekKey);
  useLayoutEffect(() => {
    selectedDayRef.current = selectedDayKey;
    selectedWeekRef.current = selectedWeekKey;
  }, [selectedDayKey, selectedWeekKey]);

  const [streak, setStreak] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // Bumped once per focus — passed as a `key` to the cards below so their
  // entrance animation (fade up 12px, staggered) and the ring/bars' 0->value
  // fill replay every time this tab regains focus, not just on first mount.
  const [focusKey, setFocusKey] = useState(0);

  // Restrained target-hit celebration: a haptic + a warm glow pulse on the
  // ring itself (MacroRing's own `pulseKey` prop), once per (metric, day).
  // Each ref holds the date string it was last celebrated for for that
  // metric, so "already celebrated today" survives re-renders/refocuses
  // without needing to persist anything, and a new day (a different date
  // string) naturally allows it to fire again.
  const caloriesCelebratedForRef = useRef(null);
  const waterCelebratedForRef = useRef(null);
  const [caloriesPulseKey, setCaloriesPulseKey] = useState(0);
  const [waterPulseKey, setWaterPulseKey] = useState(0);

  const hasTargets = profile?.target_calories != null;
  const isToday = localDateString(selectedDate) === localDateString(new Date());
  const unitSystem = profile?.unit_system ?? 'metric';
  const waterQuickAdds = useMemo(() => quickAddAmounts(unitSystem), [unitSystem]);
  const waterTargetMl = profile?.target_water_ml ?? 2000;

  const fetchLogs = useCallback(async () => {
    setLogsLoading(true);
    setLogsError('');
    const day = localDateString(selectedDate);
    const { data, error } = await getMealLogsForDate(selectedDate);
    if (day !== selectedDayRef.current) return;
    if (error) {
      setLogsError("Couldn't load meals for this day. Check your connection and try again.");
    } else {
      setLogs(data || []);
      setLogsDate(day);
    }
    setLogsLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate.getTime()]);

  const fetchWater = useCallback(async () => {
    setWaterLoading(true);
    const day = localDateString(selectedDate);
    const { amountMl, error } = await getWaterForDate(selectedDate);
    if (day !== selectedDayRef.current) return;
    setWaterMl(amountMl);
    setWaterDate(error ? null : day);
    setWaterLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate.getTime()]);

  const fetchTrainingTypes = useCallback(async () => {
    const { data } = await getTrainingTypes();
    setTrainingTypes(data);
  }, []);

  const fetchTrainingWeek = useCallback(async () => {
    const week = localDateString(trainingWeekStartDate);
    const { data, error } = await getTrainingDaysForWeek(trainingWeekStartDate);
    if (week !== selectedWeekRef.current) return;
    setTrainingWeekMap(data);
    setTrainingLoadedWeek(error ? null : week);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainingWeekStartDate.getTime()]);

  // The streak reflects real-world "today", not whichever day is currently
  // selected in the date-nav — refetched on focus only, not on date change.
  const fetchStreak = useCallback(async () => {
    const { streak: value } = await getLoggingStreak();
    setStreak(value);
  }, []);

  // Refetches both on tab focus (e.g. after logging a meal from Recipes)
  // and whenever selectedDate changes, since react-navigation calls the
  // effect immediately on identity change while already focused, not just
  // on true focus transitions. The effect callback itself stays sync (fires
  // the async fetch without returning its promise) since useFocusEffect
  // expects undefined or a cleanup function back, not a Promise.
  useFocusEffect(
    useCallback(() => {
      fetchLogs();
      fetchWater();
      fetchStreak();
      fetchTrainingTypes();
      fetchTrainingWeek();
      setFocusKey((k) => k + 1);
    }, [fetchLogs, fetchWater, fetchStreak, fetchTrainingTypes, fetchTrainingWeek]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchLogs(), fetchWater(), fetchStreak(), fetchTrainingTypes(), fetchTrainingWeek()]);
    setRefreshing(false);
    // The reward for pulling: replay the staggered card entrance and the
    // ring/bar count-up, not just a silent data swap underneath.
    setFocusKey((k) => k + 1);
  };

  const handleChangeTrainingWeek = (direction) => setSelectedDate((d) => addDays(d, direction * 7));
  const handleSelectTrainingDate = (date) => setSelectedDate(date);

  // TrainingCard already resolves "tap the already-active chip" to null
  // itself, so this just persists whatever final typeId it hands back.
  // A brand-new type for this day picks up that type's own suggested
  // intensity; swapping types on a day that already had one keeps
  // whatever the user had already dialed in rather than resetting it.
  const handleChangeTrainingType = async (typeId) => {
    const previous = trainingWeekMap[selectedDayKey];
    if (typeId == null) {
      setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: { typeId: null, intensity: 'moderate' } }));
      const { error } = await clearTrainingDayForDate(selectedDate);
      if (error) {
        setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: previous }));
        Alert.alert("Couldn't save that", describeTrainingDayError(error));
      }
      return;
    }
    const newType = trainingTypes.find((t) => t.id === typeId);
    const intensity = previous?.typeId ? previous.intensity : newType?.intensity || 'moderate';
    setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: { typeId, intensity } }));
    const { error } = await setTrainingDayForDate(userId, { typeId, intensity }, selectedDate);
    if (error) {
      setTrainingWeekMap((prev) => ({
        ...prev,
        [selectedDayKey]: previous || { typeId: null, intensity: 'moderate' },
      }));
      Alert.alert("Couldn't save that", describeTrainingDayError(error));
    }
  };

  const handleChangeTrainingIntensity = async (intensity) => {
    const previous = trainingWeekMap[selectedDayKey];
    if (!previous?.typeId) return;
    setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: { ...previous, intensity } }));
    const { error } = await setTrainingDayForDate(userId, { typeId: previous.typeId, intensity }, selectedDate);
    if (error) {
      setTrainingWeekMap((prev) => ({ ...prev, [selectedDayKey]: previous }));
      Alert.alert("Couldn't save that", describeTrainingDayError(error));
    }
  };

  const applyWaterAdd = async (ml) => {
    setWaterBusy(true);
    const day = selectedDayKey;
    const { amountMl, error } = await addWater(ml, selectedDate);
    setWaterBusy(false);
    if (error) {
      Alert.alert("Couldn't log that", 'Check your connection and try again.');
      return;
    }
    if (day !== selectedDayRef.current) return;
    setWaterMl(amountMl);
    setWaterDate(day);
  };

  const submitCustomWater = () => {
    const amount = parseFloat(customWaterText);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setCustomWaterOpen(false);
    setCustomWaterText('');
    applyWaterAdd(displayToMl(amount, unitSystem));
  };

  const confirmResetWater = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert("Reset today's water?", "This clears today's water total back to 0.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: async () => {
          setWaterBusy(true);
          const day = selectedDayKey;
          const { error } = await resetWaterForDate(selectedDate);
          setWaterBusy(false);
          if (error) {
            if (__DEV__) console.error('[water]', error);
            Alert.alert("Couldn't reset that", 'Check your connection and try again.');
            return;
          }
          if (day !== selectedDayRef.current) return;
          setWaterMl(0);
        },
      },
    ]);
  };

  const baseTargets = useMemo(
    () => ({
      calories: profile?.target_calories,
      proteinG: profile?.target_protein_g,
      carbsG: profile?.target_carbs_g,
      fatG: profile?.target_fat_g,
      fiberG: profile?.target_fiber_g,
    }),
    [
      profile?.target_calories,
      profile?.target_protein_g,
      profile?.target_carbs_g,
      profile?.target_fat_g,
      profile?.target_fiber_g,
    ],
  );

  const adjustedTargets = useMemo(
    () => applyTrainingDayAdjustment(baseTargets, selectedTrainingType, selectedDayEntry.intensity),
    [baseTargets, selectedTrainingType, selectedDayEntry.intensity],
  );

  const totals = useMemo(
    () =>
      logs.reduce(
        (acc, log) => {
          const s = log.servings_logged;
          acc.calories += log.calories_per_serving * s;
          acc.protein += log.protein_g_per_serving * s;
          acc.carbs += log.carbs_g_per_serving * s;
          acc.fat += log.fat_g_per_serving * s;
          acc.fiber += (log.fiber_g_per_serving || 0) * s;
          return acc;
        },
        { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
      ),
    [logs],
  );

  useEffect(() => {
    if (!isToday || !hasTargets) return;
    const dateStr = localDateString(selectedDate);
    if (logsDate !== dateStr || trainingLoadedWeek !== selectedWeekKey) return;
    // A training day is set but its type hasn't loaded: the target isn't final yet.
    if (selectedDayEntry.typeId && !selectedTrainingType) return;
    if (totals.calories >= adjustedTargets.calories && caloriesCelebratedForRef.current !== dateStr) {
      caloriesCelebratedForRef.current = dateStr;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCaloriesPulseKey((k) => k + 1);
    }
  }, [
    totals.calories,
    isToday,
    hasTargets,
    adjustedTargets.calories,
    selectedDate,
    logsDate,
    trainingLoadedWeek,
    selectedWeekKey,
    selectedDayEntry.typeId,
    selectedTrainingType,
  ]);

  useEffect(() => {
    if (!isToday) return;
    const dateStr = localDateString(selectedDate);
    if (waterDate !== dateStr) return;
    if (waterMl > 0 && waterMl >= waterTargetMl && waterCelebratedForRef.current !== dateStr) {
      waterCelebratedForRef.current = dateStr;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setWaterPulseKey((k) => k + 1);
    }
  }, [waterMl, isToday, waterTargetMl, selectedDate, waterDate]);

  const goPrevDay = () => setSelectedDate((d) => addDays(d, -1));
  const goNextDay = () => {
    if (isToday) return;
    setSelectedDate((d) => addDays(d, 1));
  };

  return (
    <SafeAreaView style={common.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={common.tabScreenWrap}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          <View style={common.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={dateNavStyles.headerRow}>
                <View style={dateNavStyles.headerIcon}>
                  <Feather name="bar-chart-2" size={16} color={colors.fat} />
                </View>
                <Text style={common.eyebrow}>PROFILE</Text>
              </View>
              <SpringPressable
                onPress={() => navigation.navigate('Settings')}
                hitSlop={12}
                accessibilityLabel="Settings"
              >
                <Feather name="settings" size={22} color={colors.inkMuted} />
              </SpringPressable>
            </View>
            <Text style={common.h1}>Today's progress</Text>
            <Text style={common.tagline}>What you've logged against your daily targets.</Text>
            {streak > 0 && (
              <View style={dateNavStyles.streakPill}>
                <StreakFlame size={14} color={colors.premium} />
                <Text style={dateNavStyles.streakPillText}>{streak}-day streak</Text>
              </View>
            )}
          </View>

          <View style={dateNavStyles.pill}>
            <SpringPressable
              onPress={goPrevDay}
              hitSlop={12}
              style={dateNavStyles.chevron}
              accessibilityLabel="Previous day"
            >
              <Feather name="chevron-left" size={18} color={colors.primary} />
            </SpringPressable>
            <Text style={dateNavStyles.label}>{dateLabel(selectedDate)}</Text>
            <SpringPressable
              onPress={goNextDay}
              hitSlop={12}
              style={[dateNavStyles.chevron, isToday && { opacity: 0.3 }]}
              disabled={isToday}
              accessibilityLabel="Next day"
            >
              <Feather name="chevron-right" size={18} color={colors.primary} />
            </SpringPressable>
          </View>

          <PreferencesPrompt visible={!!profile && !profile.goal} onOpen={() => navigation.navigate('EditTargets')} />

          {hasTargets && (
            <>
              <Animated.View key={`training-${focusKey}`} entering={FadeInUp.duration(320)} style={{ marginTop: 4 }}>
                <TrainingCard
                  weekStart={trainingWeekStartDate}
                  selectedDate={selectedDate}
                  todayKey={todayKey}
                  trainingMap={trainingWeekMap}
                  types={trainingTypes}
                  selectedTypeId={selectedDayEntry.typeId}
                  selectedIntensity={selectedDayEntry.intensity}
                  baseTargets={baseTargets}
                  userId={userId}
                  onSelectDate={handleSelectTrainingDate}
                  onChangeWeek={handleChangeTrainingWeek}
                  onChangeType={handleChangeTrainingType}
                  onChangeIntensity={handleChangeTrainingIntensity}
                  onOpenTraining={() => navigation.navigate('Training')}
                  onOpenAIBuilder={() => navigation.navigate('TrainingAIBuilder')}
                  onTypeCreated={(type) => setTrainingTypes((prev) => [...prev, type])}
                />
              </Animated.View>

              <Animated.View key={`hero-${focusKey}`} entering={FadeInUp.delay(70).duration(320)}>
                <View
                  style={[common.hero, common.heroGlow, { marginTop: 16, alignItems: 'center', paddingVertical: 28 }]}
                >
                  <LinearGradient
                    colors={HERO_GRADIENT}
                    start={HERO_GRADIENT_START}
                    end={HERO_GRADIENT_END}
                    style={StyleSheet.absoluteFillObject}
                  />
                  <Text style={common.heroLabel}>Calories</Text>
                  <View style={{ marginTop: 10 }}>
                    <SkiaCalorieRing
                      value={totals.calories}
                      target={adjustedTargets.calories}
                      onHero
                      pulseKey={caloriesPulseKey}
                    />
                  </View>
                  {streak > 0 && (
                    <FloatingChip
                      emoji="🔥"
                      label={`${streak}-day streak`}
                      delay={0}
                      style={dateNavStyles.floatChip1}
                    />
                  )}
                  <FloatingChip
                    emoji="💧"
                    label={waterMl > 0 ? `${formatWaterAmount(waterMl, unitSystem)} today` : 'Log water'}
                    delay={450}
                    style={dateNavStyles.floatChip2}
                    onPress={waterMl > 0 ? undefined : () => applyWaterAdd(waterQuickAdds[0]?.ml ?? 250)}
                  />
                </View>
              </Animated.View>

              <Animated.View key={`macros-${focusKey}`} entering={FadeInUp.delay(140).duration(320)}>
                <View style={[common.card, { marginTop: 16 }]}>
                  <Text style={common.filterTitle}>Macros</Text>
                  <View style={{ marginTop: 8 }}>
                    <NutrientProgressBar
                      label="Protein"
                      consumed={totals.protein}
                      target={adjustedTargets.proteinG}
                      color={colors.protein}
                    />
                    <NutrientProgressBar
                      label="Carbs"
                      consumed={totals.carbs}
                      target={adjustedTargets.carbsG}
                      color={colors.carbs}
                    />
                    <NutrientProgressBar
                      label="Fat"
                      consumed={totals.fat}
                      target={adjustedTargets.fatG}
                      color={colors.fat}
                    />
                    {adjustedTargets.fiberG != null && (
                      <NutrientProgressBar
                        label="Fiber"
                        consumed={totals.fiber}
                        target={adjustedTargets.fiberG}
                        color={colors.fiber}
                      />
                    )}
                  </View>
                </View>
              </Animated.View>
            </>
          )}

          <Animated.View key={`water-${focusKey}`} entering={FadeInUp.delay(hasTargets ? 210 : 70).duration(320)}>
            <View style={[common.card, { marginTop: 16 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <CelebrationBurst pulseKey={waterPulseKey} color={colors.water}>
                    <View style={dateNavStyles.waterIcon}>
                      <Feather name="droplet" size={13} color={colors.water} />
                    </View>
                  </CelebrationBurst>
                  <Text style={dateNavStyles.waterLabel}>Water</Text>
                </View>
                {isToday && waterMl > 0 && (
                  <SpringPressable onPress={confirmResetWater} haptic={null} disabled={waterBusy} hitSlop={10}>
                    <Text style={dateNavStyles.waterResetText}>Reset</Text>
                  </SpringPressable>
                )}
              </View>

              {waterLoading ? (
                <View style={{ marginTop: 12, gap: 8 }}>
                  <Skeleton width="100%" height={9} radius={999} />
                  <Skeleton width="60%" height={11} />
                </View>
              ) : (
                <>
                  <View style={{ marginTop: 4 }}>
                    <NutrientProgressBar
                      label="Today"
                      consumed={mlToDisplay(waterMl, unitSystem)}
                      target={mlToDisplay(waterTargetMl, unitSystem)}
                      unit={unitSystem === 'imperial' ? ' fl oz' : 'ml'}
                      color={colors.water}
                    />
                  </View>

                  {isToday && (
                    <View style={{ marginTop: 4 }}>
                      <View style={dateNavStyles.waterPillRow}>
                        {waterQuickAdds.map((opt) => (
                          <SpringPressable
                            key={opt.label}
                            onPress={() => applyWaterAdd(opt.ml)}
                            disabled={waterBusy}
                            style={[dateNavStyles.waterPill, waterBusy && { opacity: 0.5 }]}
                          >
                            <Feather name="plus" size={12} color={colors.water} />
                            <Text style={dateNavStyles.waterPillText}>{opt.label}</Text>
                          </SpringPressable>
                        ))}
                        <SpringPressable
                          onPress={() => setCustomWaterOpen((v) => !v)}
                          disabled={waterBusy}
                          style={[dateNavStyles.waterPill, customWaterOpen && { backgroundColor: `${colors.water}33` }]}
                        >
                          <Text style={dateNavStyles.waterPillText}>Custom</Text>
                        </SpringPressable>
                      </View>

                      {customWaterOpen && (
                        <View style={dateNavStyles.waterCustomRow}>
                          <TextInput
                            style={[common.input, { flex: 1 }]}
                            placeholder={displayUnitLabel(unitSystem)}
                            placeholderTextColor={colors.inkMuted}
                            keyboardType="decimal-pad"
                            value={customWaterText}
                            onChangeText={setCustomWaterText}
                            autoFocus
                            onSubmitEditing={submitCustomWater}
                            returnKeyType="done"
                            accessibilityLabel={`Custom water amount in ${displayUnitLabel(unitSystem)}`}
                          />
                          <GradientPressable
                            onPress={submitCustomWater}
                            borderRadius={14}
                            style={dateNavStyles.waterCustomSubmit}
                            accessibilityLabel="Add custom amount"
                          >
                            <Feather name="check" size={18} color={colors.onGradient} />
                          </GradientPressable>
                        </View>
                      )}
                    </View>
                  )}
                </>
              )}
            </View>
          </Animated.View>

          <Animated.View key={`meals-${focusKey}`} entering={FadeInUp.delay(hasTargets ? 280 : 140).duration(320)}>
            <View style={{ marginTop: 24 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={common.filterTitle}>
                  {isToday ? "Today's meals" : `${dateLabel(selectedDate)}'s meals`}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {!logsLoading && logs.length > 0 && (
                    <View style={dateNavStyles.countPill}>
                      <Text style={dateNavStyles.countPillText}>{logs.length}</Text>
                      <Text style={dateNavStyles.countPillLabel}>LOGGED</Text>
                    </View>
                  )}
                  <GradientPressable
                    onPress={() => navigation.navigate('LogMealMethod')}
                    borderRadius={12}
                    style={dateNavStyles.addBtn}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Log a meal"
                  >
                    <Feather name="plus" size={20} color={colors.onGradient} />
                  </GradientPressable>
                </View>
              </View>
              <View style={{ marginTop: 8 }}>
                {logsLoading ? (
                  <View style={{ gap: 8 }}>
                    {[0, 1].map((i) => (
                      <View key={i} style={dateNavStyles.skeletonRow}>
                        <View style={{ flex: 1, gap: 6 }}>
                          <Skeleton width="55%" height={13} />
                          <Skeleton width="35%" height={11} />
                        </View>
                        <Skeleton width={44} height={13} />
                      </View>
                    ))}
                  </View>
                ) : logs.length === 0 ? (
                  <View style={dateNavStyles.emptyPanel}>
                    <Feather name="coffee" size={22} color={colors.inkMuted} />
                    <Text style={dateNavStyles.emptyTitle}>Nothing logged {isToday ? 'yet' : 'this day'}</Text>
                    <Text style={dateNavStyles.emptyNote}>
                      Log a meal from a recipe's "Log this meal" button, or search or type one in with the + above.
                    </Text>
                  </View>
                ) : (
                  logs.map((log) => <MealLogEntry key={log.id} log={log} onChanged={fetchLogs} />)
                )}
                {!!logsError && (
                  <View style={common.errorBox}>
                    <Text style={common.errorText}>{logsError}</Text>
                  </View>
                )}
              </View>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeDateNavStyles(colors) {
  return StyleSheet.create({
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headerIcon: {
      width: 30,
      height: 30,
      borderRadius: 10,
      borderCurve: 'continuous',
      backgroundColor: `${colors.fat}22`,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 20,
      alignSelf: 'center',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      paddingVertical: 6,
      paddingHorizontal: 10,
      marginTop: 4,
      marginBottom: 4,
    },
    chevron: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
    label: { fontFamily: FONTS.displaySemiBold, fontSize: 15, color: colors.ink, minWidth: 90, textAlign: 'center' },
    emptyNote: {
      fontFamily: FONTS.bodyRegular,
      fontSize: 13,
      color: colors.inkMuted,
      marginTop: 6,
      lineHeight: 19,
      textAlign: 'center',
    },
    emptyPanel: {
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surfaceSoft,
      borderRadius: 18,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.hairline,
      paddingVertical: 28,
      paddingHorizontal: 20,
      marginTop: 8,
    },
    emptyTitle: { fontFamily: FONTS.displayExtraBold, fontSize: 17, color: colors.ink, letterSpacing: -0.3 },
    skeletonRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 14,
      borderCurve: 'continuous',
      padding: 12,
    },
    countPill: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 4,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      paddingVertical: 5,
      paddingHorizontal: 11,
    },
    countPillText: { fontFamily: FONTS.displaySemiBold, fontSize: 13, color: colors.ink },
    countPillLabel: { fontFamily: FONTS.bodyBold, fontSize: 9, letterSpacing: 0.5, color: colors.inkMuted },
    addBtn: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    waterIcon: {
      width: 22,
      height: 22,
      borderRadius: 8,
      borderCurve: 'continuous',
      backgroundColor: `${colors.water}22`,
      alignItems: 'center',
      justifyContent: 'center',
    },
    waterLabel: {
      fontFamily: FONTS.bodyBold,
      fontSize: 12,
      textTransform: 'uppercase',
      letterSpacing: 1,
      color: colors.inkMuted,
    },
    waterResetText: { fontFamily: FONTS.bodySemiBold, fontSize: 12.5, color: colors.destructive },
    waterPillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
    waterPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 36,
      borderRadius: 999,
      borderCurve: 'continuous',
      backgroundColor: colors.surfaceAlt,
      paddingHorizontal: 13,
    },
    waterPillText: { fontFamily: FONTS.bodyBold, fontSize: 12.5, color: colors.ink },
    waterCustomRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
    waterCustomSubmit: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    streakPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      alignSelf: 'flex-start',
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      paddingVertical: 5,
      paddingHorizontal: 11,
      marginTop: 10,
    },
    streakPillText: { fontFamily: FONTS.bodyBold, fontSize: 12, color: colors.ink },
    // Floating chips: always a POSITIVE inset from the hero card's own
    // edges (never negative left/right) so they can float above/beside the
    // ring without ever extending past the screen edge on any device width.
    floatChip1: { position: 'absolute', top: 10, left: 14 },
    floatChip2: { position: 'absolute', top: 10, right: 14 },
  });
}
