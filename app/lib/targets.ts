import { CARB_MULTIPLIERS, type Intensity } from './trainingConstants';

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export interface TargetInputs {
  weight: number; // kg
  height: number; // cm
  age: number;
  sex: Sex;
  activityLevel: ActivityLevel;
  targetWeight: number; // kg
  targetTimeframeWeeks: number;
}

export interface MacroTargets {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG?: number | null;
}

export interface CalculatedTargets extends MacroTargets {
  bmr: number;
  tdee: number;
  weeklyGoalRateKg: number;
  fiberG: number;
  showWarning: boolean;
}

/** The fields of a training_types row the math needs. */
export interface TrainingTypeLike {
  intensity?: Intensity | null;
}

export const SEX_OPTIONS: { v: Sex; label: string }[] = [
  { v: 'male', label: 'Male' },
  { v: 'female', label: 'Female' },
];
const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};
// kcal per kg of body fat - the standard metric approximation used to convert a
// weekly weight-change goal into a daily calorie adjustment.
const KCAL_PER_KG_FAT = 7700;

// Safe, sustainable bounds on the goal-driven calorie adjustment —
// applied regardless of what a user's own target-weight/timeframe
// inputs would imply, so "lose 15kg in 4 weeks" produces a safe plan
// instead of a crash diet. `showWarning` (below) still fires off the
// RAW requested rate, so the UI can tell the user their timeframe
// itself is unrealistic even though the number they're shown is capped.
const MAX_WEEKLY_LOSS_PCT_BODYWEIGHT = 0.01; // 1% bodyweight/week ceiling
const MIN_SURPLUS_KCAL = 250;
const MAX_SURPLUS_KCAL = 500;
const MIN_CALORIES_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };
const MIN_FIBER_G = 25;
const MAX_FIBER_G = 40;
const MIN_CARBS_G = 50;
// BMI threshold above which protein is scaled off an estimated lean body
// mass instead of total weight — 30 (not 25/"overweight") to match
// clinical obesity, since BMI alone can't separate fat mass from a
// simply heavier-but-not-obese frame.
const OBESITY_BMI_THRESHOLD = 30;

// Mifflin-St Jeor BMR -> activity-scaled TDEE -> calorie target adjusted
// for the weekly rate implied by (targetWeight - weight) /
// targetTimeframeWeeks, capped to a safe range either direction and
// floored at a sex-specific safe minimum. Protein scales off lean mass
// for BMI >= 30 (not total weight — see OBESITY_BMI_THRESHOLD); fat is
// at least 0.6 g/kg AND at least 25% of calories; carbs fill whatever's
// left down to a 50g floor; fiber is 14g/1000kcal clamped to 25-40g.
// Calories are always the LAST thing computed — derived from the final,
// rounded macros rather than kept as the earlier TDEE estimate — so the
// displayed calorie target and what the macro bars actually sum to can
// never drift apart, even when a macro floor overrides the pure TDEE
// math. See lib/__tests__/targets.test.mjs for the invariant check
// (protein×4 + carbs×4 + fat×9 ≈ calories) across 10 profiles.
export function calculateTargets({
  weight,
  height,
  age,
  sex,
  activityLevel,
  targetWeight,
  targetTimeframeWeeks,
}: TargetInputs): CalculatedTargets {
  const bmr = sex === 'male' ? 10 * weight + 6.25 * height - 5 * age + 5 : 10 * weight + 6.25 * height - 5 * age - 161;

  const tdee = bmr * (ACTIVITY_MULTIPLIERS[activityLevel] || ACTIVITY_MULTIPLIERS.sedentary);

  const weeklyGoalRateKg = (targetWeight - weight) / targetTimeframeWeeks;
  const rawDailyAdjustment = (weeklyGoalRateKg * KCAL_PER_KG_FAT) / 7;

  const maxDailyDeficit = (weight * MAX_WEEKLY_LOSS_PCT_BODYWEIGHT * KCAL_PER_KG_FAT) / 7;
  let dailyAdjustment = 0;
  if (rawDailyAdjustment < 0) {
    dailyAdjustment = Math.max(rawDailyAdjustment, -maxDailyDeficit);
  } else if (rawDailyAdjustment > 0) {
    dailyAdjustment = Math.min(Math.max(rawDailyAdjustment, MIN_SURPLUS_KCAL), MAX_SURPLUS_KCAL);
  }

  const calorieFloor = Math.max(bmr, MIN_CALORIES_KCAL[sex] ?? MIN_CALORIES_KCAL.female);
  const estimatedCalories = Math.max(tdee + dailyAdjustment, calorieFloor);

  const bmi = weight / (height / 100) ** 2;
  // Boer formula lean body mass — the standard estimate used here since
  // profile data has no directly-measured body-fat%.
  const leanMassEstimate =
    sex === 'male' ? 0.407 * weight + 0.267 * height - 19.2 : 0.252 * weight + 0.473 * height - 48.3;
  const referenceWeight = bmi >= OBESITY_BMI_THRESHOLD ? Math.min(leanMassEstimate, weight) : weight;

  const proteinPerKg = weeklyGoalRateKg < 0 ? 2.0 : weeklyGoalRateKg > 0 ? 1.8 : 1.6;
  const proteinG = Math.round(referenceWeight * proteinPerKg);

  const fatG = Math.round(Math.max((estimatedCalories * 0.25) / 9, weight * 0.6));

  const carbsG = Math.round(Math.max((estimatedCalories - proteinG * 4 - fatG * 9) / 4, MIN_CARBS_G));

  const calories = Math.round((proteinG * 4 + carbsG * 4 + fatG * 9) / 10) * 10;

  const fiberG = Math.round(Math.min(Math.max((calories / 1000) * 14, MIN_FIBER_G), MAX_FIBER_G));

  const warningThreshold = weight * MAX_WEEKLY_LOSS_PCT_BODYWEIGHT;
  const showWarning = Math.abs(weeklyGoalRateKg) > warningThreshold;

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    weeklyGoalRateKg,
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    showWarning,
  };
}

// Training-day carb adjustment — the one axis this touches. Protein and fat
// targets stay put (a day's training doesn't meaningfully change those the
// way it does glycogen/carb needs); calories are re-derived from the
// adjusted macros via the same Atwater-factor idiom already used for the
// nutrition cross-check in server/index.js's /find-recipes prompt, so the
// displayed calorie target always matches what the macro bars actually sum
// to.
//
// The day's intensity alone sets the multiplier (CARB_MULTIPLIERS). It always
// applies to the caller's BASE targets, never to an already-adjusted value,
// so switching intensity several times for the same day can't compound.

// `type` is a training_types row (or null/undefined for "not set"); returns
// 1 (no adjustment) when there's no type.
export function trainingCarbMultiplier(
  type: TrainingTypeLike | null | undefined,
  intensity?: Intensity | null,
): number {
  if (!type) return 1;
  return CARB_MULTIPLIERS[intensity || type.intensity || 'moderate'] ?? 1;
}

/** Whole-percent carb change for a day, e.g. 10 or -15. */
export function trainingCarbPercent(type: TrainingTypeLike | null | undefined, intensity?: Intensity | null): number {
  return Math.round((trainingCarbMultiplier(type, intensity) - 1) * 100);
}

/** "+10%", "0%", "−15%". */
export function formatCarbPercent(percent: number): string {
  if (percent > 0) return `+${percent}%`;
  if (percent < 0) return `\u2212${Math.abs(percent)}%`;
  return '0%';
}

// baseTargets = { calories, proteinG, carbsG, fatG, fiberG } — the same shape
// calculateTargets() returns. `type` is a training_types row (or null/
// undefined for "not set", in which case baseTargets is returned
// unchanged); `intensity` is the day's own dial, defaulting to the type's
// own suggested intensity when the caller doesn't have a more specific
// value yet.
export function applyTrainingDayAdjustment<T extends MacroTargets>(
  baseTargets: T,
  type: TrainingTypeLike | null | undefined,
  intensity?: Intensity | null,
): T {
  const multiplier = trainingCarbMultiplier(type, intensity);
  if (multiplier === 1) return baseTargets;
  const carbsG = Math.round(baseTargets.carbsG * multiplier);
  const calories = Math.round((baseTargets.proteinG * 4 + carbsG * 4 + baseTargets.fatG * 9) / 10) * 10;
  return { ...baseTargets, carbsG, calories };
}

/**
 * Whether an amount eaten meets a target, compared the way they are shown
 * (whole numbers), so the check on screen and the reward always agree.
 */
export function goalMet(eaten: number, target: number | null | undefined): boolean {
  if (target == null) return false;
  const goal = Math.round(target);
  return goal > 0 && Math.round(eaten) >= goal;
}
