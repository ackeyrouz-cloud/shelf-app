// Body-measurement conversions for the app-wide unit system setting
// (profiles.unit_system). Storage is always metric (kg, cm); these convert
// only at the display/input boundary. The exact factors live in
// lib/bodyUnits.ts, the single source for body units.
export { kgToLb, lbToKg, cmToIn, inToCm } from './bodyUnits';
