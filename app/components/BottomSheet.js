import React, { useEffect, useState } from 'react';
import { Modal, Pressable, View, StyleSheet, Platform, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withSpring, Easing } from 'react-native-reanimated';
import { useTheme } from '../context/ThemeContext';

const SPRING = { damping: 22, stiffness: 260, mass: 0.9 };
const CLOSE_DURATION = 180;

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
  const [mounted, setMounted] = useState(visible);
  const translateY = useSharedValue(400);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      translateY.value = withSpring(0, SPRING);
      backdropOpacity.value = withTiming(1, { duration: 200 });
    } else if (mounted) {
      translateY.value = withTiming(400, { duration: CLOSE_DURATION, easing: Easing.in(Easing.cubic) });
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
      <Pressable style={StyleSheet.absoluteFillObject} onPress={onClose} accessibilityLabel="Close">
        <Animated.View style={[StyleSheet.absoluteFillObject, styles.backdrop, backdropStyle]} />
      </Pressable>
      <Animated.View
        style={[
          styles.sheet,
          { backgroundColor: colors.bg, paddingBottom: Math.max(insets.bottom, 16), borderColor: colors.hairline },
          isDark && { borderTopWidth: 1 },
          sheetStyle,
        ]}
      >
        <View style={[styles.grabber, { backgroundColor: colors.hairline }]} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{children}</KeyboardAvoidingView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(11,36,28,0.45)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderCurve: 'continuous',
    paddingTop: 10,
    paddingHorizontal: 16,
    boxShadow: '0 -12px 32px -8px rgba(61,42,20,0.25)',
    maxHeight: '80%',
  },
  grabber: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
});
