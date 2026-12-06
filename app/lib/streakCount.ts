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

/** Monday of the week a date falls in, as a day key: one rest day per week. */
export function weekKey(date: Date): string {
  const offset = (date.getDay() + 6) % 7; // Monday 0 ... Sunday 6
  return dayKey(addDays(date, -offset));
}

export interface StreakResult {
  /** Logged days in the current run. A run allows one rest day per week. */
  streak: number;
  /** Logged days so far this week (Monday to today), shown when there's no run. */
  weekDays: number;
  error: unknown;
}

// A kind streak: every Monday-to-Sunday week includes one rest day, so a
// single missed day never ends the run. Only a second missed day in the
// same week does, and even then the screen shows this week's kitchen days
// rather than a zero.
export async function countStreak(
  fetchDays: FetchDays,
  today: Date = new Date(),
  windowDays: number = STREAK_WINDOW_DAYS,
): Promise<StreakResult> {
  const start = addDays(today, 0); // local midnight
  let windowEnd = start;
  let cursor: Date | null = null; // the next day the run looks at
  let streak = 0;
  let weekDays = 0;
  const restUsed = new Set<string>(); // weeks whose rest day is spent
  const logged = new Set<string>(); // every logged day seen so far

  // A run can't be longer than the account, so this is only a safety stop.
  for (let page = 0; page < 200; page += 1) {
    const windowStart = addDays(windowEnd, -(windowDays - 1));
    const { days, error } = await fetchDays(windowStart, windowEnd);
    if (error) return { streak, weekDays, error };
    for (const d of days) logged.add(d);

    if (cursor === null) {
      const monday = addDays(start, -((start.getDay() + 6) % 7));
      for (let d = monday; d <= start; d = addDays(d, 1)) if (logged.has(dayKey(d))) weekDays += 1;
      // Today not logged yet doesn't count against anything.
      cursor = logged.has(dayKey(start)) ? start : addDays(start, -1);
    }

    while (cursor >= windowStart) {
      if (logged.has(dayKey(cursor))) {
        streak += 1;
      } else if (!restUsed.has(weekKey(cursor))) {
        // The week's rest day: skipped, not counted, run continues, but only
        // when it bridges back to a logged day (never extends a run that had
        // already ended). A missed Sunday and Monday are two weeks' rest
        // days, so that pair bridges too.
        const before = addDays(cursor, -1);
        const twoBefore = addDays(cursor, -2);
        const pairOk = weekKey(before) !== weekKey(cursor) && !restUsed.has(weekKey(before));
        if (twoBefore < windowStart && !logged.has(dayKey(before))) break; // need an older page to decide
        if (before < windowStart) break;
        if (logged.has(dayKey(before))) {
          restUsed.add(weekKey(cursor));
        } else if (pairOk && logged.has(dayKey(twoBefore))) {
          restUsed.add(weekKey(cursor));
          restUsed.add(weekKey(before));
          cursor = before; // skip both rest days
        } else {
          return { streak, weekDays, error: null };
        }
      } else {
        return { streak, weekDays, error: null };
      }
      cursor = addDays(cursor, -1);
    }
    windowEnd = addDays(windowStart, -1);
  }
  return { streak, weekDays, error: null };
}
