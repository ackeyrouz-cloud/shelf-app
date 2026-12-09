import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRecap, weekStart, isSunday } from '../recap.ts';

test('recap counts kitchen days, meals, cooked recipes and stamps only', () => {
  const logs = [
    { log_date: '2026-12-07', source: 'recipe', recipe_title: 'Chickpea skillet' },
    { log_date: '2026-12-07', source: 'search', recipe_title: 'Banana' },
    { log_date: '2026-12-09', source: 'recipe', recipe_title: 'chickpea skillet' },
    { log_date: '2026-12-10', source: 'recipe', recipe_title: 'Lemon pasta' },
  ];
  assert.deepEqual(buildRecap(logs, ['Lemon pasta']), {
    kitchenDays: 3,
    meals: 4,
    recipesCooked: 3,
    newStamps: 1,
    mostCooked: 'Chickpea skillet',
    dayMeals: [2, 1, 1],
  });
});

test('no most-cooked line unless something was cooked twice', () => {
  const r = buildRecap([{ log_date: '2026-12-07', source: 'recipe', recipe_title: 'Soup' }], []);
  assert.equal(r.mostCooked, null);
});

test("an empty week is all zeros (the screen just doesn't show then)", () => {
  assert.deepEqual(buildRecap([], []), {
    kitchenDays: 0,
    meals: 0,
    recipesCooked: 0,
    newStamps: 0,
    mostCooked: null,
    dayMeals: [],
  });
});

test('weeks start on Monday; Sunday detection', () => {
  assert.equal(weekStart(new Date(2026, 11, 13)).getDate(), 7); // Sun 13 Dec -> Mon 7
  assert.equal(weekStart(new Date(2026, 11, 7)).getDate(), 7);
  assert.ok(isSunday(new Date(2026, 11, 13)));
  assert.ok(!isSunday(new Date(2026, 11, 12)));
});
