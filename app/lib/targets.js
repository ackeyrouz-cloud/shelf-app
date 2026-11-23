import { INTENSITY_SCALARS } from './trainingTypes';

export const SEX_OPTIONS = [
  { v: 'male', label: 'Male' },
  { v: 'female', label: 'Female' },
];
const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};
// kcal per kg of body fat - the standard metric approximation used to convert a
// weekly weight-change goal into a daily calorie adjustment.
const KCAL_PER_KG_FAT = 7700;

// Mifflin-St Jeor BMR -> activity-scaled TDEE -> calorie target adjusted for the
// weekly rate implied by (targetWeight - weight) / targetTimeframeWeeks, floored at
// BMR so it never recommends eating below resting energy needs. Macros: protein by
// g/kg bodyweight (scaled by goal direction), fat as a % of calories with a g/kg
// floor, carbs fill the remainder with a floor, fiber per the USDA 14g/1000kcal
// guideline with a floor. When a floor overrides the pure math, the macros' calories
// can sum to slightly more than target_calories - that's intentional, not a bug.
export function calculateTargets({ weight, height, age, sex, activityLevel, targetWeight, targetTimeframeWeeks }) {
  const bmr = sex === 'male'
    ? 10 * weight + 6.25 * height - 5 * age + 5
    : 10 * weight + 6.25 * height - 5 * age - 161;

  const tdee = bmr * (ACTIVITY_MULTIPLIERS[activityLevel] || ACTIVITY_MULTIPLIERS.sedentary);

  const weeklyGoalRateKg = (targetWeight - weight) / targetTimeframeWeeks;
  const dailyAdjustment = (weeklyGoalRateKg * KCAL_PER_KG_FAT) / 7;

  const calories = Math.max(tdee + dailyAdjustment, bmr);

  const proteinPerKg = weeklyGoalRateKg < 0 ? 2.0 : weeklyGoalRateKg > 0 ? 1.8 : 1.6;
  const proteinG = weight * proteinPerKg;

  const fatG = Math.max((calories * 0.25) / 9, weight * 0.5);

  const carbsG = Math.max((calories - proteinG * 4 - fatG * 9) / 4, 50);

  const fiberG = Math.max((calories / 1000) * 14, 20);

  const warningThreshold = weight * 0.01;
  const showWarning = Math.abs(weeklyGoalRateKg) > warningThreshold;

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    weeklyGoalRateKg,
    calories: Math.round(calories / 10) * 10,
    proteinG: Math.round(proteinG),
    carbsG: Math.round(carbsG),
    fatG: Math.round(fatG),
    fiberG: Math.round(fiberG),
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
// Two independent axes combine multiplicatively: the chosen type's own
// carb_multiplier (a muscle-group/activity baseline, e.g. Legs runs higher
// than Push) times that specific day's intensity scalar (see
// lib/trainingTypes.js's INTENSITY_SCALARS — "Rest" intensity pulls the
// result back down toward a true rest day even if a muscle-group type is
// still selected; "Hard" pushes it up further). Neither axis alone decides
// the outcome.

// `type` is a training_types row (or null/undefined for "not set"); returns
// 1 (no adjustment) when there's no type. Exposed separately from
// applyTrainingDayAdjustment so callers that only need the percentage (the
// Training card's "carbs +25%" summary line) don't have to re-derive it
// from a full targets object.
export function trainingCarbMultiplier(type, intensity) {
  if (!type) return 1;
  const resolvedIntensity = intensity || type.intensity || 'moderate';
  return Number(type.carb_multiplier) * (INTENSITY_SCALARS[resolvedIntensity] ?? 1);
}

// baseTargets = { calories, proteinG, carbsG, fatG, fiberG } — the same shape
// calculateTargets() returns. `type` is a training_types row (or null/
// undefined for "not set", in which case baseTargets is returned
// unchanged); `intensity` is the day's own dial, defaulting to the type's
// own suggested intensity when the caller doesn't have a more specific
// value yet.
export function applyTrainingDayAdjustment(baseTargets, type, intensity) {
  const multiplier = trainingCarbMultiplier(type, intensity);
  if (multiplier === 1) return baseTargets;
  const carbsG = Math.round(baseTargets.carbsG * multiplier);
  const calories = Math.round((baseTargets.proteinG * 4 + carbsG * 4 + baseTargets.fatG * 9) / 10) * 10;
  return { ...baseTargets, carbsG, calories };
}
