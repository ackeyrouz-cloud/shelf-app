// Counting a logging streak without loading the whole history. Pure (no
// Supabase import), so node tests can run it against a fake fetcher.
//
// A streak is the run of consecutive logged days ending today, or ending
// yesterday when today has nothing yet (it only breaks once a whole day is
// skipped). Days are fetched a window at a time, newest first, and the
// count keeps going into older windows only while the run is unbroken, so a
// 400-day streak costs a few small queries and a 3-day one costs one.

/** Days per query. 60 days of meal logs stays well under the 1,000-row page. */
export const STREAK_WINDOW_DAYS = 60;

/** "YYYY-MM-DD" in local time, matching meal_logs.log_date. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

/** Logged day keys between `from` and `to`, both inclusive. */
export type FetchDays = (from: Date, to: Date) => Promise<{ days: string[]; error: unknown }>;

export async function countStreak(
  fetchDays: FetchDays,
  today: Date = new Date(),
  windowDays: number = STREAK_WINDOW_DAYS,
): Promise<{ streak: number; error: unknown }> {
  const start = addDays(today, 0); // local midnight
  let windowEnd = start;
  let cursor: Date | null = null; // the next day the run needs
  let streak = 0;

  // A run can't be longer than the account, so this is only a safety stop.
  for (let page = 0; page < 200; page += 1) {
    const windowStart = addDays(windowEnd, -(windowDays - 1));
    const { days, error } = await fetchDays(windowStart, windowEnd);
    if (error) return { streak, error };
    const logged = new Set(days);

    if (cursor === null) {
      if (logged.has(dayKey(start))) cursor = start;
      else if (logged.has(dayKey(addDays(start, -1)))) cursor = addDays(start, -1);
      else return { streak: 0, error: null };
    }

    while (cursor >= windowStart && logged.has(dayKey(cursor))) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    // Stopped inside this window: the run is over.
    if (cursor >= windowStart) return { streak, error: null };
    // Ran off the start of the window unbroken: keep going further back.
    windowEnd = addDays(windowStart, -1);
  }
  return { streak, error: null };
}
