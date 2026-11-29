// Shows how Shelf derives targets for one set of inputs, step by step.
// Usage (from app/):
//   npm run targets -- weight=80 height=180 age=30 sex=male activity=active goal=maintain [target=80] [weeks=12]
// weight in kg, height in cm. activity: sedentary|light|moderate|active|very_active.
// goal: lose|maintain|gain|healthier.
import { calculateTargets } from "../app/lib/targets.ts";

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")));
const num = (k, d) => (args[k] != null ? Number(args[k]) : d);
const input = {
  weight: num("weight"),
  height: num("height"),
  age: num("age"),
  sex: args.sex,
  activityLevel: args.activity,
  targetWeight: num("target", num("weight")),
  targetTimeframeWeeks: num("weeks", 12),
  goal: args.goal ?? null,
};
if (!(
  input.weight > 0 &&
  input.height > 0 &&
  input.age > 0 &&
  input.sex &&
  input.activityLevel
)) {
  console.error(
    "Need weight, height, age, sex and activity. See the comment at the top of this file.",
  );
  process.exit(1);
}
const t = calculateTargets(input);
const mult = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}[input.activityLevel];
console.log("Inputs:", input);
console.log(`BMR (Mifflin-St Jeor): ${t.bmr} kcal`);
console.log(`TDEE = BMR x ${mult} (${input.activityLevel}): ${t.tdee} kcal`);
console.log(`TDEE per kg: ${t.tdeePerKg} kcal/kg/day (flagged above 45)`);
console.log(`Estimated calories (TDEE + goal): ${t.estimatedCalories} kcal`);
console.log(
  `Goal rate: ${t.weeklyGoalRateKg.toFixed(2)} kg/week (adjustment capped: -1% bodyweight/week, +250..500 kcal)`,
);
console.log("Targets:", {
  calories: t.calories,
  protein: `${t.proteinG} g (${(t.proteinG / input.weight).toFixed(2)} g/kg)`,
  carbs: `${t.carbsG} g (${(t.carbsG / input.weight).toFixed(2)} g/kg)`,
  fat: `${t.fatG} g (${Math.round(((t.fatG * 9) / t.calories) * 100)}% of kcal)`,
  fiber: `${t.fiberG} g`,
});
if (t.looksHigh) {
  console.log(
    `FLAG: looks high for these stats${t.capped ? ` (the caps hold ${t.calories} of ${t.estimatedCalories} kcal)` : ""}. Check the activity level.`,
  );
}
console.log(
  `Check: ${t.proteinG}x4 + ${t.carbsG}x4 + ${t.fatG}x9 = ${t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9} kcal`,
);
