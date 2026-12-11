import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jarLook, fillEvent, nextReaction, MAX_JAR_LAYERS } from '../jarMood.ts';

test('a brand-new account meets Jar; later empty days just ask', () => {
  const first = jarLook({ count: 0, isToday: true, kitchenDays: 0 });
  assert.equal(first.lidOn, true);
  assert.equal(first.layers, 0);
  assert.match(first.line, /Log a meal to add my first layer/);
  assert.equal(jarLook({ count: 0, isToday: true, kitchenDays: 12 }).line, 'What’s cooking today?');
});

test('one layer per log, capped at three; the lid comes off with the first', () => {
  assert.deepEqual(
    [1, 2, 3, 7].map((n) => jarLook({ count: n, isToday: true, kitchenDays: 5 }).layers),
    [1, 2, 3, MAX_JAR_LAYERS],
  );
  for (const n of [1, 2, 3, 7]) assert.equal(jarLook({ count: n, isToday: true, kitchenDays: 5 }).lidOn, false);
});

test('copy never counts what is left, mentions calories or a target', () => {
  const lines = [0, 1, 2, 3, 4, 9].flatMap((n) =>
    [true, false].map((isToday) => jarLook({ count: n, isToday, kitchenDays: 3 })),
  );
  for (const l of lines) {
    assert.doesNotMatch(`${l.line} ${l.label}`, /to go|left|more to|of 3|kcal|calorie|seal|target|only/i);
    // Jar's line never counts meals or talks about being full.
    assert.doesNotMatch(l.line, /\d|\b(one|two|three|four|down)\b|full|stuffed/i);
  }
});

test('a past day is lidded on the shelf, calm whether or not anything was logged', () => {
  const full = jarLook({ count: 2, isToday: false, kitchenDays: 9 });
  assert.equal(full.lidOn, true);
  assert.equal(full.layers, 2);
  assert.equal(jarLook({ count: 0, isToday: false, kitchenDays: 9 }).line, 'A quiet day.');
});

test('only a real increase animates: first log pops, then layers, then splashes', () => {
  assert.equal(fillEvent(null, 2), 'none'); // first load
  assert.equal(fillEvent(0, 1), 'pop');
  assert.equal(fillEvent(0, 2), 'pop'); // two logged elsewhere at once
  assert.equal(fillEvent(1, 2), 'layer');
  assert.equal(fillEvent(2, 3), 'layer');
  assert.equal(fillEvent(3, 4), 'splash');
  assert.equal(fillEvent(3, 2), 'none'); // a delete
  assert.equal(fillEvent(2, 2), 'none');
});

test('tap reactions go in turn, never random', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(nextReaction), ['wiggle', 'giggle', 'blink', 'wiggle', 'giggle']);
  assert.equal(nextReaction(-1), 'blink');
});
