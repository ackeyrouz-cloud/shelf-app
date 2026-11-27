// Pure data, zero imports — deliberately split out of trainingTypes.js
// (which pulls in the Supabase client) so anything that only needs these
// constants, including targets.ts's plain-arithmetic macro math and its
// plain-Node unit test, never has to load a React Native module just to
// read a lookup table.
export type Intensity = 'rest' | 'light' | 'moderate' | 'hard';

export const INTENSITY_LEVELS: { v: Intensity; label: string }[] = [
  { v: 'rest', label: 'Rest' },
  { v: 'light', label: 'Light' },
  { v: 'moderate', label: 'Moderate' },
  { v: 'hard', label: 'Hard' },
];

// Plain-language meaning of each level, shown next to the option in the
// creation form. The percent beside it comes from lib/targets, never from
// a string here.
export const INTENSITY_INFO: Record<Intensity, { description: string }> = {
  rest: { description: 'Recovery day' },
  light: { description: 'Walk, yoga, easy session under 45 min' },
  moderate: { description: 'Normal workout or run' },
  hard: { description: 'Heavy lifting, intense sport, long session' },
};

// The one table of carb adjustments. A day's intensity alone decides how its
// carb target moves; the training type does not (it still steers recipe
// suggestions). Read it through lib/targets so every shown percent matches
// the math.
export const CARB_MULTIPLIERS: Record<Intensity, number> = { rest: 0.85, light: 1, moderate: 1.1, hard: 1.25 };

// The intensity a day gets when its type changes. A day keeps what the user
// dialed in, except around a rest type: picking one means Rest, and leaving
// one takes the new type's own suggestion.
export function nextIntensity(
  previousType: { intensity?: Intensity | null } | null | undefined,
  previousEntry: { typeId: string | null; intensity: Intensity } | null | undefined,
  newType: { intensity?: Intensity | null } | null | undefined,
): Intensity {
  const suggested = newType?.intensity || 'moderate';
  if (suggested === 'rest' || previousType?.intensity === 'rest') return suggested;
  return previousEntry?.typeId ? previousEntry.intensity : suggested;
}
