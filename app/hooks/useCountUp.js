import { useEffect, useState } from 'react';
import { useSharedValue, useAnimatedReaction, withTiming, Easing } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { DURATION } from '../theme/motion';

// Drives a plain number from its previous value to `target` over `duration`,
// for a count-up label next to a ring/bar that's animating its own fill the
// same way. The animation itself runs on the UI thread as a normal
// Reanimated timing (and so already respects the OS reduce-motion setting,
// same as every other animation in the app); only the rounded integer
// crosses back to JS, via useAnimatedReaction, to re-render the <Text> —
// Text content can't be driven by useAnimatedProps the way a transform or
// opacity can, so this is the standard pattern for an animated number.
export function useCountUp(target, { duration = DURATION.hero } = {}) {
  const safeTarget = Number.isFinite(target) ? target : 0;
  const [display, setDisplay] = useState(Math.round(safeTarget));
  const progress = useSharedValue(safeTarget);

  useEffect(() => {
    progress.value = withTiming(safeTarget, { duration, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeTarget]);

  useAnimatedReaction(
    () => Math.round(progress.value),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setDisplay, current);
    },
  );

  return display;
}
