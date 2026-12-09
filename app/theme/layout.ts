// Sizes the redesigned screens share. Colors live in ./colors, springs in
// ./motion.

/**
 * At most three of these per screen. `heading` is the onboarding and
 * settings screen title (common.h1).
 */
export const TYPE = { hero: 56, title: 40, heading: 32, body: 17, small: 13 } as const;

/** 8-pt grid; `xs` only inside a component. */
export const SPACE = { xs: 4, s: 8, m: 16, l: 24, xl: 32 } as const;

/**
 * The glow under the one gradient element: how far it drops, how wide it
 * spreads, and how strong it is (a little stronger while pressed). Kept
 * tight so it reads as a glow under the button, not a haze on nearby cards.
 */
export const GLOW = { depth: 8, spread: 16, opacity: 0.28, pressedOpacity: 0.42 } as const;

/** Icons that sit beside body text in a row or card. */
export const ICON = { row: 24 } as const;

export const RADIUS = { card: 24, sheet: 32, pill: 999 } as const;

/** The Profile calorie ring. */
export const RING_SIZE = 256;

/** Placeholder width for a chip whose label is still loading. */
export const CHIP_SKELETON_WIDTH = 176;

/** Smallest touch target. */
export const HIT = 44;

/** A large, screen-level button. */
export const HIT_LARGE = 56;

/** The floating tab bar (MainTabs). */
export const TAB_BAR = { height: 64, minBottom: 16, side: 24 } as const;

/** Distance from the screen's bottom edge to the tab bar. */
export function tabBarOffset(insetBottom: number): number {
  return Math.max(insetBottom, TAB_BAR.minBottom);
}

/** Bottom padding that lets a tab screen's last row scroll clear of the bar. */
export function tabContentPadding(insetBottom: number): number {
  return tabBarOffset(insetBottom) + TAB_BAR.height + SPACE.m;
}

/** One glass jar on the shelf (components/shelf/JarShelf), in points. */
export const JAR = { w: 32, h: 48, neck: 4, lid: 8, inset: 4, gap: 8, perRow: 7 } as const;
