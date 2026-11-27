import React from 'react';
import { StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SPRING } from '../../theme/motion';
import { SkiaCalorieRing } from '../SkiaCalorieRing';

const SWIPE_DISTANCE = 56;
const RING_SIZE = 256;
// How far the ring follows the finger, as a fraction of the drag.
const FOLLOW = 0.3;

interface Props {
  value: number;
  target: number;
  pulseKey: number;
  canGoForward: boolean;
  onPreviousDay: () => void;
  onNextDay: () => void;
}

// The calorie ring, which also moves between days: swipe right for the day
// before, left for the day after. The date pill does the same for anyone who
// doesn't swipe.
export function CalorieHero({ value, target, pulseKey, canGoForward, onPreviousDay, onNextDay }: Props) {
  const reducedMotion = useReducedMotion();
  const translateX = useSharedValue(0);

  const changeDay = (direction: -1 | 1) => {
    Haptics.selectionAsync();
    if (direction < 0) onPreviousDay();
    else onNextDay();
  };

  // Horizontal only, so a vertical scroll that starts on the ring still scrolls.
  const pan = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      if (reducedMotion) return;
      const blocked = e.translationX < 0 && !canGoForward;
      translateX.value = blocked ? 0 : e.translationX * FOLLOW;
    })
    .onEnd((e) => {
      if (e.translationX > SWIPE_DISTANCE) runOnJS(changeDay)(-1);
      else if (e.translationX < -SWIPE_DISTANCE && canGoForward) runOnJS(changeDay)(1);
    })
    .onFinalize(() => {
      translateX.value = withSpring(0, SPRING.snap);
    });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.wrap, style]}>
        <View>
          <SkiaCalorieRing value={value} target={target} size={RING_SIZE} pulseKey={pulseKey} />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center' },
});
