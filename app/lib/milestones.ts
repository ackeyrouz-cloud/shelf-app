// Milestones and unlocks are one system: reaching 7, 30, 100 or 365 kitchen
// days unlocks a shelf item and shows its note, once. Pure, so it's tested.
import { UNLOCKS } from './shelf';

export const MILESTONES = UNLOCKS.map((u) => u.days);

// Says what was done, warmly. No pressure, nothing about keeping it up.
export const MILESTONE_NOTE: Record<number, string> = {
  7: 'A week of cooking for yourself.',
  30: 'A month of kitchen days.',
  100: 'A hundred kitchen days.',
  365: 'A whole year of kitchen days.',
};

/** Day key each milestone was shown, so it's shown once. */
export type Celebrated = Record<string, string>;

/**
 * The milestone just reached, or null. Only when the total grew (a real log,
 * not a refresh), and only the first time: a total only falls when a log is
 * deleted, so re-crossing after an undo never repeats the note.
 */
export function reachedMilestone(
  previous: number,
  current: number,
  _today: string,
  celebrated: Celebrated,
): number | null {
  if (!(current > previous)) return null;
  let reached: number | null = null;
  for (const m of MILESTONES) {
    if (previous < m && current >= m && !celebrated[m]) reached = m;
  }
  return reached;
}
