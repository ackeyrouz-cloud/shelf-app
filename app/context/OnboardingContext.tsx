import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { calculateTargets, TARGETS_VERSION, type ActivityLevel, type Sex } from '../lib/targets';
import { mlToDisplay, displayToMl, displayUnitLabel } from '../lib/water';
import { useAuth } from './AuthContext';
import { useProfile, type Profile } from './ProfileContext';

type Pace = 'gentle' | 'steady' | 'aggressive';
type Goal = NonNullable<Profile['goal']>;

const OnboardingContext = createContext<OnboardingValue | undefined>(undefined);

// Scoped to the onboarding flow only (mounted by OnboardingNavigator, torn
// down once the profile is saved) — this is deliberately not a global
// context like Auth/Profile/Pantry. Doubles as the "edit targets" flow when
// entered from Settings with an existing profile already loaded: the same
// screens, prefilled with real values instead of defaults, ending at the
// same override-capable review screen.
function useOnboardingState() {
  const { userId } = useAuth();
  const { profile, setProfile } = useProfile();

  // True whenever there's a complete existing profile to edit (i.e. this
  // mount came from Settings' "Recalculate Targets", not first-time signup).
  const isEditingExisting = profile?.weight != null;

  // Display-only — weight/height are still always stored in kg/cm (see
  // lib/measurements.js). Defaults to metric during first-time onboarding,
  // before a profile row (and therefore a saved preference) exists; the
  // setting itself only lives in Settings, not as an onboarding question.
  const unitSystem = profile?.unit_system ?? 'metric';

  // Wheel-picker fields get sane defaults so the highlighted value and the
  // Continue button always agree — there's no "nothing selected" state for
  // a wheel the way there is for an unselected chip. When editing an
  // existing profile, seed from its real values instead.
  const [sex, setSex] = useState<Sex | ''>(() => profile?.sex ?? '');
  const [age, setAge] = useState(() => profile?.age ?? 30);
  const [height, setHeight] = useState(() => profile?.height ?? 170);
  const [weight, setWeight] = useState(() => profile?.weight ?? 70);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | ''>(() => profile?.activity_level ?? '');
  const [targetWeight, setTargetWeight] = useState(() => profile?.target_weight ?? 70);
  const [targetTimeframeWeeks, setTargetTimeframeWeeks] = useState(() => profile?.target_timeframe_weeks ?? 12);

  // "Lose fat" / "Maintain" / "Build muscle" / "Eat healthier" — asked up
  // front so the rest of the flow (whether TargetWeight/Pace even need to
  // be shown) can branch off it, and so goal-specific copy ("why protein
  // is higher while losing") has something to key off. 'healthier' is
  // framed as maintenance with lower-pressure copy, not a different
  // calculation — this is a tracking app; the framing is what changes.
  const [goal, setGoal] = useState<Goal | ''>(() => profile?.goal ?? '');
  const needsPace = goal === 'lose' || goal === 'gain';
  const [pace, setPace] = useState<Pace>('steady');
  const [dietTags, setDietTags] = useState<string[]>(() => profile?.diet_tags ?? []);
  const [allergies, setAllergies] = useState<string[]>(() => profile?.allergies ?? []);
  // Full path: Goal, Sex, Age, Height, Weight, Activity, Diet,
  // TargetWeight, Pace, TrainingSetup, Review = 11. Maintain/healthier
  // skips TargetWeight + Pace (target auto-set to current weight) = 9.
  const totalSteps = needsPace ? 11 : 9;

  // Editable target overrides — undefined until the review screen seeds them
  // from the calculated baseline, matching the original "adjust before saving" behavior.
  const [caloriesInput, setCaloriesInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [carbsInput, setCarbsInput] = useState('');
  const [fatInput, setFatInput] = useState('');
  const [fiberInput, setFiberInput] = useState('');

  // Water goal is only editable from Settings (isEditingExisting), never
  // shown during first-time onboarding — but it's still part of every save,
  // seeded here so a first-time save writes a sensible default rather than
  // needing a special case.
  const waterUnitLabel = displayUnitLabel(unitSystem);
  const [waterInput, setWaterInput] = useState(() =>
    String(Math.round(mlToDisplay(profile?.target_water_ml ?? 2000, unitSystem))),
  );

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const calculated = useMemo(() => {
    if (
      !sex ||
      !activityLevel ||
      !(age > 0) ||
      !(height > 0) ||
      !(weight > 0) ||
      !(targetWeight > 0) ||
      !(targetTimeframeWeeks >= 1)
    ) {
      return null;
    }
    return calculateTargets({
      weight,
      height,
      age,
      sex,
      activityLevel,
      targetWeight,
      targetTimeframeWeeks,
      goal: goal || null,
    });
  }, [sex, age, height, weight, activityLevel, targetWeight, targetTimeframeWeeks, goal]);

  // Weekly rate each pace tier implies — loss scales with bodyweight
  // (a flat kg/week rate doesn't make sense across very different
  // starting weights), gain uses a flat kg/week since lean-gain rates
  // don't scale with bodyweight the same way. Both stay inside
  // calculateTargets' own safety caps (1% bodyweight/week loss, 250-500
  // kcal surplus for gain) regardless of what this implies — this just
  // picks WHERE within the safe range the user lands.
  const PACE_LOSS_PCT_PER_WEEK: Record<Pace, number> = { gentle: 0.0025, steady: 0.005, aggressive: 0.0075 };
  const PACE_GAIN_KG_PER_WEEK: Record<Pace, number> = { gentle: 0.1, steady: 0.2, aggressive: 0.35 };

  const weeklyRateForPace = (paceKey: Pace, atWeight = weight, atTargetWeight = targetWeight) =>
    atTargetWeight < atWeight ? atWeight * PACE_LOSS_PCT_PER_WEEK[paceKey] : PACE_GAIN_KG_PER_WEEK[paceKey];

  const applyPace = (paceKey: Pace) => {
    setPace(paceKey);
    const diffKg = Math.abs(targetWeight - weight);
    if (!(diffKg > 0)) return;
    const weeks = Math.max(1, Math.round(diffKg / weeklyRateForPace(paceKey)));
    setTargetTimeframeWeeks(weeks);
  };

  // Maintain/healthier never ask for a target weight or pace — target
  // defaults to current weight (weeklyGoalRateKg resolves to 0, so
  // calculateTargets' goal-adjustment math is a no-op) with a filler
  // timeframe that's never actually used in that case.
  const applyMaintainTarget = () => {
    setTargetWeight(weight);
    setTargetTimeframeWeeks(12);
  };

  const seedInputsFromCalculated = () => {
    if (!calculated) return;
    setCaloriesInput(String(calculated.calories));
    setProteinInput(String(calculated.proteinG));
    setCarbsInput(String(calculated.carbsG));
    setFatInput(String(calculated.fatG));
    setFiberInput(String(calculated.fiberG));
  };

  // Returns true on success, false on failure — callers only need this to
  // decide whether to navigate afterward (the edit-from-Settings case);
  // first-time onboarding ignores the return value since RootNavigator's
  // gate transitions automatically once profile updates.
  const save = async () => {
    const finalCalories = parseFloat(caloriesInput);
    const finalProtein = parseFloat(proteinInput);
    const finalCarbs = parseFloat(carbsInput);
    const finalFat = parseFloat(fatInput);
    const finalFiber = parseFloat(fiberInput);
    if ([finalCalories, finalProtein, finalCarbs, finalFat, finalFiber].some((n) => !(n >= 0))) {
      setSaveError('Enter valid numbers for all targets.');
      return false;
    }
    const finalWaterMl = displayToMl(parseFloat(waterInput), unitSystem);
    if (!(finalWaterMl > 0)) {
      setSaveError('Enter a valid water goal.');
      return false;
    }
    if (!calculated || !userId) {
      setSaveError('Some answers are missing. Go back and check each step.');
      return false;
    }
    setSaveError('');
    setSaving(true);
    // Typed-in numbers are the user's own: mark them so the automatic
    // formula refresh never overwrites them.
    const custom =
      Math.round(finalCalories) !== calculated.calories ||
      Math.round(finalProtein) !== calculated.proteinG ||
      Math.round(finalCarbs) !== calculated.carbsG ||
      Math.round(finalFat) !== calculated.fatG ||
      Math.round(finalFiber) !== calculated.fiberG;
    const row = {
      id: userId,
      weight,
      height,
      age,
      sex,
      activity_level: activityLevel,
      goal: goal || null,
      diet_tags: dietTags,
      allergies,
      target_weight: targetWeight,
      target_timeframe_weeks: targetTimeframeWeeks,
      weekly_goal_rate: calculated.weeklyGoalRateKg,
      target_calories: finalCalories,
      target_protein_g: finalProtein,
      target_carbs_g: finalCarbs,
      target_fat_g: finalFat,
      target_fiber_g: finalFiber,
      target_water_ml: finalWaterMl,
      targets_version: TARGETS_VERSION,
      targets_custom: custom,
    };
    let { data, error: saveErr } = await supabase.from('profiles').upsert(row).select().single();
    // Before the targets_version migration runs, save without the new columns.
    if (saveErr?.code === '42703' || /targets_(version|custom)/.test(saveErr?.message ?? '')) {
      const { targets_version: _v, targets_custom: _c, ...withoutNew } = row;
      ({ data, error: saveErr } = await supabase.from('profiles').upsert(withoutNew).select().single());
    }
    if (saveErr) {
      setSaveError("Couldn't save your profile. Check your connection and try again.");
      setSaving(false);
      return false;
    }
    setProfile(data);
    setSaving(false);
    return true;
  };

  const value = {
    isEditingExisting,
    unitSystem,
    sex,
    setSex,
    age,
    setAge,
    height,
    setHeight,
    weight,
    setWeight,
    activityLevel,
    setActivityLevel,
    goal,
    setGoal,
    needsPace,
    totalSteps,
    pace,
    applyPace,
    applyMaintainTarget,
    weeklyRateForPace,
    dietTags,
    setDietTags,
    allergies,
    setAllergies,
    targetWeight,
    setTargetWeight,
    targetTimeframeWeeks,
    setTargetTimeframeWeeks,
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
    seedInputsFromCalculated,
    saving,
    saveError,
    save,
  };

  return value;
}

export type OnboardingValue = ReturnType<typeof useOnboardingState>;

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const value = useOnboardingState();
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingValue {
  const ctx = useContext(OnboardingContext);
  if (ctx === undefined) throw new Error('useOnboarding must be used within an OnboardingProvider');
  return ctx;
}
