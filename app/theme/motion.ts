// Shelf's one motion language. Values are taken from the springs already in
// the app; components move onto these during the redesign.
export const SPRING = {
  press: { damping: 14, stiffness: 300, mass: 0.5 }, // buttons, selectable cards
  snap: { damping: 18, stiffness: 260, mass: 0.7 }, // swipe-back, selection, drag, toast
  sheet: { damping: 22, stiffness: 260, mass: 0.9 }, // bottom sheets
  arrive: { damping: 11, stiffness: 190, mass: 0.7 }, // one visible bounce: hero moments only
} as const;

export const DURATION = { fast: 180, base: 300, enter: 320, hero: 900 } as const;

export const STAGGER_MS = 70;
