import { useReducedMotion } from 'react-native-reanimated';

/**
 * Duration for a Reanimated CSS transition. CSS transitions ignore the system
 * Reduce Motion setting (springs and timings follow it), so this applies it:
 * a 'move' transition (position, size, scale) is cut to 1 ms, which still
 * lands on the end state; a 'fade' (opacity, colour) keeps its duration,
 * since a dissolve isn't motion (Apple keeps them under Reduce Motion).
 */
export function useTransitionMs(ms: number, kind: 'fade' | 'move' = 'fade'): number {
  const reduced = useReducedMotion();
  return reduced && kind === 'move' ? 1 : ms;
}
