// Body measurements: canonical metric storage, display conversion only.
//
// The rule that prevents drift: state is always kg / cm. A display value
// (lb, ft+in) becomes metric only when the user PICKS it, via lbToKg /
// ftInToCm with exact factors. Nothing ever converts metric → display →
// metric, so toggling units any number of times can't move the stored value.

/** Exact by definition (international yard and pound, 1959). */
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;
export const IN_PER_FT = 12;

export type UnitSystem = 'metric' | 'imperial';

export const RANGES = {
  weightKg: { min: 30, max: 300 },
  heightCm: { min: 120, max: 230 },
} as const;

/** Picker steps in each unit. */
export const STEPS = { kg: 0.1, lb: 0.5, cm: 1, in: 1 } as const;

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function cmToIn(cm: number): number {
  return cm / CM_PER_IN;
}

export function inToCm(inches: number): number {
  return inches * CM_PER_IN;
}

/** Rounds to the nearest picker step, without float noise (72.5, not 72.50000001). */
export function snapToStep(value: number, step: number): number {
  const decimals = step >= 1 ? 0 : Math.max(0, Math.ceil(-Math.log10(step)));
  return Number((Math.round(value / step) * step).toFixed(decimals));
}

/** What a weight reads as in a unit, snapped to that unit's step. */
export function weightForDisplay(kg: number, unit: UnitSystem): number {
  return unit === 'imperial' ? snapToStep(kgToLb(kg), STEPS.lb) : snapToStep(kg, STEPS.kg);
}

/** The kg value for a weight the user picked in a unit. */
export function weightFromDisplay(value: number, unit: UnitSystem): number {
  return unit === 'imperial' ? lbToKg(value) : value;
}

/** Whole feet and inches (inches 0-11), rounding to the nearest inch. */
export function cmToFtIn(cm: number): { ft: number; in: number } {
  const totalIn = Math.round(cmToIn(cm));
  return { ft: Math.floor(totalIn / IN_PER_FT), in: totalIn % IN_PER_FT };
}

export function ftInToCm(ft: number, inches: number): number {
  return inToCm(ft * IN_PER_FT + inches);
}

/** "72.5 kg", "159.5 lb". */
export function formatWeight(kg: number, unit: UnitSystem): string {
  const v = weightForDisplay(kg, unit);
  return unit === 'imperial' ? `${v.toFixed(1).replace(/\.0$/, '')} lb` : `${v.toFixed(1)} kg`;
}

/** "174 cm", "5 ft 9 in". */
export function formatHeight(cm: number, unit: UnitSystem): string {
  if (unit === 'imperial') {
    const { ft, in: inches } = cmToFtIn(cm);
    return `${ft} ft ${inches} in`;
  }
  return `${Math.round(cm)} cm`;
}

/** A calm sentence when out of range, or null. */
export function validateWeight(kg: number, unit: UnitSystem): string | null {
  if (!Number.isFinite(kg)) return 'Enter your weight as a number.';
  const { min, max } = RANGES.weightKg;
  if (kg >= min - 1e-9 && kg <= max + 1e-9) return null;
  const lo = unit === 'imperial' ? `${Math.round(kgToLb(min))} lb` : `${min} kg`;
  const hi = unit === 'imperial' ? `${Math.round(kgToLb(max))} lb` : `${max} kg`;
  return `Shelf works with weights from ${lo} to ${hi}.`;
}

export function validateHeight(cm: number, unit: UnitSystem): string | null {
  if (!Number.isFinite(cm)) return 'Enter your height as a number.';
  const { min, max } = RANGES.heightCm;
  if (cm >= min - 1e-9 && cm <= max + 1e-9) return null;
  const lo = unit === 'imperial' ? formatHeight(min, unit) : `${min} cm`;
  const hi = unit === 'imperial' ? formatHeight(max, unit) : `${max} cm`;
  return `Shelf works with heights from ${lo} to ${hi}.`;
}

export function clampWeightKg(kg: number): number {
  return Math.min(RANGES.weightKg.max, Math.max(RANGES.weightKg.min, kg));
}

export function clampHeightCm(cm: number): number {
  return Math.min(RANGES.heightCm.max, Math.max(RANGES.heightCm.min, cm));
}
