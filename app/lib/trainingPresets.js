export const QUICK_SETUP_PRESETS = [
  { key: 'ppl', icon: 'dumbbell', label: 'Push / Pull / Legs' },
  { key: 'upper_lower', icon: 'arm-flex-outline', label: 'Upper / Lower' },
  { key: 'full_body', icon: 'human-handsup', label: 'Full body 3×/week' },
  { key: 'running', icon: 'run', label: 'Running' },
  { key: 'sports', icon: 'soccer', label: 'Sports / team' },
  { key: 'simple', icon: 'leaf', label: 'Just keep it simple' },
  { key: 'none', icon: 'sofa-outline', label: "I don't train" },
];

// Day index 0 = Monday ... 6 = Sunday, matching trainingWeekDates(). Each
// entry is either null ("not planned" — left alone) or { slug,
// intensity }, resolved against the 9 built-in training_types rows
// (20260824000000 + 20260826000000's Upper/Lower/Full Body/Sport) —
// every preset now maps onto a real built-in, no on-the-fly custom type
// creation needed.
const SCHEDULES = {
  ppl: [
    { slug: 'push', intensity: 'moderate' },
    { slug: 'pull', intensity: 'moderate' },
    { slug: 'legs', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'push', intensity: 'moderate' },
    { slug: 'pull', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
  ],
  upper_lower: [
    { slug: 'upper', intensity: 'moderate' },
    { slug: 'lower', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'upper', intensity: 'moderate' },
    { slug: 'lower', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'rest', intensity: 'rest' },
  ],
  full_body: [
    { slug: 'full_body', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'full_body', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'full_body', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'rest', intensity: 'rest' },
  ],
  running: [
    { slug: 'cardio', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'cardio', intensity: 'light' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'cardio', intensity: 'moderate' },
    { slug: 'cardio', intensity: 'hard' },
    { slug: 'rest', intensity: 'rest' },
  ],
  sports: [
    { slug: 'rest', intensity: 'rest' },
    { slug: 'sport', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'sport', intensity: 'moderate' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'sport', intensity: 'hard' },
    { slug: 'rest', intensity: 'rest' },
  ],
  simple: [
    { slug: 'cardio', intensity: 'light' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'cardio', intensity: 'light' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'cardio', intensity: 'light' },
    { slug: 'rest', intensity: 'rest' },
    { slug: 'rest', intensity: 'rest' },
  ],
  none: [null, null, null, null, null, null, null],
};

// Resolves a preset into 7 { typeId, intensity } | null entries against
// whatever built-in/custom types are currently loaded. A missing slug
// (migration 20260826000000 not yet run) just leaves that day
// unplanned rather than throwing — buildPresetPlan never fails outright
// for a stale schema the way a type-creation write could.
export async function buildPresetPlan(presetKey, types) {
  const schedule = SCHEDULES[presetKey];
  if (!schedule) return { plan: [null, null, null, null, null, null, null], error: null };

  const plan = schedule.map((day) => {
    if (!day) return null;
    const type = types.find((t) => t.slug === day.slug);
    return type ? { typeId: type.id, intensity: day.intensity } : null;
  });
  return { plan, error: null };
}
