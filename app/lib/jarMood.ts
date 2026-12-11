// Jar, the mascot: what it looks like and says for a day. Pure, so tested.
// Direction B (owner, 2026-12-10): any log counts and there is nothing to
// reach. One layer per log up to three; the lid is on until the day's first
// log, and a past day's jar is lidded on the shelf. Copy never counts what's
// left, never mentions calories or fullness, and never guilts.

export const MAX_JAR_LAYERS = 3;

export type JarMood = 'hungry' | 'happy' | 'proud' | 'sleepy' | 'giggle' | 'blink';

export interface JarDay {
  /** Meals logged on the day shown. */
  count: number;
  /** The day shown is today. */
  isToday: boolean;
  /** Kitchen days ever, before today's logs (0 = brand new). */
  kitchenDays: number;
}

export interface JarLook {
  layers: number;
  lidOn: boolean;
  mood: JarMood;
  line: string;
  /** VoiceOver: what Jar shows, without a target. */
  label: string;
}

export function jarLook({ count, isToday, kitchenDays }: JarDay): JarLook {
  const layers = Math.max(0, Math.min(MAX_JAR_LAYERS, Math.floor(count)));
  const meals = `${count} meal${count === 1 ? '' : 's'} logged`;
  if (!isToday) {
    return {
      layers,
      lidOn: true,
      mood: count > 0 ? 'proud' : 'sleepy',
      line: count > 0 ? 'This jar’s on the shelf.' : 'A quiet day.',
      label: `Jar for this day, ${meals}`,
    };
  }
  if (count <= 0) {
    return {
      layers: 0,
      lidOn: true,
      mood: 'hungry',
      line: kitchenDays === 0 ? 'Hi, I’m Jar! Log a meal to add my first layer.' : 'What’s cooking today?',
      label: 'Jar, ready for today’s first meal',
    };
  }
  // About the jar, never a count or fullness (owner, 2026-12-10).
  const line = count === 1 ? 'Lid’s off. Tasty start!' : count === 2 ? 'Getting colorful in here!' : 'A sunset in a jar!';
  return { layers, lidOn: false, mood: 'happy', line, label: `Jar, ${meals} today` };
}

/** Tap reactions, taken in turn (never random, never a reward). */
export const TAP_REACTIONS = ['wiggle', 'giggle', 'blink'] as const;
export type TapReaction = (typeof TAP_REACTIONS)[number];

export function nextReaction(tapCount: number): TapReaction {
  return TAP_REACTIONS[((tapCount % TAP_REACTIONS.length) + TAP_REACTIONS.length) % TAP_REACTIONS.length];
}

/**
 * What a change in today's count should play. Only a real increase on the
 * same day animates; the first load, a day change or a delete never does.
 */
export function fillEvent(previous: number | null, next: number): 'none' | 'pop' | 'layer' | 'splash' {
  if (previous == null || next <= previous) return 'none';
  if (previous === 0) return 'pop';
  return previous < MAX_JAR_LAYERS ? 'layer' : 'splash';
}
