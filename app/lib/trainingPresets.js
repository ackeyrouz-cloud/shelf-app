import { findOrCreateTrainingType } from './trainingTypes';

export const QUICK_SETUP_PRESETS = [
  { key: 'ppl', emoji: '🏋️', label: 'Push / Pull / Legs' },
  { key: 'upper_lower', emoji: '💪', label: 'Upper / Lower' },
  { key: 'full_body', emoji: '🔁', label: 'Full body 3×/week' },
  { key: 'running', emoji: '🏃', label: 'Running' },
  { key: 'sports', emoji: '⚽', label: 'Sports / team' },
  { key: 'simple', emoji: '✨', label: 'Just keep it simple' },
  { key: 'none', emoji: '😌', label: "I don't train" },
];

// Day index 0 = Monday ... 6 = Sunday, matching trainingWeekDates(). Each
// entry is either null ("not planned" — left alone) or { slug, intensity
// }, where `slug` is either a built-in's stable slug or a `custom:` key
// resolved against CUSTOM_TYPE_DEFS below. Upper/Lower has no dedicated
// built-in type — approximated onto Push/Legs rather than silently
// inventing two more custom types for something that close to what
// already exists; Full Body and Sports have no reasonable built-in
// stand-in, so those two presets create (or reuse) a custom type.
const SCHEDULES = {
  ppl: [
    { slug: 'push', intensity: 'moderate' }, { slug: 'pull', intensity: 'moderate' }, { slug: 'legs', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'push', intensity: 'moderate' }, { slug: 'pull', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
  ],
  upper_lower: [
    { slug: 'push', intensity: 'moderate' }, { slug: 'legs', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'push', intensity: 'moderate' }, { slug: 'legs', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' }, { slug: 'rest', intensity: 'rest' },
  ],
  full_body: [
    { custom: 'full_body', intensity: 'moderate' }, { slug: 'rest', intensity: 'rest' },
    { custom: 'full_body', intensity: 'moderate' }, { slug: 'rest', intensity: 'rest' },
    { custom: 'full_body', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' }, { slug: 'rest', intensity: 'rest' },
  ],
  running: [
    { slug: 'cardio', intensity: 'moderate' }, { slug: 'rest', intensity: 'rest' },
    { slug: 'cardio', intensity: 'light' }, { slug: 'rest', intensity: 'rest' },
    { slug: 'cardio', intensity: 'moderate' }, { slug: 'cardio', intensity: 'hard' },
    { slug: 'rest', intensity: 'rest' },
  ],
  sports: [
    { slug: 'rest', intensity: 'rest' }, { custom: 'sports', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' }, { custom: 'sports', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' }, { custom: 'sports', intensity: 'hard' },
    { slug: 'rest', intensity: 'rest' },
  ],
  simple: [
    { slug: 'cardio', intensity: 'light' }, { slug: 'rest', intensity: 'rest' },
    { slug: 'cardio', intensity: 'light' }, { slug: 'rest', intensity: 'rest' },
    { slug: 'cardio', intensity: 'light' }, { slug: 'rest', intensity: 'rest' },
    { slug: 'rest', intensity: 'rest' },
  ],
  none: [null, null, null, null, null, null, null],
};

const CUSTOM_TYPE_DEFS = {
  full_body: { name: 'Full Body', emoji: '🔁', intensity: 'moderate' },
  sports: { name: 'Sports', emoji: '⚽', intensity: 'moderate' },
};

// Resolves a preset into 7 { typeId, intensity } | null entries, creating
// (or reusing, if one already exists from a previous run) whichever
// custom types the preset needs along the way.
export async function buildPresetPlan(presetKey, types, userId) {
  const schedule = SCHEDULES[presetKey];
  if (!schedule) return { plan: [null, null, null, null, null, null, null], error: null };

  const customCache = {};
  const plan = [];
  for (const day of schedule) {
    if (!day) { plan.push(null); continue; }
    if (day.slug) {
      const type = types.find((t) => t.slug === day.slug);
      plan.push(type ? { typeId: type.id, intensity: day.intensity } : null);
      continue;
    }
    if (day.custom) {
      if (!customCache[day.custom]) {
        const def = CUSTOM_TYPE_DEFS[day.custom];
        const { data, error } = await findOrCreateTrainingType(types, { userId, name: def.name, emoji: def.emoji, intensity: def.intensity });
        if (error) return { plan: null, error, errorTypeName: def.name };
        customCache[day.custom] = data;
      }
      plan.push({ typeId: customCache[day.custom].id, intensity: day.intensity });
    }
  }
  return { plan, error: null };
}
