// Milestones: small, warm rewards for real progress. Pure, so it's tested.

// Rare on purpose (docs/DESIGN_PRINCIPLES.md: 7/30/100), so each one feels
// special; plus a year.
export const MILESTONES = [7, 30, 100, 365] as const;

// Says what was done, warmly. No pressure, nothing about keeping it up.
export const MILESTONE_NOTE: Record<number, string> = {
  7: 'A week of cooking for yourself.',
  30: 'A month of kitchen days.',
  100: 'A hundred kitchen days.',
  365: 'A whole year of kitchen days.',
};

/** Day key of the last celebration, per milestone. */
export type Celebrated = Record<string, string>;

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/**
 * The milestone a run just reached, or null. Only when the run grew (a real
 * log, not a refresh), and not if this milestone was already celebrated
 * within the current run (fewer days ago than the milestone itself, so a
 * later run can earn it again).
 */
export function reachedMilestone(
  previous: number,
  current: number,
  today: string,
  celebrated: Celebrated,
): number | null {
  if (!(current > previous)) return null;
  let reached: number | null = null;
  for (const m of MILESTONES) {
    if (previous < m && current >= m) {
      const last = celebrated[m];
      if (!last || daysBetween(last, today) >= m) reached = m;
    }
  }
  return reached;
}
