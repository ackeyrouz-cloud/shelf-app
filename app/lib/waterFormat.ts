// Pure display math for water totals (no Supabase import, so it's testable
// under plain Node).
import { UNITS } from './units';

/** "1.2" + " / 2.5 L", "800" + " / 900 ml" or "41" + " / 68 fl oz". */
export function formatWaterProgress(
  amountMl: number,
  targetMl: number,
  unitSystem: string,
): { current: string; rest: string } {
  if (unitSystem === 'imperial') {
    const flOz = (ml: number) => String(Math.round(ml / UNITS.flOz.toGrams));
    return { current: flOz(amountMl), rest: ` / ${flOz(targetMl)} fl oz` };
  }
  if (targetMl >= 1000) {
    const litres = (ml: number) => (ml / 1000).toFixed(1);
    return { current: litres(amountMl), rest: ` / ${litres(targetMl)} L` };
  }
  return { current: String(Math.round(amountMl)), rest: ` / ${Math.round(targetMl)} ml` };
}

/** Whether water meets its goal as the user sees the numbers (see above). */
export function waterGoalMet(amountMl: number, targetMl: number, unitSystem: string): boolean {
  if (targetMl <= 0) return false;
  const { current, rest } = formatWaterProgress(amountMl, targetMl, unitSystem);
  const goal = parseFloat(rest.replace(/[^0-9.]/g, ''));
  return parseFloat(current) >= goal;
}
