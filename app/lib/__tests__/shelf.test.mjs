import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countByDay, kitchenDayTotal, jarsFrom, unlockedItems, nextUnlock, MAX_BANDS, daysAway } from '../shelf.ts';
import { MILESTONES, MILESTONE_NOTE } from '../milestones.ts';

test('one jar per kitchen day, a band per meal, four at most', () => {
  const counts = countByDay(['2026-12-01', '2026-12-01', '2026-12-02', ...Array(6).fill('2026-12-03')]);
  assert.deepEqual(jarsFrom(counts), [
    { day: '2026-12-01', bands: 2 },
    { day: '2026-12-02', bands: 1 },
    { day: '2026-12-03', bands: MAX_BANDS },
  ]);
  assert.equal(kitchenDayTotal(counts), 3);
});

test('the shelf shows the newest jars, oldest on the left', () => {
  const days = Array.from({ length: 20 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
  const jars = jarsFrom(countByDay(days), 14);
  assert.equal(jars.length, 14);
  assert.equal(jars[0].day, '2026-11-07');
  assert.equal(jars[13].day, '2026-11-20');
});

test('unlocks follow the fixed list; next is informational', () => {
  assert.deepEqual(unlockedItems(6), []);
  assert.equal(nextUnlock(6).days, 7);
  assert.deepEqual(
    unlockedItems(30).map((u) => u.item),
    ['spice rack', 'copper pot'],
  );
  assert.equal(nextUnlock(30).days, 100);
  assert.equal(nextUnlock(400), null);
});

test('milestones and unlocks are one list, each with a note', () => {
  assert.deepEqual(MILESTONES, [7, 30, 100, 365]);
  for (const m of MILESTONES) assert.ok(MILESTONE_NOTE[m]);
});

test('days away: whole days between the last kitchen day and today', () => {
  const c = countByDay(['2026-12-01', '2026-12-04']);
  assert.equal(daysAway(c, '2026-12-05'), 0); // logged yesterday
  assert.equal(daysAway(c, '2026-12-07'), 2); // 5 and 6 away
  assert.equal(daysAway({}, '2026-12-07'), 0); // new account: no welcome back
  assert.equal(daysAway(countByDay(['2026-12-07']), '2026-12-07'), 0); // only today
});
