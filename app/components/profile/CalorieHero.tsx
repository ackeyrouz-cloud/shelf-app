import React, { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { RING_SIZE, SPACE } from '../../theme/layout';
import { SCALE, SLIDE, SPRING } from '../../theme/motion';
import { CalorieRing } from '../CalorieRing';

const SWIPE_DISTANCE = 56;
// How far the ring follows the finger, as a fraction of the drag.
const FOLLOW = 0.3;
// How far the ring gives when there is no later day to go to.
const EDGE_GIVE = SPACE.s;

interface Props {
  value: number;
  target: number;
  pulseKey: number;
  /** 'YYYY-MM-DD' of the day shown; a change slides the ring in. */
  dayKey: string;
  /** False while the shown day's meals are still loading. */
  settled: boolean;
  canGoForward: boolean;
  onPreviousDay: () => void;
  onNextDay: () => void;
}

// The calorie ring, which also moves between days: swipe right for the day
// before, left for the day after. However the day changes (swipe or the date
// pill), the ring slides in from that side, and its numbers stay dimmed
// until the new day's meals have arrived.
//
// Only transforms move here: opacity over the Skia canvas would force iOS to
// composite it off-screen every frame.
export function CalorieHero({
  value,
  target,
  pulseKey,
  dayKey,
  settled,
  canGoForward,
  onPreviousDay,
  onNextDay,
}: Props) {
  const reducedMotion = useReducedMotion();
  const translateX = useSharedValue(0);
  const scale = useSharedValue(1);

  const lastDay = useRef(dayKey);
  useEffect(() => {
    if (dayKey === lastDay.current) return;
    // A later day arrives from the right, an earlier one from the left.
    const direction = dayKey > lastDay.current ? 1 : -1;
    lastDay.current = dayKey;
    if (reducedMotion) return;
    translateX.value = direction * SLIDE;
    translateX.value = withSpring(0, SPRING.snap);
  }, [dayKey, reducedMotion, translateX]);

  const changeDay = (direction: -1 | 1) => {
    Haptics.selectionAsync();
    if (direction < 0) onPreviousDay();
    else onNextDay();
  };

  // Horizontal only, so a vertical scroll that starts on the ring still scrolls.
  const pan = usePanGesture({
    activeOffsetX: [-16, 16],
    failOffsetY: [-12, 12],
    // Only once the drag is really horizontal, never on a scroll or a tap.
    onActivate: () => {
      'worklet';
      if (!reducedMotion) scale.value = withSpring(SCALE.hero, SPRING.press);
    },
    onUpdate: (e) => {
      'worklet';
      if (reducedMotion) return;
      const atEdge = e.translationX < 0 && !canGoForward;
      // At today the ring gives only a little, so the swipe still answers.
      translateX.value = atEdge ? Math.max(-EDGE_GIVE, e.translationX * FOLLOW * FOLLOW) : e.translationX * FOLLOW;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationX > SWIPE_DISTANCE) scheduleOnRN(changeDay, -1);
      else if (e.translationX < -SWIPE_DISTANCE && canGoForward) scheduleOnRN(changeDay, 1);
    },
    onFinalize: () => {
      'worklet';
      scale.value = withSpring(1, SPRING.press);
      translateX.value = withSpring(0, SPRING.snap);
    },
  });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.wrap, style]}>
        <CalorieRing value={value} target={target} size={RING_SIZE} pulseKey={pulseKey} pending={!settled} />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center' },
});
