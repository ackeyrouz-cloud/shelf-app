import React, { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { SpringPressable } from './SpringPressable';

const SPRING = { damping: 18, stiffness: 240, mass: 0.8 };
const AUTO_DISMISS_MS = 4000;

// A bottom-floating confirmation ("Deleted Fam") with an optional Undo
// action — the replacement for a confirm-before-you-act dialog: delete
// (or clear) immediately, then give a few seconds to reverse it, rather
// than making every destructive tap a two-step modal. Imperative (via
// ref) rather than prop-driven, since "show a toast" is an event, not a
// piece of render state the parent needs to keep track of — one
// <Toast ref={toastRef} /> per screen, call toastRef.current.show(...).
export const Toast = forwardRef(function Toast(_props, ref) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [content, setContent] = useState(null);
  const translateY = useSharedValue(80);
  const opacity = useSharedValue(0);
  const timerRef = useRef(null);
  const onUndoRef = useRef(null);

  const clearRef = useRef(null);
  // Hidden means gone: the action is dropped at once and the view unmounts
  // after the fade, so an invisible Undo can never be tapped later.
  const hide = () => {
    onUndoRef.current = null;
    translateY.value = withSpring(80, SPRING);
    opacity.value = withTiming(0, { duration: 180 });
    if (clearRef.current) clearTimeout(clearRef.current);
    clearRef.current = setTimeout(() => setContent(null), 220);
  };

  useImperativeHandle(ref, () => ({
    show: ({ text, actionLabel, onAction, haptic = Haptics.NotificationFeedbackType.Success }) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (clearRef.current) clearTimeout(clearRef.current);
      onUndoRef.current = onAction || null;
      setContent({ text, actionLabel });
      if (haptic) Haptics.notificationAsync(haptic);
      translateY.value = withSpring(0, SPRING);
      opacity.value = withTiming(1, { duration: 180 });
      timerRef.current = setTimeout(hide, AUTO_DISMISS_MS);
    },
  }));

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (clearRef.current) clearTimeout(clearRef.current);
    },
    [],
  );

  const handleAction = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const action = onUndoRef.current;
    hide();
    action?.();
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  if (!content) return null;

  return (
    <Animated.View
      style={[
        styles.wrap,
        { bottom: insets.bottom + 90, backgroundColor: colors.ink, boxShadow: colors.toastShadow },
        animatedStyle,
      ]}
      pointerEvents="box-none"
    >
      <Text style={[styles.text, { color: colors.bg }]} numberOfLines={2}>
        {content.text}
      </Text>
      {!!content.actionLabel && (
        <SpringPressable onPress={handleAction} haptic={null} hitSlop={8} style={styles.actionBtn}>
          <Text style={[styles.actionText, { color: colors.toastAction }]}>{content.actionLabel}</Text>
        </SpringPressable>
      )}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 14,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  text: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: 13.5 },
  actionBtn: { minHeight: 44, paddingHorizontal: 6, justifyContent: 'center' },
  actionText: { fontFamily: FONTS.bodyBold, fontSize: 13.5 },
});
