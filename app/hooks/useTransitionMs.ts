import { useReducedMotion } from 'react-native-reanimated';

/**
 * Duration for a Reanimated CSS transition. CSS transitions ignore the
 * system Reduce Motion setting (springs and timings follow it), so this
 * shortens them to 1 ms, which still lands on the end state.
 */
export function useTransitionMs(ms: number): number {
  return useReducedMotion() ? 1 : ms;
}
