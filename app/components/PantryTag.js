import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';

const DELETE_THRESHOLD = 56;
const SPRING = { damping: 16, stiffness: 300, mass: 0.6 };
// Lower damping than the swipe-back spring above — the point here is a
// visible single overshoot-and-settle ("bounce"), not a quick snap.
const DROP_SPRING = { damping: 11, stiffness: 190, mass: 0.7 };

// A pantry item you can flick away in either direction, like pulling a
// token off a string, instead of only ever hunting for the small × —
// that stays as the accessible fallback for anyone who doesn't drag.
// Crossing the threshold mid-drag gives one light haptic (not repeated),
// then the chip flies the rest of the way off and fades before the
// actual removal fires, so the list never cuts the item away mid-motion.
//
// `drop`/`dropDelay`: when an item was JUST added (photo scan or typed
// text — see PantryContext's lastAddedIds), it mounts falling from
// above with a spring bounce, staggered by dropDelay ms from its
// siblings in the same batch. Items already in the pantry on screen
// load get drop=false and simply appear, same as before this existed.
export function PantryTag({ name, onRemove, disabled, drop = false, dropDelay = 0 }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const translateX = useSharedValue(0);
  const gone = useSharedValue(0);
  const crossedRef = useSharedValue(false);

  const dropY = useSharedValue(drop ? -36 : 0);
  const dropOpacity = useSharedValue(drop ? 0 : 1);
  const dropScale = useSharedValue(drop ? 0.7 : 1);
  useEffect(() => {
    if (!drop) return;
    dropY.value = withDelay(dropDelay, withSpring(0, DROP_SPRING));
    dropScale.value = withDelay(dropDelay, withSpring(1, DROP_SPRING));
    dropOpacity.value = withDelay(dropDelay, withTiming(1, { duration: 140 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const triggerRemove = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const removed = await onRemove();
    if (removed === false) {
      // Still on the shelf — bring the tag back instead of leaving it invisible.
      crossedRef.value = false;
      gone.value = withTiming(0, { duration: 180 });
      translateX.value = withSpring(0, SPRING);
    }
  };

  const pan = usePanGesture({
    enabled: !disabled,
    onUpdate: (e) => {
      'worklet';
      translateX.value = e.translationX;
      const past = Math.abs(e.translationX) > DELETE_THRESHOLD;
      if (past && !crossedRef.value) {
        crossedRef.value = true;
        scheduleOnRN(Haptics.impactAsync, Haptics.ImpactFeedbackStyle.Light);
      } else if (!past && crossedRef.value) {
        crossedRef.value = false;
      }
    },
    onDeactivate: (e) => {
      'worklet';
      if (Math.abs(e.translationX) > DELETE_THRESHOLD) {
        const direction = e.translationX > 0 ? 1 : -1;
        translateX.value = withTiming(direction * 260, { duration: 180 });
        gone.value = withTiming(1, { duration: 180 }, (finished) => {
          if (finished) scheduleOnRN(triggerRemove);
        });
      } else {
        translateX.value = withSpring(0, SPRING);
        crossedRef.value = false;
      }
    },
  });

  const style = useAnimatedStyle(() => {
    const goneScale = interpolate(gone.value, [0, 1], [1, 0.8], Extrapolation.CLAMP);
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: dropY.value },
        { scale: goneScale * dropScale.value },
      ],
      opacity: interpolate(gone.value, [0, 1], [1, 0]) * dropOpacity.value,
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.tag, style]}>
        <View style={styles.tagDot} />
        <Text style={styles.tagText}>{name}</Text>
        <Feather
          name="x"
          size={13}
          color={colors.inkMuted}
          onPress={!disabled ? triggerRemove : undefined}
          suppressHighlighting
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        />
      </Animated.View>
    </GestureDetector>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    tag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      paddingVertical: 8,
      paddingHorizontal: 13,
    },
    // The brand accent, not green: green is the fiber macro.
    tagDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
    tagText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: colors.ink },
  });
}
