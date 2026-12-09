// Rewards logic with fixture data, in America/Toronto (each test file runs in
// its own process, so this time zone stays here). DST in Toronto in 2026:
// clocks go forward Sun 8 Mar 02:00, back Sun 1 Nov 02:00.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countByDay, jarsFrom, kitchenDayTotal, daysAway, nextUnlock, MAX_BANDS } from '../shelf.ts';
import { reachedMilestone } from '../milestones.ts';
import { countStreak, dayKey, addDays, weekKey } from '../streakCount.ts';
import { buildRecap, weekStart } from '../recap.ts';
import { stampRecipeWith, unstampRecipeWith, markDayLoggedWith, recipeKey, localDay } from '../rewardsApi.ts';

// Set after the imports (they're hoisted anyway); Node applies a TZ change at
// runtime, and the first test checks it took.
process.env.TZ = 'America/Toronto';

test('the time zone really is Toronto (guards the DST tests below)', () => {
  assert.equal(new Date(2026, 6, 1).getTimezoneOffset(), 240); // EDT
  assert.equal(new Date(2026, 0, 1).getTimezoneOffset(), 300); // EST
});

// A day's meal logs, as meal_logs rows would come back (log_date only).
const logs = (spec) => Object.entries(spec).flatMap(([day, n]) => Array(n).fill(day));

test('one jar per kitchen day; bands = meals, capped at 4', () => {
  const counts = countByDay(logs({ '2026-12-01': 1, '2026-12-02': 4, '2026-12-03': 9 }));
  assert.deepEqual(
    jarsFrom(counts).map((j) => j.bands),
    [1, 4, MAX_BANDS],
  );
  assert.equal(kitchenDayTotal(counts), 3);
});

test('deleting a log takes its band away, and the jar with the last one', () => {
  const rows = logs({ '2026-12-01': 2, '2026-12-02': 1 });
  const afterOne = rows.slice(1); // one of 1 Dec's two logs deleted
  assert.deepEqual(jarsFrom(countByDay(afterOne)), [
    { day: '2026-12-01', bands: 1 },
    { day: '2026-12-02', bands: 1 },
  ]);
  const afterAll = rows.filter((d) => d !== '2026-12-02'); // 2 Dec's only log deleted
  assert.equal(kitchenDayTotal(countByDay(afterAll)), 1);
  assert.equal(jarsFrom(countByDay(afterAll)).length, 1);
});

test('an unlock fires once: on reaching it, not on refresh, not again after delete + re-log', () => {
  const celebrated = {};
  assert.equal(reachedMilestone(5, 6, '2026-12-06', celebrated), null);
  assert.equal(reachedMilestone(6, 7, '2026-12-07', celebrated), 7);
  celebrated[7] = '2026-12-07';
  assert.equal(reachedMilestone(7, 7, '2026-12-07', celebrated), null); // refresh
  assert.equal(reachedMilestone(7, 6, '2026-12-07', celebrated), null); // a log deleted
  assert.equal(reachedMilestone(6, 7, '2026-12-08', celebrated), null); // re-logged
  assert.equal(nextUnlock(7).days, 30);
});

// Fake meal_logs for the paged streak counter.
const table = (days) => async (from, to) => ({
  days: days.filter((d) => d >= dayKey(from) && d <= dayKey(to)),
  error: null,
});
const runOf = (start, n) => Array.from({ length: n }, (_, i) => dayKey(addDays(start, -i)));

test('one rest day per Monday-Sunday week; a second in the same week ends the run', async () => {
  const today = new Date(2026, 11, 10, 20, 0); // Thu 10 Dec
  // Tue 8 missed (rest day), everything else logged back to 23 Nov.
  const days = runOf(today, 30).filter((d) => d !== '2026-12-08');
  assert.equal((await countStreak(table(days), today)).streak, 29);
  // Also Wed 9 missed: two in the same week, the run is just today.
  const two = days.filter((d) => d !== '2026-12-09');
  assert.equal((await countStreak(table(two), today)).streak, 1);
});

test('DST: a run across spring forward (Sun 8 Mar 2026) counts every day once', async () => {
  const today = new Date(2026, 2, 12, 9, 0); // Thu 12 Mar, after the change
  const days = runOf(today, 10); // 3 Mar .. 12 Mar, through the 23-hour day
  assert.ok(days.includes('2026-03-08'));
  assert.equal(new Set(days).size, 10);
  assert.equal((await countStreak(table(days), today)).streak, 10);
});

test('DST: a run across fall back (Sun 1 Nov 2026) counts every day once', async () => {
  const today = new Date(2026, 10, 4, 23, 30); // Wed 4 Nov, late evening
  const days = runOf(today, 8); // 28 Oct .. 4 Nov, through the 25-hour day
  assert.ok(days.includes('2026-11-01'));
  assert.equal(new Set(days).size, 8);
  assert.equal((await countStreak(table(days), today)).streak, 8);
});

test('DST: weeks still start on Monday on both change weekends', () => {
  assert.equal(dayKey(weekStart(new Date(2026, 2, 8, 12))), '2026-03-02'); // Sun 8 Mar
  assert.equal(dayKey(weekStart(new Date(2026, 2, 9, 1))), '2026-03-09'); // Mon after
  assert.equal(weekKey(new Date(2026, 10, 1, 1, 30)), '2026-10-26'); // the repeated 1:30
  assert.equal(weekKey(new Date(2026, 10, 2)), '2026-11-02');
});

test('late-evening logs belong to the local day, not the UTC one', () => {
  // 23:30 in Toronto is already the next day in UTC.
  const late = new Date(2026, 11, 7, 23, 30);
  assert.equal(late.toISOString().slice(0, 10), '2026-12-08');
  assert.equal(localDay(late), '2026-12-07');
  assert.equal(dayKey(late), '2026-12-07');
});

test('Welcome back after 2+ days away, including across a DST change', () => {
  const c = countByDay(['2026-10-30']); // Fri, before fall back
  assert.equal(daysAway(c, '2026-11-01'), 1); // only Sat away
  assert.equal(daysAway(c, '2026-11-02'), 2); // Sat + Sun (25 h) away: show it
  assert.equal(daysAway(countByDay(['2026-03-07']), '2026-03-10'), 2); // across spring forward
});

test('recap numbers for a week, and after a log is deleted', () => {
  const week = [
    { log_date: '2026-12-07', source: 'recipe', recipe_title: 'Chickpea skillet' },
    { log_date: '2026-12-07', source: 'barcode', recipe_title: 'Yogurt' },
    { log_date: '2026-12-08', source: 'recipe', recipe_title: 'Chickpea Skillet ' },
    { log_date: '2026-12-10', source: 'search', recipe_title: 'Banana' },
  ];
  assert.deepEqual(buildRecap(week, ['Chickpea skillet']), {
    kitchenDays: 3,
    meals: 4,
    recipesCooked: 2,
    newStamps: 1,
    mostCooked: 'Chickpea skillet',
    dayMeals: [2, 1, 1],
  });
  const afterDelete = buildRecap(week.slice(1), []); // the first skillet removed
  assert.equal(afterDelete.recipesCooked, 1);
  assert.equal(afterDelete.mostCooked, null);
  assert.equal(afterDelete.kitchenDays, 3);
});

// A mocked Supabase client: records each RPC and answers as told.
function mockClient(answers = []) {
  const calls = [];
  return {
    calls,
    rpc: async (fn, args) => {
      calls.push({ fn, args });
      return answers.shift() ?? { error: null };
    },
  };
}

test('stamp: one atomic RPC with the normalised key and the recipe body', async () => {
  const client = mockClient();
  const recipe = { title: '  Chickpea   Skillet ', steps: ['a'], ingredients: ['b'], calories: 540, extra: 'dropped' };
  assert.deepEqual(await stampRecipeWith(client, recipe), { error: null });
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].fn, 'stamp_recipe');
  assert.equal(client.calls[0].args.p_key, 'chickpea skillet');
  assert.equal(client.calls[0].args.p_recipe.calories, 540);
  assert.equal('extra' in client.calls[0].args.p_recipe, false);
});

test('stamp and unstamp report server errors instead of throwing', async () => {
  const err = { message: 'permission denied' };
  assert.equal((await stampRecipeWith(mockClient([{ error: err }]), { title: 'Soup' })).error, err);
  assert.equal((await unstampRecipeWith(mockClient([{ error: err }]), 'Soup')).error, err);
});

test('stamp/unstamp refuse a recipe with no title without calling the server', async () => {
  const client = mockClient();
  assert.ok((await stampRecipeWith(client, { title: '   ' })).error);
  assert.ok((await unstampRecipeWith(client, '')).error);
  assert.equal(client.calls.length, 0);
});

test('unstamp uses the same key as stamp, so Undo finds the entry', async () => {
  const client = mockClient();
  await stampRecipeWith(client, { title: 'Lemon PASTA' });
  await unstampRecipeWith(client, 'lemon pasta');
  assert.equal(client.calls[1].fn, 'unstamp_recipe');
  assert.equal(client.calls[0].args.p_key, client.calls[1].args.p_key);
  assert.equal(recipeKey('Lemon PASTA'), 'lemon pasta');
});

test('mark day: sends the local date; a second tap is just another no-op call', async () => {
  const client = mockClient([{ error: null }, { error: null }]);
  const evening = new Date(2026, 11, 7, 23, 30);
  assert.deepEqual(await markDayLoggedWith(client, evening), { error: null });
  assert.deepEqual(await markDayLoggedWith(client, evening), { error: null });
  assert.deepEqual(
    client.calls.map((c) => c.args.p_date),
    ['2026-12-07', '2026-12-07'],
  );
  const failing = mockClient([{ error: { message: 'offline' } }]);
  assert.ok((await markDayLoggedWith(failing, evening)).error);
});
