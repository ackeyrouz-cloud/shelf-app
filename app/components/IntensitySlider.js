import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, runOnJS } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HARVEST_GRADIENT, HARVEST_GRADIENT_START, HARVEST_GRADIENT_END } from '../theme/gradients';
import { INTENSITY_LEVELS } from '../lib/trainingTypes';

const STEPS = INTENSITY_LEVELS.map((l) => l.v);
const SPRING = { damping: 20, stiffness: 300, mass: 0.6 };
const THUMB_SIZE = 40;

// A 4-step segmented slider (not a continuous one — intensity only ever
// takes one of 4 values) with a draggable gradient thumb. Every time the
// drag crosses into a different step it fires a light haptic immediately
// (the "tick"), independent of the final onChange, which only fires once
// per distinct resting step so the caller isn't re-animating targets on
// every intermediate frame of a drag. Labels sit in their own row BELOW
// the track, never inside it, so the thumb can never slide over them.
export function IntensitySlider({ value, onChange, disabled = false }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [trackWidth, setTrackWidth] = useState(0);
  // A ref mirrors activeIndex for synchronous reads inside the pan
  // gesture's per-frame JS callback (it needs the latest value
  // immediately, not whatever it was at the last render); the state
  // alongside it is what the segment labels actually render from.
  const [activeIndex, setActiveIndex] = useState(Math.max(0, STEPS.indexOf(value)));
  const activeIndexRef = useRef(activeIndex);
  const thumbX = useSharedValue(0);
  const dragStartX = useSharedValue(0);

  const stepWidth = trackWidth > 0 ? trackWidth / STEPS.length : 0;
  const indexToX = (index) => index * stepWidth + stepWidth / 2 - THUMB_SIZE / 2;

  // Re-sync the thumb's resting position when `value` changes from
  // outside (e.g. switching to a different day) without a drag in
  // flight. This has to live in an effect, not directly in the render
  // body — React only tolerates a conditional setState mid-render when
  // nothing else about the tree forces repeated remounts, and doing it
  // here instead removes that fragility entirely (this is what was
  // actually causing Profile's "Too many re-renders" crash).
  useEffect(() => {
    if (trackWidth <= 0) return;
    const targetIndex = Math.max(0, STEPS.indexOf(value));
    if (activeIndexRef.current !== targetIndex) {
      activeIndexRef.current = targetIndex;
      setActiveIndex(targetIndex);
      thumbX.value = withSpring(indexToX(targetIndex), SPRING);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, trackWidth]);

  const commitIndex = (index) => {
    if (activeIndexRef.current !== index) {
      activeIndexRef.current = index;
      setActiveIndex(index);
      onChange(STEPS[index]);
    }
  };
  const tickHaptic = () => {
    Haptics.selectionAsync();
  };

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .onStart(() => {
      dragStartX.value = thumbX.value;
    })
    .onUpdate((e) => {
      const raw = dragStartX.value + e.translationX;
      const clamped = Math.min(trackWidth - THUMB_SIZE, Math.max(0, raw));
      thumbX.value = clamped;
      const index = Math.min(STEPS.length - 1, Math.max(0, Math.round((clamped + THUMB_SIZE / 2) / stepWidth - 0.5)));
      if (index !== activeIndexRef.current) {
        runOnJS(tickHaptic)();
        runOnJS(commitIndex)(index);
      }
    })
    .onEnd(() => {
      thumbX.value = withSpring(indexToX(activeIndexRef.current), SPRING);
    });

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumbX.value }] }));

  const tapStep = (index) => {
    if (disabled || index === activeIndexRef.current) return;
    Haptics.selectionAsync();
    commitIndex(index);
    thumbX.value = withSpring(indexToX(index), SPRING);
  };

  return (
    <View>
      <View
        style={[styles.track, disabled && styles.trackDisabled]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          setTrackWidth(w);
          thumbX.value = (w / STEPS.length) * activeIndexRef.current + w / STEPS.length / 2 - THUMB_SIZE / 2;
        }}
      >
        {trackWidth > 0 && (
          <GestureDetector gesture={pan}>
            <Animated.View style={[styles.thumb, thumbStyle]}>
              <LinearGradient
                colors={HARVEST_GRADIENT}
                start={HARVEST_GRADIENT_START}
                end={HARVEST_GRADIENT_END}
                style={StyleSheet.absoluteFillObject}
              />
            </Animated.View>
          </GestureDetector>
        )}
      </View>
      <View style={styles.labelsRow}>
        {INTENSITY_LEVELS.map((level, i) => (
          <View key={level.v} style={styles.segment} onTouchEnd={() => tapStep(i)}>
            <Text style={[styles.segmentLabel, i === activeIndex && styles.segmentLabelActive]}>{level.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    track: {
      height: THUMB_SIZE,
      borderRadius: THUMB_SIZE / 2,
      borderCurve: 'continuous',
      backgroundColor: colors.surfaceAlt,
      justifyContent: 'center',
      position: 'relative',
    },
    trackDisabled: { opacity: 0.45 },
    labelsRow: { flexDirection: 'row', marginTop: 6 },
    segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 20 },
    segmentLabel: { fontFamily: FONTS.bodyBold, fontSize: 10.5, color: colors.inkMuted },
    segmentLabelActive: { color: colors.ink },
    thumb: {
      position: 'absolute',
      top: 2,
      left: 2,
      width: THUMB_SIZE - 4,
      height: THUMB_SIZE - 4,
      borderRadius: (THUMB_SIZE - 4) / 2,
      overflow: 'hidden',
      boxShadow: '0 4px 10px rgba(255,138,76,0.5)',
      backgroundColor: HARVEST_GRADIENT[0], // fallback if the gradient layer fails to paint
    },
  });
}
