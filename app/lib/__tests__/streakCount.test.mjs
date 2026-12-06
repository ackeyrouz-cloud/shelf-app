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

test('nothing logged since Friday (Sat, Sun, Mon missed): no run', async () => {
  const { fetchDays } = fakeTable([addDays(TODAY, -4)]);
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 0);
});

test('yesterday is the rest day: the run is still there today', async () => {
  // 1 Dec 2026 is a Tuesday; Monday 30 Nov missed, the days before logged.
  const { fetchDays } = fakeTable(run(addDays(TODAY, -2), 4));
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 4);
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
  assert.ok(calls.length <= 8, `${calls.length} queries`); // 60-day windows
});

test('a run that ends exactly on a window edge stops there', async () => {
  const { fetchDays } = fakeTable(run(TODAY, 60));
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 60);
});

test('one missed day a week never resets the run', async () => {
  // 10 days, a missed Wednesday (25 Nov), then 20 more days.
  const days = [...run(TODAY, 6), ...run(addDays(TODAY, -7), 20)];
  const { fetchDays } = fakeTable(days);
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 26);
});

test('two missed days in one week end the run; this week still counts', async () => {
  // Today Tue 1 Dec logged, Mon 30 Nov logged; Sun 29 and Sat 28 missed.
  const days = [TODAY, addDays(TODAY, -1), ...run(addDays(TODAY, -4), 10)];
  const { fetchDays } = fakeTable(days);
  const r = await countStreak(fetchDays, TODAY);
  assert.equal(r.streak, 2);
  assert.equal(r.weekDays, 2);
});

test('a rest day across a window edge is still seen', async () => {
  // 59 days, one missed day exactly at the first window's edge, then more.
  const days = [...run(TODAY, 59), ...run(addDays(TODAY, -60), 30)];
  const { fetchDays } = fakeTable(days);
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 89);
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

test("a missed Sunday and Monday are two weeks' rest days: the run continues", async () => {
  // Today Tue 1 Dec logged; Mon 30 Nov and Sun 29 Nov missed; 10 days before.
  const days = [TODAY, ...run(addDays(TODAY, -3), 10)];
  const { fetchDays } = fakeTable(days);
  assert.equal((await countStreak(fetchDays, TODAY)).streak, 11);
});

test('two missed days inside one week still end the run', async () => {
  // Today Tue 1 Dec logged... use Thu 3 Dec: Wed 2 and Tue 1 missed (same week).
  const thu = addDays(TODAY, 2);
  const days = [thu, ...run(addDays(TODAY, -1), 10)];
  const { fetchDays } = fakeTable(days);
  assert.equal((await countStreak(fetchDays, thu)).streak, 1);
});
