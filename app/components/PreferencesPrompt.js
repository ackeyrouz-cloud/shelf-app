import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Feather from '@expo/vector-icons/Feather';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { SpringPressable } from './SpringPressable';
import { HIT, RADIUS, SPACE, TYPE } from '../theme/layout';

const DISMISSED_KEY = 'shelf.preferencesPromptDismissed';

// A one-time, dismissible nudge for accounts created before goal/diet
// preferences existed (profile.goal is null) — never forces re-
// onboarding, never reappears once dismissed. `onOpen` reuses the exact
// same onboarding flow "Recalculate Targets" already opens, since it's
// now the same Goal-first flow, just prefilled with the real profile.
export function PreferencesPrompt({ visible, onOpen }) {
  const { colors } = useTheme();
  const [dismissed, setDismissed] = useState(true); // defaults hidden until the async check resolves

  useEffect(() => {
    AsyncStorage.getItem(DISMISSED_KEY).then((v) => setDismissed(v === 'true'));
  }, []);

  const dismiss = () => {
    setDismissed(true);
    AsyncStorage.setItem(DISMISSED_KEY, 'true');
  };

  if (!visible || dismissed) return null;

  return (
    <View style={[styles.wrap, { backgroundColor: colors.card, boxShadow: colors.shadow }]}>
      <SpringPressable
        onPress={dismiss}
        haptic={null}
        style={styles.closeBtn}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onAccessibilityTap={dismiss}
      >
        <Feather name="x" size={TYPE.body} color={colors.inkMuted} />
      </SpringPressable>
      <Text style={[styles.title, { color: colors.ink }]}>Set your goal & diet preferences</Text>
      <Text style={[styles.body, { color: colors.inkMuted }]}>
        A couple of quick questions so recipes and targets fit you better — editable any time.
      </Text>
      <SpringPressable
        onPress={onOpen}
        haptic={null}
        style={styles.cta}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Set preferences"
        onAccessibilityTap={onOpen}
      >
        <Text style={[styles.ctaText, { color: colors.ink }]}>Set preferences</Text>
        <Feather name="arrow-right" size={TYPE.small} color={colors.ink} />
      </SpringPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: SPACE.m,
    padding: SPACE.m,
    paddingRight: HIT,
    borderRadius: RADIUS.card,
    borderCurve: 'continuous',
  },
  closeBtn: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: HIT,
    height: HIT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body },
  body: { fontFamily: FONTS.bodyRegular, fontSize: TYPE.small, marginTop: SPACE.xs },
  cta: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s, minHeight: HIT },
  ctaText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small },
});
