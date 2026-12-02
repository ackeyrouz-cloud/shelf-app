import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HIT, SPACE, TYPE } from '../theme/layout';
import { SPRING } from '../theme/motion';
import { INTENSITY_LEVELS } from '../lib/trainingTypes';

const STEPS = INTENSITY_LEVELS.map((l) => l.v);
const LAST = STEPS.length - 1;
const THUMB = 28;
const DOT = 8;

// A 4-step slider (intensity only takes 4 values). Drag the thumb or tap a
// label; every step crossed ticks, and the choice is reported once, on
// release, so one drag is one save. `value` stays the source of truth, so a
// failed save that reverts it moves the thumb back.
export function IntensitySlider({ value, onChange, disabled = false }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [trackWidth, setTrackWidth] = useState(0);
  const saved = Math.max(0, STEPS.indexOf(value));
  // The step under the finger mid-drag; null when not dragging.
  const [preview, setPreview] = useState(null);
  const index = preview ?? saved;
  const stepWidth = trackWidth / STEPS.length;
  const thumbX = useSharedValue(0);
  // Where the thumb is during a drag, kept on the UI thread.
  const dragIndex = useSharedValue(saved);
  const dragging = useSharedValue(false);

  useEffect(() => {
    if (stepWidth <= 0 || dragging.value) return;
    dragIndex.value = saved;
    thumbX.value = withSpring(saved * stepWidth + (stepWidth - THUMB) / 2, SPRING.snap);
  }, [saved, stepWidth, thumbX, dragIndex, dragging]);

  const select = (next) => {
    if (disabled || next === saved) return;
    Haptics.selectionAsync();
    onChange(STEPS[next]);
  };

  const showPreview = (next) => {
    Haptics.selectionAsync();
    setPreview(next);
  };

  const release = (next) => {
    setPreview(null);
    if (next !== saved) onChange(STEPS[next]);
  };

  const pan = usePanGesture({
    enabled: !disabled,
    activeOffsetX: [-8, 8],
    failOffsetY: [-10, 10],
    onActivate: () => {
      'worklet';
      dragging.value = true;
    },
    onUpdate: (e) => {
      'worklet';
      if (stepWidth <= 0) return;
      thumbX.value = Math.min(trackWidth - THUMB, Math.max(0, e.x - THUMB / 2));
      const next = Math.min(LAST, Math.max(0, Math.floor(e.x / stepWidth)));
      if (next !== dragIndex.value) {
        dragIndex.value = next;
        scheduleOnRN(showPreview, next);
      }
    },
    onFinalize: (e) => {
      'worklet';
      const success = !e.canceled;
      if (!dragging.value) return;
      dragging.value = false;
      // A cancelled drag goes back to the saved step.
      if (!success) dragIndex.value = saved;
      thumbX.value = withSpring(dragIndex.value * stepWidth + (stepWidth - THUMB) / 2, SPRING.snap);
      scheduleOnRN(release, dragIndex.value);
    },
  });

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumbX.value }] }));

  return (
    <View
      style={disabled && styles.disabled}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Intensity"
      accessibilityState={{ disabled }}
      accessibilityValue={{ min: 0, max: LAST, now: Math.round(index), text: INTENSITY_LEVELS[index].label }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const delta = e.nativeEvent.actionName === 'increment' ? 1 : -1;
        select(Math.min(LAST, Math.max(0, index + delta)));
      }}
    >
      <GestureDetector gesture={pan}>
        <View style={styles.touch} onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}>
          {trackWidth > 0 && (
            <>
              <View style={[styles.line, { left: stepWidth / 2, width: stepWidth * LAST }]} />
              <View style={[styles.line, styles.lineFilled, { left: stepWidth / 2, width: stepWidth * index }]} />
              {STEPS.map((step, i) => (
                <View
                  key={step}
                  style={[styles.dot, i <= index && styles.dotFilled, { left: stepWidth * (i + 0.5) - DOT / 2 }]}
                />
              ))}
              <Animated.View style={[styles.thumb, thumbStyle]} />
            </>
          )}
        </View>
      </GestureDetector>
      <View style={styles.labels}>
        {INTENSITY_LEVELS.map((level, i) => (
          <Pressable key={level.v} style={styles.segment} onPress={() => select(i)} accessible={false}>
            <Text style={[styles.label, i === index && styles.labelActive]}>{level.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    disabled: { opacity: 0.45 },
    touch: { height: HIT, justifyContent: 'center' },
    line: {
      position: 'absolute',
      top: (HIT - SPACE.xs) / 2,
      height: SPACE.xs,
      borderRadius: 2,
      backgroundColor: colors.sliderTrack,
    },
    lineFilled: { backgroundColor: colors.solid },
    dot: {
      position: 'absolute',
      top: (HIT - DOT) / 2,
      width: DOT,
      height: DOT,
      borderRadius: DOT / 2,
      backgroundColor: colors.sliderTrack,
    },
    dotFilled: { backgroundColor: colors.solid },
    thumb: {
      position: 'absolute',
      left: 0,
      top: (HIT - THUMB) / 2,
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      backgroundColor: colors.thumb,
      boxShadow: colors.thumbShadow,
    },
    labels: { flexDirection: 'row' },
    segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: HIT },
    label: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    labelActive: { fontFamily: FONTS.displayExtraBold, color: colors.ink },
  });
}
