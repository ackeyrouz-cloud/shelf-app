import React, { useEffect, useState } from 'react';
import { Modal, Pressable, View, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { KeyboardAvoider } from './KeyboardAvoider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, Easing } from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '../context/ThemeContext';
import { RADIUS, SPACE } from '../theme/layout';
import { DURATION, SPRING } from '../theme/motion';

const CLOSE_DURATION = DURATION.fast;

// A plain RN core Modal (no extra library — gorhom/bottom-sheet-style
// packages aren't in the Expo-Go-safe set this pass is restricted to)
// with the slide-up and backdrop fade driven by Reanimated instead of
// Modal's own built-in animation, so it moves with the same spring
// language as everything else in the app. `visible` is the only prop
// that matters to the parent; the exit animation plays out fully (via
// a local `mounted` flag kept true through the close transition) before
// the Modal itself actually unmounts, so tapping the backdrop doesn't
// cut the sheet away mid-slide.
export function BottomSheet({ visible, onClose, children }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  // The sheet slides from fully below the screen, however tall it is.
  const { height: offscreen } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  const translateY = useSharedValue(offscreen);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      // Mounts first so the sheet has something to slide in. (Doing this
      // during render is the alternative, and render-time setState is off
      // limits here; this costs one extra render per open.)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMounted(true);
      translateY.value = withSpring(0, SPRING.sheet);
      backdropOpacity.value = withTiming(1, { duration: DURATION.fast });
    } else if (mounted) {
      translateY.value = withTiming(offscreen, { duration: CLOSE_DURATION, easing: Easing.in(Easing.cubic) });
      backdropOpacity.value = withTiming(0, { duration: CLOSE_DURATION });
      const timer = setTimeout(() => setMounted(false), CLOSE_DURATION);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdropOpacity.value }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {/* A Modal is its own native window, so gestures need their own root. */}
      <GestureHandlerRootView style={styles.root}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, backdropStyle]} />
        </Pressable>
        {/* Full screen, so its frame is in screen coordinates and the keyboard
            padding comes out right for a bottom-anchored sheet. */}
        <KeyboardAvoider
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.avoider}
          pointerEvents="box-none"
        >
          <Animated.View
            style={[
              styles.sheet,
              {
                boxShadow: colors.sheetShadow,
                backgroundColor: colors.card,
                paddingBottom: Math.max(insets.bottom, SPACE.m),
                borderColor: colors.hairline,
              },
              isDark && { borderTopWidth: 1 },
              sheetStyle,
            ]}
            onAccessibilityEscape={onClose}
          >
            <View style={[styles.grabber, { backgroundColor: colors.track }]} />
            <View style={styles.body}>{children}</View>
          </Animated.View>
        </KeyboardAvoider>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  avoider: { flex: 1, justifyContent: 'flex-end' },
  body: { flexShrink: 1 },
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    borderCurve: 'continuous',
    paddingTop: SPACE.s,
    paddingHorizontal: SPACE.l,
    maxHeight: '85%',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: SPACE.m },
});
