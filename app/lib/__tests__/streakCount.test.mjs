import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countStreak, dayKey, addDays } from '../streakCount.ts';

const TODAY = new Date(2026, 11, 1, 15, 30); // 1 Dec 2026, mid-afternoon

// A fake meal_logs table: several logs a day, like real use.
function fakeTable(loggedDays, logsPerDay = 3) {
  const calls = [];
  const fetchDays = async (from, to) => {
    calls.push([dayKey(from), dayKey(to)]);
    const days = [];
    for (const d of loggedDays) {
      const k = dayKey(d);
      if (k >= dayKey(from) && k <= dayKey(to)) for (let i = 0; i < logsPerDay; i += 1) days.push(k);
    }
    return { days, error: null };
  };
  return { fetchDays, calls };
}
const run = (from, n) => Array.from({ length: n }, (_, i) => addDays(from, -i));

test('no logs today or yesterday: no streak', async () => {
  const { fetchDays } = fakeTable([addDays(TODAY, -2)]);
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 0);
});

test('today not logged yet: the streak still counts up to yesterday', async () => {
  const { fetchDays } = fakeTable(run(addDays(TODAY, -1), 5));
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 5);
});

test('a short streak costs one query', async () => {
  const { fetchDays, calls } = fakeTable(run(TODAY, 3));
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 3);
  assert.equal(calls.length, 1);
});

test('a streak longer than one window still shows its full length', async () => {
  const { fetchDays, calls } = fakeTable(run(TODAY, 400), 6);
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 400);
  assert.equal(calls.length, 7); // 400 days in 60-day windows, plus the one that ends it
});

test('a run that ends exactly on a window edge stops there', async () => {
  const { fetchDays } = fakeTable(run(TODAY, 60));
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 60);
});

test('a gap ends the streak even with older logs before it', async () => {
  const days = [...run(TODAY, 10), ...run(addDays(TODAY, -11), 100)];
  const { fetchDays } = fakeTable(days);
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 10);
});

test('a failed query reports the error and the count so far', async () => {
  let n = 0;
  const fetchDays = async (from, to) => {
    n += 1;
    if (n === 2) return { days: [], error: new Error('offline') };
    return fakeTable(run(TODAY, 200)).fetchDays(from, to);
  };
  const { streak, error } = await countStreak(fetchDays, TODAY);
  assert.ok(error);
  assert.equal(streak, 60);
});
