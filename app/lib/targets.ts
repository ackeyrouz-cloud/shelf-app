import { CARB_MULTIPLIERS, type Intensity } from './trainingConstants';
import { gramsFromSplit, splitFromGrams, type Split } from './macroSplit';
import { kgToLb } from './bodyUnits';

export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export type Goal = 'lose' | 'maintain' | 'gain' | 'healthier';
/** Which way the plan pushes bodyweight; decides protein and the carb cap. */
export type Direction = 'lose' | 'maintain' | 'gain';

export interface TargetInputs {
  weight: number; // kg
  height: number; // cm
  age: number;
  sex: Sex;
  activityLevel: ActivityLevel;
  targetWeight: number; // kg
  targetTimeframeWeeks: number;
  /** The onboarding goal. Absent on old profiles: the weight change decides. */
  goal?: Goal | null;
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
  /** The calorie estimate the macros were split from (before any cap). */
  estimatedCalories: number;
  /** Macros hit their caps before holding the estimate (see MacroSplit). */
  capped: boolean;
  /** Estimated daily energy per kg of bodyweight. */
  tdeePerKg: number;
  /** The estimate looks high for these stats: ask about activity level. */
  looksHigh: boolean;
}

/** The fields of a training_types row the math needs. */
export interface TrainingTypeLike {
  intensity?: Intensity | null;
}

/** Shelf is for adults: onboarding and Edit Targets start the age wheel here. */
export const MIN_AGE = 18;
/** Oldest age the wheel offers. */
export const MAX_AGE = 100;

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

/**
 * Bump whenever the targets formula changes. Saved targets carry the version
 * they were made with, and older ones are recomputed on app start (see
 * refreshedTargets), so a formula fix reaches everyone, not just new saves.
 * v1: protein by bodyweight first, fat 25-30% with a 0.6 g/kg floor, carbs
 * capped by g/kg, surplus to protein then fat.
 * v2: carbs never pass their cap; an estimate the caps can't hold is flagged.
 */
export const TARGETS_VERSION = 2;

// Safe, sustainable bounds on the goal-driven calorie adjustment, applied
// whatever a user's target weight and timeframe imply, so "lose 15 kg in 4
// weeks" produces a safe plan instead of a crash diet. `showWarning` still
// fires off the RAW requested rate, so the UI can say the timeframe itself
// is unrealistic even though the number shown is capped.
const MAX_WEEKLY_LOSS_PCT_BODYWEIGHT = 0.01; // 1% bodyweight/week ceiling
const MIN_SURPLUS_KCAL = 250;
const MAX_SURPLUS_KCAL = 500;
const MIN_CALORIES_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };
const MIN_FIBER_G = 25;
const MAX_FIBER_G = 40;
const FIBER_G_PER_1000_KCAL = 14;
const MIN_CARBS_G = 50;
// BMI threshold above which protein is scaled off an estimated lean body
// mass instead of total weight: 30 (clinical obesity), since BMI alone
// can't separate fat mass from a heavier, not-obese frame.
const OBESITY_BMI_THRESHOLD = 30;

// Macro rules, per kg of (reference) bodyweight.
const PROTEIN_G_PER_KG: Record<Direction, number> = { lose: 2.0, maintain: 1.6, gain: 1.8 };
const PROTEIN_MAX_G_PER_KG = 2.2;
const FAT_MIN_SHARE = 0.25;
const FAT_MAX_SHARE = 0.3;
const FAT_MIN_G_PER_KG = 0.6;
// Carbs fill the rest, but not past this: beyond it, extra calories go to
// protein (up to 2.2 g/kg) and then fat (up to 30%) instead.
const CARBS_MAX_G_PER_KG: Record<Direction, number> = { lose: 4, maintain: 5, gain: 6 };
// Daily energy above this per kg of bodyweight is rare outside elite
// endurance sport; past it the estimate is more likely an over-picked
// activity level than a real need.
export const TDEE_MAX_KCAL_PER_KG = 45;

// Rounding leftovers under this don't count as "didn't fit".
const CAPPED_TOLERANCE_KCAL = 20;

export interface MacroInputs {
  calories: number;
  /** Bodyweight, kg: the fat floor and the carb cap use it. */
  weight: number;
  /** Weight protein is scaled off (lean mass above BMI 30); defaults to weight. */
  proteinWeight?: number;
  direction: Direction;
}

/** Whole grams; `calories` is their exact Atwater sum, rounded to 10. */
export interface MacroSplit {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  /**
   * True when the requested calories didn't fit inside every macro's cap,
   * so `calories` is lower than asked: the estimate looks too high for this
   * person and should be shown as a question, not followed.
   */
  capped: boolean;
}

/**
 * Splits a calorie target into macros:
 * 1. Protein from bodyweight for the goal (lose 2.0, maintain 1.6, gain 1.8 g/kg).
 * 2. Fat 25% of calories, never under 0.6 g/kg.
 * 3. Carbs get the rest, capped at 4 / 5 / 6 g/kg (lose / maintain / gain).
 * 4. Calories left over by the cap go to protein (up to 2.2 g/kg), then to
 *    fat (up to 30%). If even that can't hold them, nothing passes its cap:
 *    the rest is dropped and `capped` is set, because an estimate that big
 *    for this body more likely means the activity level is set too high.
 * 5. Carbs never drop under 50 g. Calories are then re-derived from the
 *    rounded macros (P×4 + C×4 + F×9), so the ring and the bars agree.
 * Fiber is 14 g per 1,000 kcal, clamped to 25-40 g.
 */
export function macrosForCalories({ calories, weight, proteinWeight = weight, direction }: MacroInputs): MacroSplit {
  let capped = false;
  let protein = proteinWeight * PROTEIN_G_PER_KG[direction];
  let fat = Math.max((calories * FAT_MIN_SHARE) / 9, weight * FAT_MIN_G_PER_KG);
  let carbs = (calories - protein * 4 - fat * 9) / 4;

  const carbCap = weight * CARBS_MAX_G_PER_KG[direction];
  if (carbs > carbCap) {
    let extraKcal = (carbs - carbCap) * 4;
    carbs = carbCap;
    const toProtein = Math.min(extraKcal, Math.max(0, (proteinWeight * PROTEIN_MAX_G_PER_KG - protein) * 4));
    protein += toProtein / 4;
    extraKcal -= toProtein;
    const toFat = Math.min(extraKcal, Math.max(0, ((calories * FAT_MAX_SHARE) / 9 - fat) * 9));
    fat += toFat / 9;
    extraKcal -= toFat;
    capped = extraKcal > CAPPED_TOLERANCE_KCAL;
    if (capped) {
      // The target shrinks to what the caps hold, so fat is 30% of THAT
      // total (protein and carbs at their caps): total = (P×4 + C×4) / 0.7.
      const total = (protein * 4 + carbs * 4) / (1 - FAT_MAX_SHARE);
      fat = Math.max((total * FAT_MAX_SHARE) / 9, weight * FAT_MIN_G_PER_KG);
    }
  }
  carbs = Math.max(carbs, MIN_CARBS_G);

  const proteinG = Math.round(protein);
  const carbsG = Math.round(carbs);
  const fatG = Math.round(fat);
  const total = Math.round((proteinG * 4 + carbsG * 4 + fatG * 9) / 10) * 10;
  const fiberG = Math.round(Math.min(Math.max((total / 1000) * FIBER_G_PER_1000_KCAL, MIN_FIBER_G), MAX_FIBER_G));
  return { calories: total, proteinG, carbsG, fatG, fiberG, capped };
}

function directionFor(goal: Goal | null | undefined, weeklyGoalRateKg: number): Direction {
  if (goal === 'lose' || goal === 'gain' || goal === 'maintain') return goal;
  if (goal === 'healthier') return 'maintain';
  if (weeklyGoalRateKg < 0) return 'lose';
  if (weeklyGoalRateKg > 0) return 'gain';
  return 'maintain';
}

// Mifflin-St Jeor BMR, times the activity multiplier, plus a goal adjustment
// capped to a safe range (at most 1% of bodyweight a week of loss, a
// 250-500 kcal surplus), floored at the sex-specific safe minimum and BMR.
// Then macrosForCalories splits it. See lib/__tests__/targets.test.mjs.
export function calculateTargets({
  weight,
  height,
  age,
  sex,
  activityLevel,
  targetWeight,
  targetTimeframeWeeks,
  goal,
}: TargetInputs): CalculatedTargets {
  const bmr = sex === 'male' ? 10 * weight + 6.25 * height - 5 * age + 5 : 10 * weight + 6.25 * height - 5 * age - 161;
  const tdee = bmr * (ACTIVITY_MULTIPLIERS[activityLevel] || ACTIVITY_MULTIPLIERS.sedentary);

  const weeklyGoalRateKg = (targetWeight - weight) / targetTimeframeWeeks;
  const direction = directionFor(goal, weeklyGoalRateKg);
  const rawDailyAdjustment = (weeklyGoalRateKg * KCAL_PER_KG_FAT) / 7;
  const maxDailyDeficit = (weight * MAX_WEEKLY_LOSS_PCT_BODYWEIGHT * KCAL_PER_KG_FAT) / 7;
  let dailyAdjustment = 0;
  if (direction === 'lose' && rawDailyAdjustment < 0) {
    dailyAdjustment = Math.max(rawDailyAdjustment, -maxDailyDeficit);
  } else if (direction === 'gain' && rawDailyAdjustment > 0) {
    dailyAdjustment = Math.min(Math.max(rawDailyAdjustment, MIN_SURPLUS_KCAL), MAX_SURPLUS_KCAL);
  }

  const calorieFloor = Math.max(bmr, MIN_CALORIES_KCAL[sex] ?? MIN_CALORIES_KCAL.female);
  const estimatedCalories = Math.max(tdee + dailyAdjustment, calorieFloor);

  const bmi = weight / (height / 100) ** 2;
  // Boer formula lean body mass: profiles have no measured body-fat %.
  const leanMassEstimate =
    sex === 'male' ? 0.407 * weight + 0.267 * height - 19.2 : 0.252 * weight + 0.473 * height - 48.3;
  const proteinWeight = bmi >= OBESITY_BMI_THRESHOLD ? Math.min(leanMassEstimate, weight) : weight;

  const split = macrosForCalories({ calories: estimatedCalories, weight, proteinWeight, direction });

  const warningThreshold = weight * MAX_WEEKLY_LOSS_PCT_BODYWEIGHT;
  const showWarning = Math.abs(weeklyGoalRateKg) > warningThreshold;
  const tdeePerKg = tdee / weight;

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    weeklyGoalRateKg,
    ...split,
    showWarning,
    estimatedCalories: Math.round(estimatedCalories),
    tdeePerKg: Math.round(tdeePerKg * 10) / 10,
    looksHigh: split.capped || tdeePerKg > TDEE_MAX_KCAL_PER_KG,
  };
}

/** The profile fields refreshedTargets reads. */
export interface StoredProfile {
  weight?: number | null;
  height?: number | null;
  age?: number | null;
  sex?: string | null;
  activity_level?: string | null;
  target_weight?: number | null;
  target_timeframe_weeks?: number | null;
  goal?: string | null;
  target_calories?: number | null;
  targets_version?: number | null;
  /** The user typed their own targets on the review screen: never overwrite. */
  targets_custom?: boolean | null;
  /** The user chose their own macro split: never overwrite. */
  macro_split_custom?: boolean | null;
}

export interface TargetsUpdate {
  target_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  target_fiber_g: number;
  weekly_goal_rate: number;
  targets_version: number;
}

function inputsFromProfile(profile: StoredProfile): TargetInputs | null {
  const { weight, height, age, sex, activity_level: activity } = profile;
  if (!(weight! > 0) || !(height! > 0) || !(age! > 0)) return null;
  if (sex !== 'male' && sex !== 'female') return null;
  if (!activity || !(activity in ACTIVITY_MULTIPLIERS)) return null;
  return {
    weight: weight!,
    height: height!,
    age: age!,
    sex,
    activityLevel: activity as ActivityLevel,
    targetWeight: profile.target_weight! > 0 ? profile.target_weight! : weight!,
    targetTimeframeWeeks: profile.target_timeframe_weeks! >= 1 ? profile.target_timeframe_weeks! : 12,
    goal: (profile.goal as Goal | null) ?? null,
  };
}

/**
 * The fresh targets to save when a profile's stored ones were made by an
 * older formula, or null when they're current, were set by hand, or can't
 * be recomputed (missing answers).
 */
export function refreshedTargets(profile: StoredProfile | null | undefined): TargetsUpdate | null {
  if (!profile || profile.targets_custom || profile.macro_split_custom) return null;
  if ((profile.targets_version ?? 0) >= TARGETS_VERSION) return null;
  const inputs = inputsFromProfile(profile);
  if (!inputs) return null;
  const t = calculateTargets(inputs);
  return {
    target_calories: t.calories,
    target_protein_g: t.proteinG,
    target_carbs_g: t.carbsG,
    target_fat_g: t.fatG,
    target_fiber_g: t.fiberG,
    weekly_goal_rate: t.weeklyGoalRateKg,
    targets_version: TARGETS_VERSION,
  };
}

/**
 * Whether this profile's calorie estimate looks too high for its stats,
 * so Profile can ask about the activity level. Hand-typed targets are the
 * user's call: never questioned.
 */
export function targetsLookHigh(profile: StoredProfile | null | undefined): boolean {
  if (!profile || profile.targets_custom) return false;
  const inputs = inputsFromProfile(profile);
  return !!inputs && calculateTargets(inputs).looksHigh;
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

/** The lowest calorie target Shelf will save: never under BMR, 1,500 kcal for men, 1,200 for women. */
export function calorieFloor(inputs: Pick<TargetInputs, 'weight' | 'height' | 'age' | 'sex'>): number {
  const { weight, height, age, sex } = inputs;
  const bmr = sex === 'male' ? 10 * weight + 6.25 * height - 5 * age + 5 : 10 * weight + 6.25 * height - 5 * age - 161;
  return Math.round(Math.max(bmr, MIN_CALORIES_KCAL[sex] ?? MIN_CALORIES_KCAL.female));
}

export interface SaveChoice {
  /** 'recommended' uses Shelf's split; 'custom' uses `split`. */
  mode: 'recommended' | 'custom';
  split?: Split;
  /** Calories the user typed; omit to use the calculated target. */
  typedCalories?: number | null;
}

export interface TargetsToSave {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  /** The typed calories are under the safe floor: don't save. */
  belowFloor: boolean;
  floor: number;
  /** Fields for the profiles row. */
  row: {
    target_calories: number;
    target_protein_g: number;
    target_carbs_g: number;
    target_fat_g: number;
    target_fiber_g: number;
    weekly_goal_rate: number;
    targets_version: number;
    targets_custom: boolean;
    macro_split_custom: boolean;
    macro_protein_pct: number | null;
    macro_carbs_pct: number | null;
    macro_fat_pct: number | null;
  };
}

function fiberFor(calories: number): number {
  return Math.round(Math.min(Math.max((calories / 1000) * FIBER_G_PER_1000_KCAL, MIN_FIBER_G), MAX_FIBER_G));
}

/**
 * The one place that decides what a targets save writes. Stats always
 * recalculate the calorie target unless the user typed their own; a custom
 * split is applied to whichever calorie target results.
 */
export function targetsForSave(inputs: TargetInputs, choice: SaveChoice): TargetsToSave {
  const calculated = calculateTargets(inputs);
  const floor = calorieFloor(inputs);
  const typed = choice.typedCalories != null && choice.typedCalories > 0 ? Math.round(choice.typedCalories) : null;
  const caloriesCustom = typed != null && typed !== calculated.calories;
  const calories = typed ?? calculated.calories;
  const custom = choice.mode === 'custom' && !!choice.split;

  let grams: { proteinG: number; carbsG: number; fatG: number };
  if (custom) {
    const g = gramsFromSplit(calories, choice.split!);
    grams = { proteinG: g.protein, carbsG: g.carbs, fatG: g.fat };
  } else if (caloriesCustom) {
    // Typed calories keep the recommended proportions, so the grams always
    // add back up to the number the user typed.
    const g = gramsFromSplit(
      calories,
      splitFromGrams({ protein: calculated.proteinG, carbs: calculated.carbsG, fat: calculated.fatG }),
    );
    grams = { proteinG: g.protein, carbsG: g.carbs, fatG: g.fat };
  } else {
    grams = { proteinG: calculated.proteinG, carbsG: calculated.carbsG, fatG: calculated.fatG };
  }
  const fiberG = fiberFor(calories);
  return {
    calories,
    ...grams,
    fiberG,
    belowFloor: calories < floor,
    floor,
    row: {
      target_calories: calories,
      target_protein_g: grams.proteinG,
      target_carbs_g: grams.carbsG,
      target_fat_g: grams.fatG,
      target_fiber_g: fiberG,
      weekly_goal_rate: calculated.weeklyGoalRateKg,
      targets_version: TARGETS_VERSION,
      targets_custom: caloriesCustom,
      macro_split_custom: custom,
      macro_protein_pct: custom ? choice.split!.protein : null,
      macro_carbs_pct: custom ? choice.split!.carbs : null,
      macro_fat_pct: custom ? choice.split!.fat : null,
    },
  };
}

/**
 * Whole weeks to cover `diffKg` at no more than `kgPerWeek`. Rounds up, so
 * the pace a timeframe implies is never faster than the one chosen; rounding
 * to the nearest week could make a small goal up to 1.5x faster.
 */
export function weeksForRate(diffKg: number, kgPerWeek: number): number {
  const diff = Math.abs(diffKg);
  const rate = Math.abs(kgPerWeek);
  if (!(diff > 0) || !(rate > 0)) return 1;
  // The epsilon stops float noise (2.0000000001) from adding a whole week.
  return Math.max(1, Math.ceil(diff / rate - 1e-9));
}

/**
 * The plan a pace tier turns into: whole weeks, and the real weekly rate
 * those weeks give (signed: negative to lose). calculateTargets derives its
 * rate the same way, (target - weight) / weeks, so what the Pace screen
 * shows is exactly what the targets use.
 */
export function pacePlan(
  weightKg: number,
  targetKg: number,
  tierKgPerWeek: number,
): { weeks: number; kgPerWeek: number } {
  const diff = targetKg - weightKg;
  const weeks = weeksForRate(diff, tierKgPerWeek);
  return { weeks, kgPerWeek: diff / weeks };
}

/**
 * "Lose 0.35 kg per week": the verb gives the direction, at most two
 * decimals with no trailing zeros (0.4, not 0.40), and no-break spaces keep
 * the phrase on one line.
 */
export function paceRateLabel(kgPerWeek: number, unit: 'metric' | 'imperial'): string {
  const value = unit === 'imperial' ? kgToLb(Math.abs(kgPerWeek)) : Math.abs(kgPerWeek);
  const amount = String(Number(value.toFixed(2)));
  return [kgPerWeek < 0 ? 'Lose' : 'Gain', amount, unit === 'imperial' ? 'lb' : 'kg', 'per', 'week'].join('\u00A0');
}

/**
 * Weekly pace tiers as a share of bodyweight (Gentle, Steady, Aggressive).
 * Gain spans 0.25-0.5% a week (Iraki et al. 2019); loss tops out under the
 * 1% ceiling (Helms et al. 2014). Steady is what a too-fast plan is offered.
 */
export const PACE_LOSS_PCT = { gentle: 0.0025, steady: 0.005, aggressive: 0.0075 } as const;
export const PACE_GAIN_PCT = { gentle: 0.0025, steady: 0.00375, aggressive: 0.005 } as const;

/** Fastest gain Shelf treats as realistic: 0.5% of bodyweight a week. */
export const MAX_WEEKLY_GAIN_PCT_BODYWEIGHT = 0.005;

const round2 = (n: number) => Math.round(n * 100) / 100;
// A pace exactly at a limit is fine; this keeps float noise from flagging it.
const PACE_EPS = 1e-9;

/**
 * A calmer pace to suggest (the Steady tier) when the requested one is faster
 * than 1% of bodyweight a week (loss) or 0.5% (gain); null when it's fine.
 */
export function paceCheck(weeklyRateKg: number, weightKg: number): { suggestedKgPerWeek: number } | null {
  if (weeklyRateKg < 0 && -weeklyRateKg > weightKg * MAX_WEEKLY_LOSS_PCT_BODYWEIGHT + PACE_EPS) {
    return { suggestedKgPerWeek: -round2(weightKg * PACE_LOSS_PCT.steady) };
  }
  if (weeklyRateKg > weightKg * MAX_WEEKLY_GAIN_PCT_BODYWEIGHT + PACE_EPS) {
    return { suggestedKgPerWeek: round2(weightKg * PACE_GAIN_PCT.steady) };
  }
  return null;
}
