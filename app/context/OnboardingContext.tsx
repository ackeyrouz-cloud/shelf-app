import React, { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { calculateTargets, targetsForSave, MIN_AGE, PACE_GAIN_PCT, PACE_LOSS_PCT, type ActivityLevel, type Sex, pacePlan } from '../lib/targets';
import { checkSplit, splitFromGrams, type Split } from '../lib/macroSplit';
import { saveProfileRow, type ProfilesClient } from '../lib/saveTargets';
import type { UnitSystem } from '../lib/bodyUnits';
import { mlToDisplay, displayToMl, displayUnitLabel } from '../lib/water';
import { useAuth } from './AuthContext';
import { markSetupLater } from '../lib/setupLater';
import { useProfile, type Profile } from './ProfileContext';

type Pace = 'gentle' | 'steady' | 'aggressive';
type Goal = NonNullable<Profile['goal']>;
export type SplitMode = 'recommended' | 'custom';

const OnboardingContext = createContext<OnboardingValue | undefined>(undefined);

// Scoped to the onboarding flow only (mounted by OnboardingNavigator, torn
// down once the profile is saved). Doubles as Settings → Edit Targets when
// a profile already exists: the same screens, prefilled with real values.
function useOnboardingState() {
  const { userId } = useAuth();
  const { profile, setProfile } = useProfile();

  // True whenever there's a complete existing profile to edit.
  const isEditingExisting = profile?.weight != null;

  // profiles.unit_system is the one source of truth for units across the
  // app. Editing an existing profile writes it straight away (optimistic,
  // rolled back on failure); first-time onboarding keeps it here and saves
  // it with the profile. Weight and height are always held in kg and cm.
  const [localUnit, setLocalUnit] = useState<UnitSystem>(() => profile?.unit_system ?? 'metric');
  const unitSystem: UnitSystem = isEditingExisting ? (profile?.unit_system ?? 'metric') : localUnit;
  const [unitError, setUnitError] = useState('');
  const setUnitSystem = async (next: UnitSystem) => {
    if (next === unitSystem) return;
    setUnitError('');
    if (!isEditingExisting || !profile || !userId) {
      setLocalUnit(next);
      return;
    }
    const previous = profile.unit_system;
    setProfile({ ...profile, unit_system: next });
    const { error } = await supabase.from('profiles').update({ unit_system: next }).eq('id', userId);
    if (error) {
      // Undo only the unit, on top of whatever the profile is now.
      const undo = setProfile as unknown as (fn: (p: Profile | null | undefined) => Profile | null | undefined) => void;
      undo((p) => (p ? { ...p, unit_system: previous } : p));
      setUnitError("Couldn't switch units. Check your connection and try again.");
    }
  };

  const [sex, setSex] = useState<Sex | ''>(() => profile?.sex ?? '');
  // Shelf is for adults: a profile saved before the 18+ minimum starts at 18
  // here (every Edit Targets entry point), and is saved only if they press
  // Save. ageRaised lets Review say so.
  const [age, setAge] = useState(() => Math.max(profile?.age ?? 30, MIN_AGE));
  // Only while the raised age is the one that will be saved.
  const ageRaised = profile?.age != null && profile.age < MIN_AGE && age === MIN_AGE;
  const [height, setHeight] = useState(() => profile?.height ?? 170);
  const [weight, setWeight] = useState(() => profile?.weight ?? 70);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel | ''>(() => profile?.activity_level ?? '');
  const [targetWeight, setTargetWeight] = useState(() => profile?.target_weight ?? 70);
  const [targetTimeframeWeeks, setTargetTimeframeWeeks] = useState(() => profile?.target_timeframe_weeks ?? 12);

  // Asked up front so the rest of the flow can branch off it. 'healthier'
  // is maintenance with lower-pressure copy, not a different calculation.
  const [goal, setGoal] = useState<Goal | ''>(() => profile?.goal ?? '');
  const needsPace = goal === 'lose' || goal === 'gain';
  const [pace, setPace] = useState<Pace>('steady');
  const [dietTags, setDietTags] = useState<string[]>(() => profile?.diet_tags ?? []);
  const [allergies, setAllergies] = useState<string[]>(() => profile?.allergies ?? []);
  // Full path: Goal, About you, Activity, TargetWeight, Pace, Review = 6.
  // Maintain/healthier skips TargetWeight and Pace = 4. Diet and training
  // are asked later, from Profile, so the first session stays short.
  const totalSteps = needsPace ? 6 : 4;

  // Calories typed by hand (null = use the calculated target).
  const [typedCalories, setTypedCalories] = useState<number | null>(() =>
    profile?.targets_custom ? (profile?.target_calories ?? null) : null,
  );
  // The macro split: Shelf's recommendation, or the user's own percentages.
  // Before custom splits existed, targets_custom meant "some target was
  // typed by hand". Those grams carry over as a custom split, so nothing the
  // user typed is lost on their next edit.
  const legacyTyped =
    !!profile?.targets_custom &&
    !profile?.macro_split_custom &&
    profile?.target_protein_g != null &&
    profile?.target_carbs_g != null &&
    profile?.target_fat_g != null;
  const [splitMode, setSplitMode] = useState<SplitMode>(() =>
    profile?.macro_split_custom || legacyTyped ? 'custom' : 'recommended',
  );
  const [customSplit, setCustomSplit] = useState<Split | null>(() => {
    if (
      profile?.macro_split_custom &&
      profile.macro_protein_pct != null &&
      profile.macro_carbs_pct != null &&
      profile.macro_fat_pct != null
    ) {
      return { protein: profile.macro_protein_pct, carbs: profile.macro_carbs_pct, fat: profile.macro_fat_pct };
    }
    if (legacyTyped) {
      return splitFromGrams({
        protein: profile!.target_protein_g!,
        carbs: profile!.target_carbs_g!,
        fat: profile!.target_fat_g!,
      });
    }
    return null;
  });

  // Held in ml; the screen converts for display, so switching units can
  // never reinterpret the number in the other unit.
  const waterUnitLabel = displayUnitLabel(unitSystem);
  const [waterMl, setWaterMl] = useState<number>(() => profile?.target_water_ml ?? 2000);
  const waterDisplay = Math.round(mlToDisplay(waterMl, unitSystem));
  const setWaterFromDisplay = (text: string) => {
    const v = parseFloat(text);
    setWaterMl(Number.isFinite(v) && v > 0 ? displayToMl(v, unitSystem) : NaN);
  };

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const inputs = useMemo(() => {
    if (
      !sex ||
      !activityLevel ||
      !(age >= MIN_AGE) ||
      !(height > 0) ||
      !(weight > 0) ||
      !(targetWeight > 0) ||
      !(targetTimeframeWeeks >= 1)
    ) {
      return null;
    }
    return { weight, height, age, sex, activityLevel, targetWeight, targetTimeframeWeeks, goal: goal || null };
  }, [sex, age, height, weight, activityLevel, targetWeight, targetTimeframeWeeks, goal]);

  const calculated = useMemo(() => (inputs ? calculateTargets(inputs) : null), [inputs]);

  // The split Shelf recommends for these stats, as whole percentages.
  const recommendedSplit = useMemo<Split | null>(
    () =>
      calculated
        ? splitFromGrams({ protein: calculated.proteinG, carbs: calculated.carbsG, fat: calculated.fatG })
        : null,
    [calculated],
  );
  const split = splitMode === 'custom' ? (customSplit ?? recommendedSplit) : recommendedSplit;

  // What a save would write right now: the screen shows exactly this.
  const preview = useMemo(
    () => (inputs ? targetsForSave(inputs, { mode: splitMode, split: split ?? undefined, typedCalories }) : null),
    [inputs, splitMode, split, typedCalories],
  );
  const direction = useMemo(() => {
    if (!calculated) return 'maintain' as const;
    if (goal === 'lose' || goal === 'gain' || goal === 'maintain') return goal;
    if (goal === 'healthier') return 'maintain' as const;
    return calculated.weeklyGoalRateKg < 0 ? 'lose' : calculated.weeklyGoalRateKg > 0 ? 'gain' : 'maintain';
  }, [calculated, goal]);
  const splitCheck = useMemo(
    () => (preview && split && splitMode === 'custom' ? checkSplit(split, preview.calories, weight, direction) : null),
    [preview, split, splitMode, weight, direction],
  );

  const chooseSplitMode = (mode: SplitMode) => {
    setSplitMode(mode);
    if (mode === 'custom' && !customSplit && recommendedSplit) setCustomSplit(recommendedSplit);
  };
  const resetToRecommended = () => {
    setSplitMode('recommended');
    setCustomSplit(null);
  };

  // Weekly rate each pace tier implies, as a share of bodyweight for both
  // loss and gain (lib/targets). calculateTargets' own caps hold either way.
  const weeklyRateForPace = (paceKey: Pace, atWeight = weight, atTargetWeight = targetWeight) =>
    atWeight * (atTargetWeight < atWeight ? PACE_LOSS_PCT[paceKey] : PACE_GAIN_PCT[paceKey]);

  // Whole weeks for a tier and the real rate they give; the Pace screen
  // shows this rate, so it always matches what the targets use.
  const planForPace = (paceKey: Pace) => pacePlan(weight, targetWeight, weeklyRateForPace(paceKey));

  const applyPace = (paceKey: Pace) => {
    setPace(paceKey);
    if (!(Math.abs(targetWeight - weight) > 0)) return;
    setTargetTimeframeWeeks(planForPace(paceKey).weeks);
  };

  // Maintain/healthier never ask for a target weight or pace.
  const applyMaintainTarget = () => {
    setTargetWeight(weight);
    setTargetTimeframeWeeks(12);
  };

  // Returns true on success. Editing an existing profile is optimistic: the
  // new targets show at once and roll back if the save fails. First-time
  // onboarding waits for the save, since RootNavigator moves on as soon as
  // a complete profile exists.
  const save = async () => {
    const finalWaterMl = waterMl;
    if (!(finalWaterMl > 0)) {
      setSaveError('Enter a water goal as a number.');
      return false;
    }
    if (!inputs || !preview || !userId) {
      setSaveError('Some answers are missing. Go back and check each step.');
      return false;
    }
    if (preview.belowFloor) {
      setSaveError(`Shelf keeps daily calories at ${preview.floor.toLocaleString()} or more for your stats.`);
      return false;
    }
    if (splitCheck?.hard.length) {
      setSaveError(splitCheck.hard[0].message);
      return false;
    }
    setSaveError('');
    setSaving(true);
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
      target_water_ml: finalWaterMl,
      unit_system: unitSystem,
      ...preview.row,
    };
    const before = profile;
    if (isEditingExisting && profile) setProfile({ ...profile, ...row } as Profile);
    const result = await saveProfileRow<Profile>(supabase as unknown as ProfilesClient, row);
    setSaving(false);
    if (!result.ok) {
      if (isEditingExisting) setProfile(before);
      setSaveError(
        result.reason === 'split-unavailable'
          ? "Custom splits aren't switched on for this account yet. Your targets weren't changed."
          : "Couldn't save your targets. Nothing changed; check your connection and try again.",
      );
      return false;
    }
    // A new account: diet and training are offered later, on Profile.
    if (!isEditingExisting) await markSetupLater(userId);
    setProfile(result.profile);
    return true;
  };

  return {
    isEditingExisting,
    unitSystem,
    setUnitSystem,
    unitError,
    sex,
    setSex,
    age,
    setAge,
    ageRaised,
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
    planForPace,
    dietTags,
    setDietTags,
    allergies,
    setAllergies,
    targetWeight,
    setTargetWeight,
    targetTimeframeWeeks,
    setTargetTimeframeWeeks,
    calculated,
    preview,
    typedCalories,
    setTypedCalories,
    splitMode,
    chooseSplitMode,
    split,
    setCustomSplit,
    recommendedSplit,
    resetToRecommended,
    splitCheck,
    direction,
    waterMl,
    waterDisplay,
    setWaterFromDisplay,
    waterUnitLabel,
    saving,
    saveError,
    save,
  };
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
