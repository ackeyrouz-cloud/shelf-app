// Custom macro split: protein / carbs / fat as whole percentages of a FIXED
// calorie target. Changing the split never changes calories. Fiber is not
// part of the split (it stays 14 g per 1,000 kcal, 25-40 g).
import type { Direction } from './targets';

export type MacroKey = 'protein' | 'carbs' | 'fat';
export type Split = Record<MacroKey, number>;

export const MACROS: MacroKey[] = ['protein', 'carbs', 'fat'];
export const KCAL_PER_G: Split = { protein: 4, carbs: 4, fat: 9 };

const CARBS_MAX_G_PER_KG: Record<Direction, number> = { lose: 4, maintain: 5, gain: 6 };

/** Integer percentages that sum to exactly 100 (largest remainder). */
export function toWholePercents(raw: Split): Split {
  const total = raw.protein + raw.carbs + raw.fat;
  if (!(total > 0)) return { protein: 34, carbs: 33, fat: 33 };
  const exact = MACROS.map((k) => ({ k, v: (raw[k] / total) * 100 }));
  const floors = exact.map((e) => ({ ...e, f: Math.floor(e.v) }));
  let left = 100 - floors.reduce((a, e) => a + e.f, 0);
  floors.sort((a, b) => b.v - b.f - (a.v - a.f));
  const out = {} as Split;
  for (const e of floors) {
    out[e.k] = e.f + (left > 0 ? 1 : 0);
    if (left > 0) left -= 1;
  }
  return out;
}

/** The split a set of gram targets amounts to. */
export function splitFromGrams(grams: Split): Split {
  return toWholePercents({
    protein: grams.protein * KCAL_PER_G.protein,
    carbs: grams.carbs * KCAL_PER_G.carbs,
    fat: grams.fat * KCAL_PER_G.fat,
  });
}

/** Grams for a split of a calorie target. */
export function gramsFromSplit(calories: number, split: Split): Split {
  return {
    protein: Math.round((calories * split.protein) / 100 / KCAL_PER_G.protein),
    carbs: Math.round((calories * split.carbs) / 100 / KCAL_PER_G.carbs),
    fat: Math.round((calories * split.fat) / 100 / KCAL_PER_G.fat),
  };
}

/**
 * Sets one macro to `pct` and shares the rest between the other two in
 * their current proportion (evenly if both are 0). Always sums to 100.
 */
export function rebalance(split: Split, macro: MacroKey, pct: number): Split {
  'worklet';
  const p = Math.min(100, Math.max(0, Math.round(pct)));
  const others: MacroKey[] =
    macro === 'protein' ? ['carbs', 'fat'] : macro === 'carbs' ? ['protein', 'fat'] : ['protein', 'carbs'];
  const otherTotal = split[others[0]] + split[others[1]];
  const rest = 100 - p;
  const raw = { [macro]: p } as Split;
  raw[others[0]] = otherTotal > 0 ? (split[others[0]] / otherTotal) * rest : rest / 2;
  raw[others[1]] = rest - raw[others[0]];
  // Keep the moved macro exact; round only the other two.
  const a = Math.floor(raw[others[0]]);
  const b = rest - a;
  const firstUp = raw[others[0]] - a >= 0.5 && b - 1 >= 0;
  return {
    ...({ [macro]: p } as Split),
    [others[0]]: firstUp ? a + 1 : a,
    [others[1]]: firstUp ? b - 1 : b,
  } as Split;
}

/** Sets one macro by grams (calories fixed), rebalancing the others. */
export function rebalanceByGrams(split: Split, macro: MacroKey, grams: number, calories: number): Split {
  if (!(calories > 0)) return split;
  return rebalance(split, macro, ((grams * KCAL_PER_G[macro]) / calories) * 100);
}

export interface SplitIssue {
  macro: MacroKey | 'total';
  /** One calm sentence. */
  message: string;
}

export interface SplitCheck {
  /** Can't save until fixed. */
  hard: SplitIssue[];
  /** Allowed, worth a gentle note. */
  soft: SplitIssue[];
}

/** Hard limits and soft notes for a split. Thresholds per the owner's spec. */
export function checkSplit(split: Split, calories: number, weightKg: number, direction: Direction): SplitCheck {
  const hard: SplitIssue[] = [];
  const soft: SplitIssue[] = [];
  const total = split.protein + split.carbs + split.fat;
  if (total !== 100) {
    hard.push({ macro: 'total', message: `The three macros need to add up to 100%; they're at ${total}%.` });
  }
  const g = gramsFromSplit(calories, split);
  const proteinPerKg = g.protein / weightKg;
  const fatPerKg = g.fat / weightKg;
  const carbCap = weightKg * CARBS_MAX_G_PER_KG[direction];

  if (proteinPerKg < 0.6) {
    hard.push({
      macro: 'protein',
      message: 'Protein is lower than Shelf can save for your weight; it needs enough to protect muscle and health.',
    });
  } else if (proteinPerKg < 0.8) {
    soft.push({ macro: 'protein', message: 'Protein is below the usual range for your weight.' });
  } else if (proteinPerKg > 3) {
    soft.push({ macro: 'protein', message: 'Protein is above the usual range for your weight.' });
  }

  if (fatPerKg < 0.5) {
    hard.push({
      macro: 'fat',
      message:
        'Fat is lower than Shelf can save for your weight: your body needs it for hormones and to absorb vitamins.',
    });
  } else if (fatPerKg < 0.6 || split.fat < 20) {
    soft.push({
      macro: 'fat',
      message: 'Very low fat can affect hormones and how you absorb vitamins A, D, E and K.',
    });
  } else if (split.fat > 45) {
    soft.push({ macro: 'fat', message: 'Very high fat is hard to sustain for most people day to day.' });
  }

  if (g.carbs < 50) {
    soft.push({
      macro: 'carbs',
      message: 'Under 50 g of carbs is keto territory: it suits some people, but it takes adjusting to.',
    });
  } else if (g.carbs > carbCap + 0.5) {
    soft.push({
      macro: 'carbs',
      message:
        'These carbs are above the usual cap for your weight and goal, an amount meant for heavy endurance training.',
    });
  }
  return { hard, soft };
}
