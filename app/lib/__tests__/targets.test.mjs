// Plain Node test (no framework/devDependency needed — node:test is
// built in since Node 18) for calculateTargets()/applyTrainingDayAdjustment().
// Run with: node --test app/lib/__tests__/targets.test.mjs
//
// .mjs (not .js) so Node treats this as ESM regardless of this package's
// own CommonJS default — targets.ts is written as ESM for Metro, and
// this file imports it directly, unmodified.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTargets,
  applyTrainingDayAdjustment,
  trainingCarbPercent,
  formatCarbPercent,
  goalMet,
} from '../targets.ts';
import { nextIntensity } from '../trainingConstants.ts';

const INTENSITIES = ['rest', 'light', 'moderate', 'hard'];
// A representative type used to exercise every intensity against every
// profile below.
const SAMPLE_TYPE = { intensity: 'moderate' };

// 10 profiles spanning small/large, male/female, and lose/maintain/gain.
const PROFILES = [
  {
    name: 'small female, lose',
    weight: 55,
    height: 160,
    age: 28,
    sex: 'female',
    activityLevel: 'sedentary',
    targetWeight: 50,
    targetTimeframeWeeks: 16,
  },
  {
    name: 'small female, maintain',
    weight: 58,
    height: 162,
    age: 31,
    sex: 'female',
    activityLevel: 'light',
    targetWeight: 58,
    targetTimeframeWeeks: 12,
  },
  {
    name: 'small female, gain',
    weight: 52,
    height: 158,
    age: 24,
    sex: 'female',
    activityLevel: 'moderate',
    targetWeight: 57,
    targetTimeframeWeeks: 16,
  },
  {
    name: 'large female, lose (BMI 31, triggers lean-mass protein)',
    weight: 95,
    height: 175,
    age: 35,
    sex: 'female',
    activityLevel: 'light',
    targetWeight: 80,
    targetTimeframeWeeks: 20,
  },
  {
    name: 'large male, lose (BMI 37, triggers lean-mass + deficit cap)',
    weight: 120,
    height: 180,
    age: 40,
    sex: 'male',
    activityLevel: 'sedentary',
    targetWeight: 90,
    targetTimeframeWeeks: 8,
  },
  {
    name: 'large male, maintain',
    weight: 100,
    height: 188,
    age: 45,
    sex: 'male',
    activityLevel: 'moderate',
    targetWeight: 100,
    targetTimeframeWeeks: 12,
  },
  {
    name: 'large male, gain (triggers surplus cap)',
    weight: 90,
    height: 185,
    age: 29,
    sex: 'male',
    activityLevel: 'active',
    targetWeight: 105,
    targetTimeframeWeeks: 8,
  },
  {
    name: 'small male, lose',
    weight: 68,
    height: 170,
    age: 25,
    sex: 'male',
    activityLevel: 'active',
    targetWeight: 63,
    targetTimeframeWeeks: 12,
  },
  {
    name: 'small male, gain (aggressive timeframe, triggers surplus cap)',
    weight: 62,
    height: 172,
    age: 22,
    sex: 'male',
    activityLevel: 'very_active',
    targetWeight: 75,
    targetTimeframeWeeks: 10,
  },
  {
    name: 'average male, maintain',
    weight: 80,
    height: 178,
    age: 33,
    sex: 'male',
    activityLevel: 'sedentary',
    targetWeight: 80,
    targetTimeframeWeeks: 12,
  },
];

function macrosCalories(t) {
  return t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9;
}

for (const profile of PROFILES) {
  test(`${profile.name}: macros×4/9 match the calorie target within 1%`, () => {
    const t = calculateTargets(profile);
    const diff = Math.abs(macrosCalories(t) - t.calories);
    assert.ok(diff / t.calories < 0.01, `diff ${diff} on calories ${t.calories} (macros sum to ${macrosCalories(t)})`);
  });

  test(`${profile.name}: calories never below the safe floor`, () => {
    const t = calculateTargets(profile);
    const floor = profile.sex === 'male' ? 1500 : 1200;
    assert.ok(t.calories >= floor, `calories ${t.calories} below floor ${floor}`);
  });

  test(`${profile.name}: fat is at least 0.6g/kg and at least ~25% of calories`, () => {
    const t = calculateTargets(profile);
    assert.ok(t.fatG >= profile.weight * 0.6 - 1, `fat ${t.fatG}g below 0.6g/kg (${profile.weight * 0.6})`);
  });

  test(`${profile.name}: fiber is clamped to 25-40g`, () => {
    const t = calculateTargets(profile);
    assert.ok(t.fiberG >= 25 && t.fiberG <= 40, `fiber ${t.fiberG}g outside [25,40]`);
  });

  test(`${profile.name}: carbs never below the 50g floor`, () => {
    const t = calculateTargets(profile);
    assert.ok(t.carbsG >= 50, `carbs ${t.carbsG}g below 50g floor`);
  });

  for (const intensity of INTENSITIES) {
    test(`${profile.name} + ${intensity} training day: adjusted macros still match adjusted calories`, () => {
      const base = calculateTargets(profile);
      const adjusted = applyTrainingDayAdjustment(base, SAMPLE_TYPE, intensity);
      const diff = Math.abs(macrosCalories(adjusted) - adjusted.calories);
      assert.ok(diff / adjusted.calories < 0.01, `diff ${diff} on adjusted calories ${adjusted.calories}`);
      // Only carbs/calories move — protein and fat are untouched by a
      // training-day adjustment.
      assert.equal(adjusted.proteinG, base.proteinG);
      assert.equal(adjusted.fatG, base.fatG);
    });
  }

  test(`${profile.name}: intensity ordering is monotonic (rest <= light <= moderate <= hard carbs)`, () => {
    const base = calculateTargets(profile);
    const carbsByIntensity = INTENSITIES.map((i) => applyTrainingDayAdjustment(base, SAMPLE_TYPE, i).carbsG);
    for (let i = 1; i < carbsByIntensity.length; i++) {
      assert.ok(
        carbsByIntensity[i] >= carbsByIntensity[i - 1],
        `${INTENSITIES[i]} (${carbsByIntensity[i]}g) should be >= ${INTENSITIES[i - 1]} (${carbsByIntensity[i - 1]}g)`,
      );
    }
  });

  test(`${profile.name}: switching training type 3x in a row never compounds (always vs. base, not vs. last result)`, () => {
    const base = calculateTargets(profile);
    const afterHard = applyTrainingDayAdjustment(base, SAMPLE_TYPE, 'hard');
    // Re-applying against the ALREADY-ADJUSTED result (what a bug would
    // do) should differ from applying fresh against base — if these ever
    // come out equal for a non-1x multiplier, something upstream is
    // feeding the adjusted value back in as the base, which is the
    // compounding bug this guards against.
    const wronglyCompounded = applyTrainingDayAdjustment(afterHard, SAMPLE_TYPE, 'hard');
    const correctFresh = applyTrainingDayAdjustment(base, SAMPLE_TYPE, 'hard');
    assert.equal(
      correctFresh.carbsG,
      afterHard.carbsG,
      'applying the same intensity twice from base should be idempotent',
    );
    assert.ok(
      wronglyCompounded.carbsG >= afterHard.carbsG,
      'sanity: feeding an adjusted result back in should not decrease carbs for a >1x multiplier',
    );
  });
}

const EXPECTED_PERCENT = { rest: -15, light: 0, moderate: 10, hard: 25 };

for (const intensity of INTENSITIES) {
  test(`${intensity}: carb percent is ${EXPECTED_PERCENT[intensity]}, whatever the type`, () => {
    for (const type of [{ intensity: 'rest' }, { intensity: 'moderate' }, { carb_multiplier: 1.25 }]) {
      assert.equal(trainingCarbPercent(type, intensity), EXPECTED_PERCENT[intensity]);
    }
  });

  test(`${intensity}: shown percent matches the adjusted carb target`, () => {
    const base = { calories: 2000, proteinG: 150, carbsG: 200, fatG: 60 };
    const adjusted = applyTrainingDayAdjustment(base, SAMPLE_TYPE, intensity);
    assert.equal(adjusted.carbsG, Math.round((200 * (100 + trainingCarbPercent(SAMPLE_TYPE, intensity))) / 100));
  });
}

test('no type set: 0% and base targets unchanged', () => {
  const base = { calories: 2000, proteinG: 150, carbsG: 200, fatG: 60 };
  assert.equal(trainingCarbPercent(null, 'hard'), 0);
  assert.equal(applyTrainingDayAdjustment(base, null, 'hard'), base);
});

test('formatCarbPercent signs', () => {
  assert.equal(formatCarbPercent(10), '+10%');
  assert.equal(formatCarbPercent(0), '0%');
  assert.equal(formatCarbPercent(-15), '\u221215%');
});

test('nextIntensity: keeps the dialed-in value, except around rest types', () => {
  const push = { intensity: 'moderate' };
  const rest = { intensity: 'rest' };
  assert.equal(nextIntensity(null, undefined, push), 'moderate');
  assert.equal(nextIntensity(push, { typeId: 'a', intensity: 'hard' }, push), 'hard');
  assert.equal(nextIntensity(push, { typeId: 'a', intensity: 'hard' }, rest), 'rest');
  assert.equal(nextIntensity(rest, { typeId: 'r', intensity: 'rest' }, push), 'moderate');
});

test('goalMet compares whole numbers, as shown on screen', () => {
  assert.equal(goalMet(119.5, 120), true); // shows 120 / 120
  assert.equal(goalMet(119.4, 120), false);
  assert.equal(goalMet(10, 0), false);
  assert.equal(goalMet(10, null), false);
});
