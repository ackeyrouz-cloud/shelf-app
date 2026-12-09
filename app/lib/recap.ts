// The Sunday recap: only what happened this week (Monday to today). Pure, so
// tested. Never calories, weight, comparisons or days without logs.

export interface WeekLog {
  log_date: string;
  source: string | null;
  recipe_title: string | null;
}

export interface Recap {
  kitchenDays: number;
  meals: number;
  recipesCooked: number;
  newStamps: number;
  mostCooked: string | null;
  /** Meals on each kitchen day, oldest first: one jar each on the recap. */
  dayMeals: number[];
}

export function buildRecap(logs: WeekLog[], newStampTitles: string[]): Recap {
  const days = new Set(logs.map((l) => l.log_date));
  const cooked = logs.filter((l) => l.source === 'recipe' && l.recipe_title);
  const byTitle = new Map<string, { title: string; n: number }>();
  for (const l of cooked) {
    const key = String(l.recipe_title).toLowerCase().trim();
    const entry = byTitle.get(key) ?? { title: String(l.recipe_title), n: 0 };
    entry.n += 1;
    byTitle.set(key, entry);
  }
  let mostCooked: string | null = null;
  let best = 1; // only named when something was cooked more than once
  for (const { title, n } of byTitle.values()) {
    if (n > best) {
      best = n;
      mostCooked = title;
    }
  }
  return {
    kitchenDays: days.size,
    meals: logs.length,
    recipesCooked: cooked.length,
    newStamps: newStampTitles.length,
    mostCooked,
    dayMeals: [...days].sort().map((d) => logs.filter((l) => l.log_date === d).length),
  };
}

/** Monday of the week a date falls in (local), as YYYY-MM-DD. */
export function weekStart(date: Date): Date {
  const offset = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset);
}

export const isSunday = (date: Date) => date.getDay() === 0;
