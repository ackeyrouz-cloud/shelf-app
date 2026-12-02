import test from 'node:test';
import assert from 'node:assert/strict';
import { saveProfileRow } from '../saveTargets.ts';

function fakeClient(responses) {
  const calls = [];
  return {
    calls,
    from: () => ({
      upsert: (row) => ({
        select: () => ({
          single: async () => {
            calls.push(row);
            return responses.shift();
          },
        }),
      }),
    }),
  };
}

test('a successful save returns the saved row', async () => {
  const client = fakeClient([{ data: { id: 'u', target_calories: 2630 }, error: null }]);
  const result = await saveProfileRow(client, { id: 'u', target_calories: 2630 });
  assert.equal(result.ok, true);
  assert.equal(result.profile.target_calories, 2630);
});

test('a failed save reports the error so the caller can roll back', async () => {
  const client = fakeClient([{ data: null, error: { code: '08006', message: 'network' } }]);
  const result = await saveProfileRow(client, { id: 'u', target_calories: 2630 });
  assert.equal(result.ok, false);
  assert.equal(client.calls.length, 1);
});

test('a missing column is dropped alone; existing columns are kept', async () => {
  const client = fakeClient([
    {
      data: null,
      error: { code: '42703', message: 'column "macro_protein_pct" of relation "profiles" does not exist' },
    },
    { data: { id: 'u' }, error: null },
  ]);
  const result = await saveProfileRow(client, {
    id: 'u',
    target_calories: 2630,
    targets_version: 2,
    targets_custom: true,
    macro_split_custom: false,
    macro_protein_pct: null,
  });
  assert.equal(result.ok, true);
  assert.equal(client.calls.length, 2);
  assert.equal('macro_protein_pct' in client.calls[1], false);
  assert.equal(client.calls[1].targets_custom, true);
  assert.equal(client.calls[1].targets_version, 2);
});

test('a custom split without its columns is refused, not saved partly', async () => {
  const client = fakeClient([
    {
      data: null,
      error: { code: 'PGRST204', message: "Could not find the 'macro_split_custom' column of 'profiles'" },
    },
  ]);
  const result = await saveProfileRow(client, { id: 'u', macro_split_custom: true, macro_protein_pct: 30 });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'split-unavailable');
});

test('a check-constraint error is not mistaken for a missing column', async () => {
  const client = fakeClient([
    { data: null, error: { code: '23514', message: 'violates check constraint "profiles_macro_protein_pct_check"' } },
  ]);
  const result = await saveProfileRow(client, { id: 'u', macro_protein_pct: 300 });
  assert.equal(result.ok, false);
  assert.equal(client.calls.length, 1);
});
