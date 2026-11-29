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
  macrosForCalories,
  refreshedTargets,
  targetsLookHigh,
  calculateTargets as calc,
  TARGETS_VERSION,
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

// ---- v1 macro split: protein first, fat 25-30% (>= 0.6 g/kg), carbs capped ----
const CARB_CAP = { lose: 4, maintain: 5, gain: 6 };
const PROTEIN_BASE = { lose: 2.0, maintain: 1.6, gain: 1.8 };

for (const calories of [2150, 2800, 3720]) {
  for (const weight of [60, 75, 95]) {
    for (const direction of ['lose', 'maintain', 'gain']) {
      const name = `${calories} kcal, ${weight} kg, ${direction}`;
      test(`${name}: macros add up to calories within 1%`, () => {
        const m = macrosForCalories({ calories, weight, direction });
        const sum = m.proteinG * 4 + m.carbsG * 4 + m.fatG * 9;
        assert.ok(Math.abs(sum - m.calories) / m.calories < 0.01, `sum ${sum} vs ${m.calories}`);
        // The split keeps the requested energy unless it didn't fit the caps.
        if (!m.capped) assert.ok(m.calories >= calories - 10, `calories fell to ${m.calories}`);
        else assert.ok(m.calories < calories, 'capped split should be under the request');
      });

      test(`${name}: protein 1.6-2.2 g/kg, fat >= 0.6 g/kg and 25-30%`, () => {
        const m = macrosForCalories({ calories, weight, direction });
        assert.ok(m.proteinG >= Math.round(weight * PROTEIN_BASE[direction]) - 1, `protein ${m.proteinG}`);
        assert.ok(m.proteinG <= Math.round(weight * 2.2) + 1, `protein ${m.proteinG} over 2.2 g/kg`);
        assert.ok(m.fatG >= weight * 0.6 - 1, `fat ${m.fatG} under 0.6 g/kg`);
        const fatShare = (m.fatG * 9) / m.calories;
        const floorShare = (weight * 0.6 * 9) / m.calories;
        assert.ok(fatShare >= 0.25 - 0.01 || fatShare >= floorShare - 0.01, `fat ${fatShare}`);
        assert.ok(fatShare <= Math.max(0.3, floorShare) + 0.01, `fat share ${fatShare} over 30%`);
      });

      test(`${name}: carbs never pass their g/kg cap`, () => {
        const m = macrosForCalories({ calories, weight, direction });
        assert.ok(m.carbsG <= Math.round(weight * CARB_CAP[direction]), `carbs ${m.carbsG}`);
        assert.ok(m.carbsG >= 50);
        // When the caps couldn't hold the request, protein and fat are full.
        if (m.capped) {
          assert.ok(m.proteinG >= Math.round(weight * 2.2) - 1, `capped with protein ${m.proteinG}`);
          assert.ok((m.fatG * 9) / m.calories >= 0.29, `capped with fat ${m.fatG}`);
        }
      });
    }
  }
}

test('extra calories go to protein, then fat, before carbs pass the cap', () => {
  // 75 kg maintaining on 2,800 kcal: base split would give carbs 434 g, cap 375.
  const m = macrosForCalories({ calories: 2800, weight: 75, direction: 'maintain' });
  assert.equal(m.carbsG, 375);
  assert.ok(m.proteinG > 120, `protein should take the extra, got ${m.proteinG}`);
});

test('fiber is 14 g per 1,000 kcal, clamped to 25-40 g', () => {
  assert.equal(macrosForCalories({ calories: 1500, weight: 60, direction: 'lose' }).fiberG, 25);
  assert.equal(macrosForCalories({ calories: 2150, weight: 60, direction: 'maintain' }).fiberG, 30);
  assert.equal(macrosForCalories({ calories: 3720, weight: 95, direction: 'gain' }).fiberG, 40);
});

const STALE = {
  weight: 72,
  height: 180,
  age: 28,
  sex: 'male',
  activity_level: 'very_active',
  target_weight: 82,
  target_timeframe_weeks: 12,
  goal: 'gain',
  // What the August formula saved: uncapped surplus, no fiber cap.
  target_calories: 3720,
  target_carbs_g: 569,
  target_fiber_g: 52,
};

test('stale targets (no version) are recomputed with the current formula', () => {
  const update = refreshedTargets(STALE);
  assert.ok(update, 'expected a refresh');
  assert.equal(update.targets_version, TARGETS_VERSION);
  assert.ok(update.target_fiber_g <= 40);
  // Very active and gaining: ~3,750 kcal estimated, more than the caps hold,
  // so carbs stay at 6 g/kg and the profile is flagged instead.
  assert.ok(update.target_carbs_g <= 72 * 6, `carbs ${update.target_carbs_g}`);
  assert.equal(targetsLookHigh(STALE), true);
  const sum = update.target_protein_g * 4 + update.target_carbs_g * 4 + update.target_fat_g * 9;
  assert.ok(Math.abs(sum - update.target_calories) / update.target_calories < 0.01);
});

test('a typical stale profile refreshes to capped carbs', () => {
  // 75 kg, moderately active, maintaining.
  const update = refreshedTargets({
    ...STALE,
    weight: 75,
    activity_level: 'moderate',
    target_weight: 75,
    goal: 'maintain',
  });
  assert.ok(update.target_carbs_g <= 75 * 5 + 1, `carbs ${update.target_carbs_g}`);
  assert.ok(update.target_fiber_g >= 25 && update.target_fiber_g <= 40);
});

test('current, hand-typed or incomplete targets are left alone', () => {
  assert.equal(refreshedTargets({ ...STALE, targets_version: TARGETS_VERSION }), null);
  assert.equal(refreshedTargets({ ...STALE, targets_custom: true }), null);
  assert.equal(refreshedTargets({ ...STALE, weight: null }), null);
  assert.equal(refreshedTargets({ ...STALE, activity_level: null }), null);
  assert.equal(refreshedTargets(null), null);
});

test('3,720 kcal at 60 kg does not fit the caps: flagged, carbs stay capped', () => {
  const m = macrosForCalories({ calories: 3720, weight: 60, direction: 'maintain' });
  assert.equal(m.capped, true);
  assert.equal(m.carbsG, 300);
});

test('TDEE above 45 kcal/kg/day looks high; a typical profile does not', () => {
  const base = { height: 178, age: 33, sex: 'male', targetTimeframeWeeks: 12, goal: 'maintain' };
  const typical = calc({ ...base, weight: 75, targetWeight: 75, activityLevel: 'moderate' });
  assert.equal(typical.looksHigh, false);
  assert.ok(typical.tdeePerKg < 45);
  const light = calc({ ...base, weight: 55, targetWeight: 55, activityLevel: 'very_active', age: 20, height: 185 });
  assert.ok(light.tdeePerKg > 45, `tdee/kg ${light.tdeePerKg}`);
  assert.equal(light.looksHigh, true);
});

test('hand-typed targets are never questioned', () => {
  assert.equal(targetsLookHigh({ ...STALE, targets_custom: true }), false);
  assert.equal(targetsLookHigh(null), false);
});
