import test from 'node:test';
import assert from 'node:assert/strict';
import { formatWaterProgress, waterGoalMet } from '../waterFormat.ts';

test('water progress reads in the unit the user sees', () => {
  assert.deepEqual(formatWaterProgress(1200, 2500, 'metric'), { current: '1.2', rest: ' / 2.5 L' });
  assert.deepEqual(formatWaterProgress(800, 900, 'metric'), { current: '800', rest: ' / 900 ml' });
});

test('waterGoalMet agrees with what is shown', () => {
  assert.equal(waterGoalMet(1960, 2000, 'metric'), true); // shows 2.0 / 2.0 L
  assert.equal(waterGoalMet(1940, 2000, 'metric'), false); // shows 1.9 / 2.0 L
  assert.equal(waterGoalMet(1995, 2000, 'imperial'), false); // shows 67 / 68 fl oz
  assert.equal(waterGoalMet(2000, 2000, 'imperial'), true); // shows 68 / 68 fl oz
  assert.equal(waterGoalMet(0, 0, 'metric'), false);
});
