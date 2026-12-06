import { LinearTransition } from 'react-native-reanimated';

// Shelf's one motion language. Values are taken from the springs already in
// the app; components move onto these during the redesign.
export const SPRING = {
  press: { damping: 14, stiffness: 300, mass: 0.5 }, // buttons, selectable cards
  snap: { damping: 18, stiffness: 260, mass: 0.7 }, // swipe-back, selection, drag, toast
  sheet: { damping: 22, stiffness: 260, mass: 0.9 }, // bottom sheets
  arrive: { damping: 11, stiffness: 190, mass: 0.7 }, // one visible bounce: hero moments only
} as const;

export const DURATION = {
  fast: 180,
  base: 300,
  enter: 320,
  hero: 900,
  // Target-hit celebration: the glow rises and fades, particles fly out.
  glowIn: 220,
  glowOut: 650,
  burst: 550,
  // A just-logged meal's row: tinted, held, then faded back to the card.
  highlightHold: 700,
  highlightFade: 900,
  // Skeleton breathing, one direction.
  pulse: 650,
  // The short "working it out" beat before first-time targets appear.
  think: 850,
  // A milestone note stays this long, then fades (tap closes it sooner).
  noteHold: 5000,
} as const;

// Opacity of content that is still loading or switched off.
export const DIM = 0.4;

export const STAGGER_MS = 70;

// How far a pressed element shrinks: 0.96 for buttons and chips, 0.98 for the
// large hero ring (a big surface needs less travel to read as pressed). `pop`
// is the small bump that confirms an amount went up; `reward` the slightly
// bigger one for a goal met.
export const SCALE = { press: 0.96, hero: 0.98, pop: 1.06, reward: 1.12 } as const;

// How far the ring slides in from the side after a day change.
export const SLIDE = 24;

// Springs a view to its new size; layout transitions follow Reduce Motion.
export function resizeTransition() {
  return LinearTransition.springify()
    .damping(SPRING.snap.damping)
    .stiffness(SPRING.snap.stiffness)
    .mass(SPRING.snap.mass);
}
