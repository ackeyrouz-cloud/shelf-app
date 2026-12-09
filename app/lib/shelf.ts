// "The shelf that fills": derived entirely from meal logs. Pure, so tested.
// One jar per kitchen day (a day with at least one meal log), filling one
// band per meal, up to four. Unlocks come from the total number of kitchen
// days on a fixed list, the same list as the milestone notes.

export const MAX_BANDS = 4;

export interface Unlock {
  days: number;
  item: string;
}

/** Fixed, cosmetic, in order. No randomness. */
export const UNLOCKS: readonly Unlock[] = [
  { days: 7, item: 'spice rack' },
  { days: 30, item: 'copper pot' },
  { days: 100, item: 'oak shelf' },
  { days: 365, item: 'herb garden ledge' },
];

export interface Jar {
  day: string;
  bands: number;
}

/** Meals per day key ("YYYY-MM-DD"). */
export type DayCounts = Record<string, number>;

export function countByDay(logDates: string[]): DayCounts {
  const counts: DayCounts = {};
  for (const d of logDates) counts[d] = (counts[d] ?? 0) + 1;
  return counts;
}

export function kitchenDayTotal(counts: DayCounts): number {
  return Object.values(counts).filter((n) => n > 0).length;
}

/** The newest `limit` jars, oldest first (left to right on the shelf). */
export function jarsFrom(counts: DayCounts, limit = 14): Jar[] {
  return Object.keys(counts)
    .filter((d) => counts[d] > 0)
    .sort()
    .slice(-limit)
    .map((day) => ({ day, bands: Math.min(MAX_BANDS, counts[day]) }));
}

export function unlockedItems(total: number): Unlock[] {
  return UNLOCKS.filter((u) => total >= u.days);
}

/** The next unlock, for the informational dashed outline; null when all are in. */
export function nextUnlock(total: number): Unlock | null {
  return UNLOCKS.find((u) => total < u.days) ?? null;
}

/**
 * Whole days since the last kitchen day before today (0 if yesterday or
 * none at all, so a brand-new account never sees "welcome back").
 */
export function daysAway(counts: DayCounts, today: string): number {
  const before = Object.keys(counts)
    .filter((d) => d < today && counts[d] > 0)
    .sort();
  const last = before[before.length - 1];
  if (!last) return 0;
  const gap = Math.round((Date.parse(today) - Date.parse(last)) / 86400000) - 1;
  return Math.max(0, gap);
}
