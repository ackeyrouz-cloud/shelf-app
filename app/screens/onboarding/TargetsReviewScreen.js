import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { SpringPressable } from '../../components/SpringPressable';
import { FilterBlock } from '../../components/FilterBlock';
import { QuestionHeader } from '../../components/QuestionHeader';
import { PrimaryButton } from '../../components/PrimaryButton';
import { MacroRing } from '../../components/MacroRing';
import { MacroBar } from '../../components/MacroBar';
import { HARVEST_GRADIENT, HARVEST_GRADIENT_START, HARVEST_GRADIENT_END } from '../../theme/gradients';
import { FONTS } from '../../theme/fonts';
import { useOnboarding } from '../../context/OnboardingContext';

// A deliberate beat before the numbers appear — the math itself is
// instant (plain client-side arithmetic from the already-collected
// profile inputs, nothing async), but revealing it immediately reads as
// nothing happened at all. Held just long enough to feel like a
// calculation, then the ring/bars/form fade up together with one
// success haptic — the "ta-da" moment for a number every onboarding
// flow builds toward.
const REVEAL_DELAY = 850;

function CalculatingPlaceholder({ colors }) {
  const pulse = useSharedValue(0.6);
  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.6, { duration: 500, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value, transform: [{ scale: 0.9 + pulse.value * 0.1 }] }));

  return (
    <View style={{ alignItems: 'center', marginTop: 32, marginBottom: 32, gap: 14 }}>
      <Animated.View
        style={[
          { width: 64, height: 64, borderRadius: 32, overflow: 'hidden', backgroundColor: HARVEST_GRADIENT[0] },
          style,
        ]}
      >
        <LinearGradient
          colors={HARVEST_GRADIENT}
          start={HARVEST_GRADIENT_START}
          end={HARVEST_GRADIENT_END}
          style={{ flex: 1 }}
        />
      </Animated.View>
      <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 13, color: colors.inkMuted }}>
        Calculating your targets…
      </Text>
    </View>
  );
}

export function TargetsReviewScreen({ navigation }) {
  const {
    isEditingExisting,
    calculated,
    caloriesInput,
    setCaloriesInput,
    proteinInput,
    setProteinInput,
    carbsInput,
    setCarbsInput,
    fatInput,
    setFatInput,
    fiberInput,
    setFiberInput,
    waterInput,
    setWaterInput,
    waterUnitLabel,
    saving,
    saveError,
    save,
    totalSteps,
  } = useOnboarding();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setRevealed(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, REVEAL_DELAY);
    return () => clearTimeout(timer);
  }, []);

  const calories = parseFloat(caloriesInput) || 0;
  const protein = parseFloat(proteinInput) || 0;
  const carbs = parseFloat(carbsInput) || 0;
  const fat = parseFloat(fatInput) || 0;

  const handleSave = async () => {
    const ok = await save();
    // Editing from Settings: pop the modal back to wherever it was opened
    // from. First-time onboarding: nothing to do, RootNavigator's own gate
    // swaps away from Onboarding automatically once the profile updates.
    if (ok && isEditingExisting) {
      navigation.getParent()?.goBack();
    }
  };

  return (
    <SafeAreaView style={common.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <QuestionHeader
            step={totalSteps}
            totalSteps={totalSteps}
            onBack={() => navigation.goBack()}
            title="Your daily targets"
            subtitle={`Based on an estimated maintenance of ${calculated ? calculated.tdee : '—'} kcal/day. Adjust any number below before saving.`}
          />

          {calculated?.looksHigh && (
            <View style={[common.card, { marginTop: 16, gap: 8 }]}>
              <Text style={[common.tagline, { marginTop: 0, color: colors.ink }]}>
                This looks high for your stats. Check your activity level.
              </Text>
              <SpringPressable
                onPress={() => navigation.navigate('Activity')}
                haptic={null}
                style={{ minHeight: 44, justifyContent: 'center' }}
                accessibilityRole="button"
                accessibilityLabel="Check activity level"
              >
                <Text style={[common.ghostButtonText, { textDecorationLine: 'underline' }]}>Check activity level</Text>
              </SpringPressable>
            </View>
          )}

          {calculated?.showWarning && (
            <View style={common.errorBox}>
              <Text style={common.errorText}>
                This rate may be too aggressive and isn't generally recommended — consider a slower pace or consult a
                doctor.
              </Text>
            </View>
          )}

          {!revealed ? (
            <CalculatingPlaceholder colors={colors} />
          ) : (
            <Animated.View entering={FadeInUp.duration(380)}>
              <View style={{ alignItems: 'center', marginTop: 20, marginBottom: 8 }}>
                <MacroRing value={calories} />
              </View>

              <View style={{ marginTop: 12 }}>
                <MacroBar
                  label="Protein"
                  grams={protein}
                  kcalPerGram={4}
                  totalCalories={calories}
                  color={colors.protein}
                />
                <MacroBar label="Carbs" grams={carbs} kcalPerGram={4} totalCalories={calories} color={colors.carbs} />
                <MacroBar label="Fat" grams={fat} kcalPerGram={9} totalCalories={calories} color={colors.fat} />
              </View>

              <View style={[common.card, { marginTop: 24 }]}>
                <FilterBlock title="Daily calories">
                  <TextInput
                    style={common.input}
                    keyboardType="number-pad"
                    value={caloriesInput}
                    onChangeText={setCaloriesInput}
                    accessibilityLabel="Daily calories"
                  />
                </FilterBlock>
                <Text
                  style={{
                    fontFamily: FONTS.bodyRegular,
                    fontSize: 11.5,
                    color: colors.inkMuted,
                    marginTop: 6,
                    marginLeft: 2,
                  }}
                >
                  Your maintenance level, adjusted for your goal and pace.
                </Text>

                <FilterBlock title="Protein (g)" style={{ marginTop: 16 }}>
                  <TextInput
                    style={common.input}
                    keyboardType="number-pad"
                    value={proteinInput}
                    onChangeText={setProteinInput}
                    accessibilityLabel="Protein in grams"
                  />
                </FilterBlock>
                <Text
                  style={{
                    fontFamily: FONTS.bodyRegular,
                    fontSize: 11.5,
                    color: colors.inkMuted,
                    marginTop: 6,
                    marginLeft: 2,
                  }}
                >
                  Keeps muscle while your weight changes — scaled to your goal.
                </Text>

                <FilterBlock title="Carbs (g)" style={{ marginTop: 16 }}>
                  <TextInput
                    style={common.input}
                    keyboardType="number-pad"
                    value={carbsInput}
                    onChangeText={setCarbsInput}
                    accessibilityLabel="Carbs in grams"
                  />
                </FilterBlock>
                <Text
                  style={{
                    fontFamily: FONTS.bodyRegular,
                    fontSize: 11.5,
                    color: colors.inkMuted,
                    marginTop: 6,
                    marginLeft: 2,
                  }}
                >
                  Fills what's left after protein and fat — goes up on training days.
                </Text>

                <FilterBlock title="Fat (g)" style={{ marginTop: 16 }}>
                  <TextInput
                    style={common.input}
                    keyboardType="number-pad"
                    value={fatInput}
                    onChangeText={setFatInput}
                    accessibilityLabel="Fat in grams"
                  />
                </FilterBlock>
                <Text
                  style={{
                    fontFamily: FONTS.bodyRegular,
                    fontSize: 11.5,
                    color: colors.inkMuted,
                    marginTop: 6,
                    marginLeft: 2,
                  }}
                >
                  At least 25% of calories — needed for hormone health.
                </Text>

                <FilterBlock title="Fiber (g)" style={{ marginTop: 16 }}>
                  <TextInput
                    style={common.input}
                    keyboardType="number-pad"
                    value={fiberInput}
                    onChangeText={setFiberInput}
                    accessibilityLabel="Fiber in grams"
                  />
                </FilterBlock>
                <Text
                  style={{
                    fontFamily: FONTS.bodyRegular,
                    fontSize: 11.5,
                    color: colors.inkMuted,
                    marginTop: 6,
                    marginLeft: 2,
                  }}
                >
                  14g per 1,000 calories, the standard dietary guideline.
                </Text>
                {isEditingExisting && (
                  <FilterBlock title={`Daily water goal (${waterUnitLabel})`} style={{ marginTop: 16 }}>
                    <TextInput
                      style={common.input}
                      keyboardType="number-pad"
                      value={waterInput}
                      onChangeText={setWaterInput}
                      accessibilityLabel={`Daily water goal in ${waterUnitLabel}`}
                    />
                  </FilterBlock>
                )}
              </View>

              <PrimaryButton
                label={saving ? 'Saving…' : isEditingExisting ? 'Save targets' : 'Save and continue'}
                onPress={handleSave}
                disabled={saving}
              />

              {saving && <ActivityIndicator style={{ marginTop: 16 }} color={colors.primary} />}
            </Animated.View>
          )}
          {!!saveError && (
            <View style={common.errorBox}>
              <Text style={common.errorText}>{saveError}</Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
