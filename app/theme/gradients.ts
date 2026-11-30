// The one signature gradient: the screen's primary action (gradient
// buttons), the calorie ring stroke and the "Ready now" badge. Tabs and
// other actions use solid ink. Same
// stops in light and dark mode. Ink-colored text/icons sit on it in both
// themes — verified AA at every stop, worst case (the coral end) is 6.2:1.
export const HARVEST_GRADIENT = ['#FFC46B', '#FF9A57', '#FF7A59'] as const;
export const HARVEST_GRADIENT_LOCATIONS = [0, 0.5, 1] as const;
// react-native-linear-gradient's start/end points approximate the brief's
// "linear 100deg" — 100deg from vertical is just past horizontal, tilted
// slightly downward left-to-right.
export const HARVEST_GRADIENT_START = { x: 0, y: 0.18 };
export const HARVEST_GRADIENT_END = { x: 1, y: 0.82 };

// The one dark "hero" card per key screen (today's calorie ring on
// Profile, the recipe-results header) — white text throughout, same
// stops in both themes. In dark mode the page background is already this
// dark, so the hero is lifted with a warm glow halo (see makeCommonStyles'
// `heroGlow`) rather than by being darker than its surroundings.
export const HERO_GRADIENT = ['#2E2620', '#1A1613'] as const;
export const HERO_GRADIENT_START = { x: 0.2, y: 0.05 };
export const HERO_GRADIENT_END = { x: 0.9, y: 1 };
