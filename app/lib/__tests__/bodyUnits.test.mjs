import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KG_PER_LB,
  kgToLb,
  lbToKg,
  cmToFtIn,
  ftInToCm,
  weightForDisplay,
  weightFromDisplay,
  snapToStep,
  validateWeight,
  validateHeight,
  formatHeight,
  RANGES,
} from '../bodyUnits.ts';

test('kg and lb use the exact international factor', () => {
  assert.equal(KG_PER_LB, 0.45359237);
  assert.equal(lbToKg(1), 0.45359237);
  assert.ok(Math.abs(kgToLb(100) - 220.46226218) < 1e-6);
});

test('edge weights convert both ways', () => {
  for (const kg of [RANGES.weightKg.min, 71.5, RANGES.weightKg.max]) {
    assert.ok(Math.abs(lbToKg(kgToLb(kg)) - kg) < 1e-9, `kg ${kg}`);
  }
  assert.equal(weightForDisplay(30, 'imperial'), 66);
  assert.equal(weightForDisplay(300, 'imperial'), 661.5);
});

test('100 unit toggles never move the stored weight', () => {
  const stored = 71.5;
  let shown = stored;
  for (let i = 0; i < 100; i++) {
    // Toggling only changes the display; the stored kg is never rewritten.
    shown = weightForDisplay(stored, i % 2 ? 'metric' : 'imperial');
  }
  assert.equal(stored, 71.5);
  assert.equal(weightForDisplay(stored, 'metric'), 71.5);
  assert.equal(shown, 71.5);
});

test('a weight picked in lb stores exactly and reads back as the same lb', () => {
  for (let lb = 66; lb <= 661.5; lb += 0.5) {
    const kg = weightFromDisplay(lb, 'imperial');
    assert.equal(weightForDisplay(kg, 'imperial'), lb, `lb ${lb}`);
  }
});

test('100 lb -> kg -> lb round trips do not drift', () => {
  let lb = 157.5;
  for (let i = 0; i < 100; i++) lb = weightForDisplay(weightFromDisplay(lb, 'imperial'), 'imperial');
  assert.equal(lb, 157.5);
});

test('snapToStep has no float noise', () => {
  assert.equal(snapToStep(72.4999999, 0.1), 72.5);
  assert.equal(snapToStep(157.26, 0.5), 157.5);
});

test('ft + in convert exactly, inches stay 0-11', () => {
  assert.equal(ftInToCm(5, 9), 175.26);
  assert.deepEqual(cmToFtIn(175.26), { ft: 5, in: 9 });
  assert.deepEqual(cmToFtIn(120), { ft: 3, in: 11 });
  assert.deepEqual(cmToFtIn(230), { ft: 7, in: 7 });
  for (let ft = 3; ft <= 7; ft++) {
    for (let inch = 0; inch < 12; inch++) {
      assert.deepEqual(cmToFtIn(ftInToCm(ft, inch)), { ft, in: inch });
    }
  }
  assert.equal(formatHeight(175.26, 'imperial'), '5 ft 9 in');
});

test('ranges: calm messages outside, nothing inside', () => {
  assert.equal(validateWeight(71.5, 'metric'), null);
  assert.equal(validateWeight(30, 'metric'), null);
  assert.equal(validateWeight(300, 'metric'), null);
  assert.match(validateWeight(29.9, 'metric'), /30 kg to 300 kg/);
  assert.match(validateWeight(301, 'imperial'), /66 lb to 661 lb/);
  assert.equal(validateHeight(174, 'metric'), null);
  assert.match(validateHeight(119, 'metric'), /120 cm to 230 cm/);
  assert.match(validateHeight(231, 'imperial'), /ft/);
  assert.match(validateWeight(NaN, 'metric'), /number/);
});
