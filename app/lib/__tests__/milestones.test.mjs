import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reachedMilestone, MILESTONE_NOTE, MILESTONES } from '../milestones.ts';

test('reaching 7 by logging celebrates 7', () => {
  assert.equal(reachedMilestone(6, 7, '2026-12-06', {}), 7);
});

test('no growth, no celebration (refresh, app open, day change)', () => {
  assert.equal(reachedMilestone(7, 7, '2026-12-06', {}), null);
  assert.equal(reachedMilestone(8, 0, '2026-12-06', {}), null);
});

test('not twice', () => {
  assert.equal(reachedMilestone(6, 7, '2026-12-06', { 7: '2026-12-03' }), null);
});

test('shown once ever: re-crossing after an undo never repeats it', () => {
  assert.equal(reachedMilestone(6, 7, '2026-12-06', { 7: '2026-11-20' }), null);
});

test('jumping past several (first load after a backfill) gives the highest once', () => {
  assert.equal(reachedMilestone(2, 31, '2026-12-06', {}), 30);
  assert.equal(reachedMilestone(2, 6, '2026-12-06', {}), null);
});

test('every milestone has a note, with no pressure words', () => {
  for (const m of MILESTONES) {
    assert.ok(MILESTONE_NOTE[m]);
    assert.doesNotMatch(MILESTONE_NOTE[m], /don.t|keep it|lose|miss|break|streak/i);
  }
});
