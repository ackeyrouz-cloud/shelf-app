import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toWholePercents,
  splitFromGrams,
  gramsFromSplit,
  rebalance,
  rebalanceByGrams,
  checkSplit,
} from '../macroSplit.ts';
import {
  targetsForSave,
  refreshedTargets,
  calorieFloor,
  paceCheck,
  applyTrainingDayAdjustment,
  weeksForRate,
  pacePlan,
  paceRateLabel,
  calculateTargets,
} from '../targets.ts';

const sum = (s) => s.protein + s.carbs + s.fat;
const kcal = (g) => g.protein * 4 + g.carbs * 4 + g.fat * 9;

test('whole percents always total exactly 100', () => {
  for (const raw of [
    { protein: 1, carbs: 1, fat: 1 },
    { protein: 628, carbs: 1716, fat: 783 },
    { protein: 0, carbs: 0, fat: 0 },
    { protein: 0.1, carbs: 99.8, fat: 0.1 },
  ]) {
    assert.equal(sum(toWholePercents(raw)), 100, JSON.stringify(raw));
  }
});

test('grams from a split add back to calories within 1%', () => {
  for (const calories of [1500, 2150, 2630, 3130]) {
    for (const split of [
      { protein: 30, carbs: 40, fat: 30 },
      { protein: 20, carbs: 55, fat: 25 },
      { protein: 35, carbs: 10, fat: 55 },
    ]) {
      const g = gramsFromSplit(calories, split);
      assert.ok(Math.abs(kcal(g) - calories) / calories < 0.01, `${calories} ${JSON.stringify(split)}`);
    }
  }
});

test('the recommended grams map to a split and back', () => {
  const split = splitFromGrams({ protein: 157, carbs: 429, fat: 87 });
  assert.equal(sum(split), 100);
  const g = gramsFromSplit(3130, split);
  assert.ok(Math.abs(g.protein - 157) <= 4 && Math.abs(g.carbs - 429) <= 4 && Math.abs(g.fat - 87) <= 2);
});

test('rebalance keeps the others in proportion and sums to 100', () => {
  const start = { protein: 20, carbs: 50, fat: 30 };
  const next = rebalance(start, 'protein', 36);
  assert.equal(next.protein, 36);
  assert.equal(sum(next), 100);
  // carbs:fat stays 50:30 = 5:3 → 64 split 40:24.
  assert.equal(next.carbs, 40);
  assert.equal(next.fat, 24);
  for (let p = 0; p <= 100; p++) assert.equal(sum(rebalance(start, 'fat', p)), 100, `fat ${p}`);
});

test('rebalance with both others at 0 splits evenly; out-of-range values clamp', () => {
  const next = rebalance({ protein: 100, carbs: 0, fat: 0 }, 'protein', 40);
  assert.deepEqual(next, { protein: 40, carbs: 30, fat: 30 });
  assert.equal(rebalance({ protein: 30, carbs: 40, fat: 30 }, 'carbs', 140).carbs, 100);
  assert.equal(rebalance({ protein: 30, carbs: 40, fat: 30 }, 'carbs', -5).carbs, 0);
});

test('typing grams sets that macro and keeps calories fixed', () => {
  const next = rebalanceByGrams({ protein: 25, carbs: 50, fat: 25 }, 'protein', 200, 2400);
  assert.equal(next.protein, 33); // 800 / 2400
  assert.equal(sum(next), 100);
});

const W = 71.5;
test('hard limits: protein < 0.6 g/kg, fat < 0.5 g/kg, total not 100', () => {
  // 2000 kcal: protein 4% = 20 g = 0.28 g/kg.
  const lowProtein = checkSplit({ protein: 4, carbs: 66, fat: 30 }, 2000, W, 'maintain');
  assert.ok(lowProtein.hard.some((i) => i.macro === 'protein'));
  // fat 1% = 2 g.
  const lowFat = checkSplit({ protein: 30, carbs: 69, fat: 1 }, 2000, W, 'maintain');
  assert.ok(lowFat.hard.some((i) => i.macro === 'fat'));
  const badTotal = checkSplit({ protein: 30, carbs: 40, fat: 20 }, 2000, W, 'maintain');
  assert.ok(badTotal.hard.some((i) => i.macro === 'total'));
  const fine = checkSplit({ protein: 25, carbs: 45, fat: 30 }, 2600, W, 'maintain');
  assert.equal(fine.hard.length, 0);
  assert.equal(fine.soft.length, 0);
});

test('soft notes: protein outside 0.8-3 g/kg', () => {
  // 2000 kcal, protein 10% = 50 g = 0.70 g/kg.
  assert.ok(
    checkSplit({ protein: 10, carbs: 60, fat: 30 }, 2000, W, 'maintain').soft.some((i) => i.macro === 'protein'),
  );
  // 3000 kcal, protein 30% = 225 g = 3.1 g/kg.
  assert.ok(
    checkSplit({ protein: 30, carbs: 40, fat: 30 }, 3000, W, 'maintain').soft.some((i) => i.macro === 'protein'),
  );
});

test('soft notes: fat under 20% or 0.6 g/kg, or over 45%', () => {
  assert.ok(checkSplit({ protein: 30, carbs: 52, fat: 18 }, 2600, W, 'maintain').soft.some((i) => i.macro === 'fat'));
  assert.ok(checkSplit({ protein: 25, carbs: 25, fat: 50 }, 2600, W, 'maintain').soft.some((i) => i.macro === 'fat'));
});

test('soft notes: carbs under 50 g or over the g/kg cap', () => {
  assert.ok(checkSplit({ protein: 30, carbs: 5, fat: 65 }, 2600, W, 'maintain').soft.some((i) => i.macro === 'carbs'));
  // 4000 kcal at 60% carbs = 600 g > 5 g/kg (357 g).
  assert.ok(checkSplit({ protein: 15, carbs: 60, fat: 25 }, 4000, W, 'maintain').soft.some((i) => i.macro === 'carbs'));
});

const INPUTS = {
  weight: 71.5,
  height: 174,
  age: 23,
  sex: 'male',
  activityLevel: 'moderate',
  targetWeight: 71.5,
  targetTimeframeWeeks: 12,
  goal: 'maintain',
};

test('saving recalculates targets from the stats', () => {
  const save = targetsForSave(INPUTS, { mode: 'recommended' });
  assert.equal(save.calories, 2630);
  assert.equal(save.row.targets_custom, false);
  assert.equal(save.row.macro_split_custom, false);
  const heavier = targetsForSave({ ...INPUTS, weight: 80, targetWeight: 80 }, { mode: 'recommended' });
  assert.ok(heavier.calories > save.calories);
});

test('a custom split keeps calories and only changes the grams', () => {
  const rec = targetsForSave(INPUTS, { mode: 'recommended' });
  const split = { protein: 30, carbs: 40, fat: 30 };
  const custom = targetsForSave(INPUTS, { mode: 'custom', split });
  assert.equal(custom.calories, rec.calories);
  assert.equal(custom.row.macro_split_custom, true);
  assert.deepEqual([custom.row.macro_protein_pct, custom.row.macro_carbs_pct, custom.row.macro_fat_pct], [30, 40, 30]);
  assert.ok(
    Math.abs(custom.proteinG * 4 + custom.carbsG * 4 + custom.fatG * 9 - custom.calories) / custom.calories < 0.01,
  );
  assert.equal(custom.fiberG, rec.fiberG); // fiber stays calculated
});

test('reset to recommended clears the custom flag', () => {
  const back = targetsForSave(INPUTS, { mode: 'recommended', split: { protein: 30, carbs: 40, fat: 30 } });
  assert.equal(back.row.macro_split_custom, false);
  assert.equal(back.row.macro_protein_pct, null);
});

test('a custom split survives the automatic targets refresh', () => {
  const row = {
    ...INPUTS,
    activity_level: 'moderate',
    target_weight: 71.5,
    target_timeframe_weeks: 12,
    targets_version: 0,
  };
  assert.ok(refreshedTargets(row));
  assert.equal(refreshedTargets({ ...row, macro_split_custom: true }), null);
  assert.equal(refreshedTargets({ ...row, targets_custom: true }), null);
});

test('typed calories under the safe floor are refused', () => {
  const floor = calorieFloor(INPUTS);
  assert.equal(floor, 1693); // BMR beats the 1,500 kcal minimum here
  assert.equal(targetsForSave(INPUTS, { mode: 'recommended', typedCalories: 1400 }).belowFloor, true);
  const ok = targetsForSave(INPUTS, { mode: 'recommended', typedCalories: 2400 });
  assert.equal(ok.belowFloor, false);
  assert.equal(ok.row.targets_custom, true);
  assert.equal(calorieFloor({ weight: 45, height: 150, age: 70, sex: 'female' }), 1200);
});

test('training changes carbs only, on top of a custom split', () => {
  const custom = targetsForSave(INPUTS, { mode: 'custom', split: { protein: 30, carbs: 40, fat: 30 } });
  const base = { calories: custom.calories, proteinG: custom.proteinG, carbsG: custom.carbsG, fatG: custom.fatG };
  const hard = applyTrainingDayAdjustment(base, { intensity: 'moderate' }, 'hard');
  assert.equal(hard.proteinG, base.proteinG);
  assert.equal(hard.fatG, base.fatG);
  assert.equal(hard.carbsG, Math.round(base.carbsG * 1.25));
});

test('pace: too fast gets a calmer suggestion, realistic paces do not', () => {
  // Gain: the limit is 0.5% of bodyweight a week, the suggestion is Steady (0.375%).
  assert.deepEqual(paceCheck(1, 71.5), { suggestedKgPerWeek: 0.27 });
  assert.equal(paceCheck(0.2, 71.5), null);
  assert.equal(paceCheck(0.35, 71.5), null); // 0.49%
  assert.deepEqual(paceCheck(0.36, 71.5), { suggestedKgPerWeek: 0.27 }); // 0.503%
  assert.deepEqual(paceCheck(0.3, 50), { suggestedKgPerWeek: 0.19 }); // 0.6%: was fine under the old flat 0.5 kg
  assert.equal(paceCheck(0.5, 100), null); // exactly 0.5%
  assert.deepEqual(paceCheck(0.51, 100), { suggestedKgPerWeek: 0.38 });
  assert.equal(paceCheck(-0.5, 71.5), null);
  assert.deepEqual(paceCheck(-1, 71.5), { suggestedKgPerWeek: -0.36 });
});

test('typed calories in Recommended mode: grams add back to the typed number', () => {
  for (const typed of [1700, 2400, 4000]) {
    const t = targetsForSave(INPUTS, { mode: 'recommended', typedCalories: typed });
    const sum = t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9;
    assert.ok(Math.abs(sum - typed) / typed < 0.01, `typed ${typed}, grams sum ${sum}`);
  }
});

test('weeksForRate never implies a faster pace than the one chosen', () => {
  // Rounding to nearest would give 1 week here: 0.52 kg/week, over the limit.
  assert.equal(weeksForRate(0.52, 0.35), 2);
  assert.equal(paceCheck(0.52 / weeksForRate(0.52, 0.35), 70), null);
  // Exact multiples don't gain a week from float noise.
  assert.equal(weeksForRate(0.6, 0.2), 3);
  assert.equal(weeksForRate(-5, -0.5), 10);
  // Small or empty goals still take at least a week.
  assert.equal(weeksForRate(0.05, 0.35), 1);
  assert.equal(weeksForRate(0, 0.2), 1);
  // Every preset tier stays inside the limits for any goal size.
  for (const w of [45, 70, 120]) {
    for (const pct of [0.0025, 0.005, 0.0075]) {
      for (let diff = 0.1; diff < 30; diff += 0.37) {
        const rate = diff / weeksForRate(diff, w * pct);
        assert.equal(paceCheck(-rate, w), null, `loss ${w}kg ${pct} ${diff}`);
      }
    }
    for (const pct of [0.0025, 0.00375, 0.005]) {
      for (let diff = 0.1; diff < 30; diff += 0.37) {
        assert.equal(paceCheck(diff / weeksForRate(diff, w * pct), w), null, `gain ${w}kg ${pct} ${diff}`);
      }
    }
  }
});

test('the pace shown is the pace the targets use', () => {
  const tiersLoss = [0.0025, 0.005, 0.0075];
  const tiersGain = [0.0025, 0.00375, 0.005];
  for (const weight of [45, 71.5, 120]) {
    for (let diff = 0.2; diff < 25; diff += 0.29) {
      for (const [target, tiers, perKg] of [
        [weight - diff, tiersLoss, true],
        [weight + diff, tiersGain, true],
      ]) {
        for (const t of tiers) {
          const tier = perKg ? weight * t : t;
          const plan = pacePlan(weight, target, tier);
          const calc = calculateTargets({
            weight,
            height: 175,
            age: 30,
            sex: 'male',
            activityLevel: 'moderate',
            targetWeight: target,
            targetTimeframeWeeks: plan.weeks,
            goal: target < weight ? 'lose' : 'gain',
          });
          // Same number the targets are built from.
          assert.ok(Math.abs(calc.weeklyGoalRateKg - plan.kgPerWeek) < 1e-12);
          // The label shows that number to two decimals at most.
          const shown = Number(paceRateLabel(plan.kgPerWeek, 'metric').split('\u00A0')[1]);
          assert.ok(Math.abs(shown - Math.abs(plan.kgPerWeek)) <= 0.005 + 1e-9, `${shown} vs ${plan.kgPerWeek}`);
          // Never faster than the tier, and never outside the safe limits.
          assert.ok(Math.abs(plan.kgPerWeek) <= tier + 1e-9);
          assert.equal(paceCheck(plan.kgPerWeek, weight), null);
        }
      }
    }
  }
});

test('paceRateLabel wording', () => {
  assert.equal(paceRateLabel(-0.4, 'metric'), 'Lose\u00A00.4\u00A0kg\u00A0per\u00A0week');
  assert.equal(paceRateLabel(0.35, 'metric'), 'Gain\u00A00.35\u00A0kg\u00A0per\u00A0week');
  assert.equal(paceRateLabel(-0.2, 'imperial'), 'Lose\u00A00.44\u00A0lb\u00A0per\u00A0week');
  // The small-goal case from review: 0.4 kg at Steady (0.36 kg/wk) takes
  // 2 weeks, so the screen says 0.2, not 0.4.
  const plan = pacePlan(71.5, 71.1, 71.5 * 0.005);
  assert.equal(plan.weeks, 2);
  assert.equal(paceRateLabel(plan.kgPerWeek, 'metric'), 'Lose\u00A00.2\u00A0kg\u00A0per\u00A0week');
});
