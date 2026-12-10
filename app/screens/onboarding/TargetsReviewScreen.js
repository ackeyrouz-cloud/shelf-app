import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, Platform, StyleSheet } from 'react-native';
import { KeyboardAvoider } from '../../components/KeyboardAvoider';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeInUp, useReducedMotion } from 'react-native-reanimated';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { QuestionHeader } from '../../components/QuestionHeader';
import { PrimaryButton } from '../../components/PrimaryButton';
import { SegmentedToggle } from '../../components/SegmentedToggle';
import { MacroSplitEditor } from '../../components/MacroSplitEditor';
import { SoftNote } from '../../components/SoftNote';
import { InkButton } from '../../components/InkButton';
import { WellbeingNote } from '../../components/WellbeingNote';
import { Skeleton } from '../../components/Skeleton';
import { KEYBOARD_DONE_ID, KeyboardDone } from '../../components/KeyboardDone';
import { useCountUp } from '../../hooks/useCountUp';
import { useOnboarding } from '../../context/OnboardingContext';
import { paceCheck } from '../../lib/targets';
import { kgToLb } from '../../lib/bodyUnits';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { DURATION } from '../../theme/motion';

const LABELS = { protein: 'Protein', carbs: 'Carbs', fat: 'Fat' };

export function TargetsReviewScreen({ navigation }) {
  const {
    isEditingExisting,
    ageRaised,
    unitSystem,
    weight,
    calculated,
    preview,
    typedCalories,
    setTypedCalories,
    splitMode,
    chooseSplitMode,
    split,
    setCustomSplit,
    resetToRecommended,
    splitCheck,
    applyPace,
    waterDisplay,
    setWaterFromDisplay,
    waterUnitLabel,
    saving,
    saveError,
    save,
    totalSteps,
  } = useOnboarding();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reducedMotion = useReducedMotion();
  // The "working it out" beat is a first-time moment: editing goes straight in.
  const skipBeat = isEditingExisting || reducedMotion;
  const [revealed, setRevealed] = useState(skipBeat);
  const [editingCalories, setEditingCalories] = useState(false);
  const [editingSplit, setEditingSplit] = useState(false);
  const [caloriesText, setCaloriesText] = useState('');
  // What's typed belongs to the unit it was typed in; a unit change shows
  // the stored goal in the new unit (derived, no effect needed).
  const [waterTyped, setWaterTyped] = useState(null);
  const waterText = waterTyped?.unit === waterUnitLabel ? waterTyped.text : String(waterDisplay);
  const closeTimer = useRef(null);

  useEffect(() => {
    if (skipBeat) return undefined;
    const timer = setTimeout(() => {
      setRevealed(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, DURATION.think);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const calories = preview?.calories ?? 0;
  const shownCalories = useCountUp(revealed ? calories : 0, { duration: DURATION.hero });
  const pace = calculated ? paceCheck(calculated.weeklyGoalRateKg, weight) : null;
  const hard = splitCheck?.hard ?? [];
  const soft = splitCheck?.soft ?? [];
  const typing = editingCalories || editingSplit;
  const blocked = !preview || preview.belowFloor || hard.length > 0;
  let waitingOn = null;
  if (typing) waitingOn = 'Finish typing, then tap Done.';
  else if (preview?.belowFloor) waitingOn = 'Save unlocks once calories are back at the safe minimum.';
  else if (hard.length) waitingOn = 'Save unlocks once the split is inside the limits above.';

  // The suggestion is the Steady tier (0.5% of bodyweight a week to lose,
  // 0.2 kg to gain), so pick Steady: the Pace screen then shows it too.
  const useSuggestedPace = () => {
    if (pace) applyPace('steady');
  };
  // "0.5 kg", "1 lb": no sign (the sentence says which way), no extra zeros.
  const amount = (kg) => {
    const v = unitSystem === 'imperial' ? kgToLb(Math.abs(kg)) : Math.abs(kg);
    const text = v >= 1 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100);
    return `${text} ${unitSystem === 'imperial' ? 'lb' : 'kg'}`;
  };
  const losing = (calculated?.weeklyGoalRateKg ?? 0) < 0;
  const paceMessage = pace
    ? losing
      ? `At this pace you'd lose ${amount(calculated.weeklyGoalRateKg)} a week. About ${amount(pace.suggestedKgPerWeek)} a week is easier to keep up and protects muscle.`
      : `At this pace you'd gain ${amount(calculated.weeklyGoalRateKg)} a week. About ${amount(pace.suggestedKgPerWeek)} a week keeps more of the gain as muscle.`
    : null;

  const startCalories = () => {
    setCaloriesText(String(calories));
    setEditingCalories(true);
  };
  const finishCalories = () => {
    const v = Math.round(parseFloat(caloriesText));
    setEditingCalories(false);
    if (!Number.isFinite(v) || v <= 0) return;
    setTypedCalories(calculated && v === calculated.calories ? null : v);
  };

  const handleSave = async () => {
    const ok = await save();
    if (!ok) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // Editing from Settings: let the new number land, then close the modal.
    // First-time onboarding: RootNavigator moves on by itself.
    if (isEditingExisting) closeTimer.current = setTimeout(() => navigation.getParent()?.goBack(), DURATION.hero);
  };

  const grams = preview ? { protein: preview.proteinG, carbs: preview.carbsG, fat: preview.fatG } : null;
  const colorOf = { protein: colors.protein, carbs: colors.carbs, fat: colors.fat };

  return (
    <SafeAreaView style={common.safe} edges={['top', 'left', 'right']}>
      <KeyboardDone />
      <KeyboardAvoider behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <QuestionHeader
            step={totalSteps}
            totalSteps={totalSteps}
            onBack={() => navigation.goBack()}
            title="Your daily targets"
          />

          {!revealed || !preview ? (
            <View style={styles.loading} accessible accessibilityLabel="Working out your targets">
              <Skeleton width={200} height={TYPE.hero} radius={RADIUS.card} />
              <Skeleton width="100%" height={SPACE.s} />
              <Skeleton width="100%" height={SPACE.xl * 3} radius={RADIUS.card} />
            </View>
          ) : (
            <Animated.View entering={FadeInUp.duration(DURATION.enter)} style={styles.body}>
              <View style={styles.hero}>
                {editingCalories ? (
                  <TextInput
                    style={[styles.calories, styles.caloriesEditing]}
                    value={caloriesText}
                    onChangeText={setCaloriesText}
                    keyboardType="number-pad"
                    autoFocus
                    selectTextOnFocus
                    returnKeyType="done"
                    inputAccessoryViewID={KEYBOARD_DONE_ID}
                    onSubmitEditing={finishCalories}
                    onBlur={finishCalories}
                    onFocus={() => setEditingCalories(true)}
                    maxFontSizeMultiplier={1.2}
                    accessibilityLabel="Daily calories"
                  />
                ) : (
                  <Pressable
                    onPress={startCalories}
                    accessibilityRole="button"
                    accessibilityLabel={`${calories} calories a day. Tap to type your own`}
                  >
                    <View style={styles.editableRow}>
                      <Text style={styles.calories} maxFontSizeMultiplier={1.2}>
                        {shownCalories.toLocaleString()}
                      </Text>
                      <Feather name="edit-2" size={TYPE.small} color={colors.inkMuted} />
                    </View>
                  </Pressable>
                )}
                <Text style={styles.muted}>
                  kcal a day ·{' '}
                  {typedCalories != null
                    ? 'your own number'
                    : `from about ${calculated.tdee.toLocaleString()} kcal to maintain`}
                </Text>
                {typedCalories != null && !preview.belowFloor && (
                  <Pressable
                    onPress={() => setTypedCalories(null)}
                    style={styles.link}
                    accessibilityRole="button"
                    accessibilityLabel="Use the calculated calories"
                  >
                    <Text style={styles.linkText}>Use calculated ({calculated.calories.toLocaleString()})</Text>
                  </Pressable>
                )}
              </View>

              {preview.belowFloor && (
                <SoftNote
                  message={`For your stats, Shelf keeps daily calories at ${preview.floor.toLocaleString()} or more, so your body has enough to run on.`}
                  actionLabel="Use calculated"
                  onAction={() => setTypedCalories(null)}
                />
              )}
              {!!pace && (
                <SoftNote message={paceMessage} actionLabel="Use suggested pace" onAction={useSuggestedPace} />
              )}
              {calculated.looksHigh && typedCalories == null && (
                <SoftNote
                  message="This looks high for your stats. Check your activity level."
                  actionLabel="Check activity level"
                  onAction={() => navigation.navigate('Activity', { returnTo: 'Review' })}
                />
              )}

              <SegmentedToggle
                options={[
                  { value: 'recommended', label: 'Recommended' },
                  { value: 'custom', label: 'Custom' },
                ]}
                value={splitMode}
                onChange={chooseSplitMode}
                accessibilityLabel="Macro split"
              />

              {splitMode === 'custom' && split ? (
                <View style={styles.card}>
                  <MacroSplitEditor
                    split={split}
                    calories={calories}
                    onChange={setCustomSplit}
                    onEditingChange={setEditingSplit}
                  />
                  {hard.length + soft.length === 0 && (
                    <InkButton label="Reset to recommended" tone="soft" onPress={resetToRecommended} />
                  )}
                </View>
              ) : (
                <View style={styles.card}>
                  {['protein', 'carbs', 'fat'].map((m) => (
                    <View
                      key={m}
                      style={styles.macroRow}
                      accessible
                      accessibilityLabel={`${LABELS[m]} ${grams[m]} grams, ${split?.[m] ?? 0} percent`}
                    >
                      <View style={styles.macroLabel}>
                        <View style={[styles.dot, { backgroundColor: colorOf[m] }]} />
                        <Text style={styles.muted}>{LABELS[m]}</Text>
                      </View>
                      <Text style={styles.value}>
                        {grams[m]} g<Text style={styles.muted}> {split?.[m] ?? 0}%</Text>
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {hard.length + soft.length > 0 && (
                <Animated.View entering={FadeIn.duration(DURATION.fast)}>
                  <SoftNote
                    message={[...hard, ...soft].map((i) => i.message).join(' ')}
                    actionLabel="Use suggested split"
                    onAction={resetToRecommended}
                  />
                </Animated.View>
              )}

              <View style={styles.card}>
                <View
                  style={styles.macroRow}
                  accessible
                  accessibilityLabel={`Fiber ${preview.fiberG} grams, calculated`}
                >
                  <View style={styles.macroLabel}>
                    <View style={[styles.dot, { backgroundColor: colors.fiber }]} />
                    <Text style={styles.muted}>Fiber</Text>
                  </View>
                  <Text style={styles.value}>{preview.fiberG} g</Text>
                </View>
                <Text style={styles.muted}>
                  14 g per 1,000 kcal, kept between 25 and 40 g. Training days change carbs only, on top of these.
                </Text>
                {isEditingExisting && (
                  <View style={styles.water}>
                    <Text style={styles.muted}>Daily water goal ({waterUnitLabel})</Text>
                    <TextInput
                      style={[common.input, styles.input]}
                      keyboardType="number-pad"
                      value={waterText}
                      onChangeText={(t) => {
                        setWaterTyped({ unit: waterUnitLabel, text: t });
                        setWaterFromDisplay(t);
                      }}
                      inputAccessoryViewID={KEYBOARD_DONE_ID}
                      accessibilityLabel={`Daily water goal in ${waterUnitLabel}`}
                    />
                  </View>
                )}
              </View>

              <Text style={styles.muted}>
                These are general estimates, not medical advice. Talk to a doctor or dietitian if you have a health
                condition.
              </Text>
              {/* Once, as a new plan is set; Settings › About keeps it for later. */}
              {!isEditingExisting && <WellbeingNote />}
              <InkButton
                label="How Shelf calculates"
                tone="soft"
                onPress={() => navigation.navigate('HowShelfCalculates')}
              />

              {ageRaised && (
                <SoftNote message="Shelf is for adults 18+, so these targets use age 18. Saving updates your age to 18." />
              )}
              {!!saveError && <SoftNote message={saveError} />}
              {!!waitingOn && <Text style={[styles.muted, styles.center]}>{waitingOn}</Text>}
              <PrimaryButton
                label={saving ? 'Saving…' : isEditingExisting ? 'Save targets' : 'Save and continue'}
                onPress={handleSave}
                disabled={saving || blocked || typing}
              />
            </Animated.View>
          )}
        </ScrollView>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    flex: { flex: 1 },
    content: { paddingHorizontal: SPACE.m, paddingBottom: SPACE.xl * 2 },
    loading: { gap: SPACE.m, marginTop: SPACE.l, alignItems: 'center' },
    body: { gap: SPACE.m, marginTop: SPACE.l },
    hero: { alignItems: 'center', gap: SPACE.xs },
    calories: {
      fontFamily: FONTS.displayExtraBold,
      fontSize: TYPE.hero,
      letterSpacing: -2,
      color: colors.ink,
      textAlign: 'center',
      minWidth: 200,
      padding: 0,
    },
    caloriesEditing: { borderBottomWidth: 2, borderBottomColor: colors.solid },
    editableRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    center: { textAlign: 'center' },
    link: { minHeight: HIT, justifyContent: 'center' },
    linkText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink, textDecorationLine: 'underline' },
    muted: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    value: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    card: {
      gap: SPACE.m,
      padding: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    macroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: HIT },
    macroLabel: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    dot: { width: SPACE.s, height: SPACE.s, borderRadius: SPACE.xs },
    water: { gap: SPACE.s },
    input: { flex: 0, fontSize: TYPE.body },
  });
}
