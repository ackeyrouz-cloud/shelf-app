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

// Plain-language meaning + an illustrative, fixed carb-effect badge shown
// next to each option in pickers/the creation form — deliberately NOT the
// same number trainingCarbMultiplier() computes (that depends on which
// type intensity is paired with); this is just a rough mental model for
// "what does Hard generally mean" while choosing, before a type is even
// picked.
export const INTENSITY_INFO: Record<Intensity, { description: string; effect: string }> = {
  rest: { description: 'Recovery day', effect: '−15%' },
  light: { description: 'Walk, yoga, easy session under 45 min', effect: '0%' },
  moderate: { description: 'Normal workout or run', effect: '+10%' },
  hard: { description: 'Heavy lifting, intense sport, long session', effect: '+25%' },
};

// Multiplies on top of a type's own carb_multiplier for the specific
// day's dial — see applyTrainingDayAdjustment in targets.js for how the
// two combine. "Rest" intensity deliberately pulls a day back toward a
// true rest day's adjustment even if a muscle-group type is still
// selected (picked Legs but it was an easy session), rather than the
// type alone deciding the outcome.
export const INTENSITY_SCALARS: Record<Intensity, number> = { rest: 0.7, light: 0.9, moderate: 1.0, hard: 1.15 };
