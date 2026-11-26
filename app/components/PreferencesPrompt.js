import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { FONTS } from '../theme/fonts';
import { useTheme, useCommonStyles } from '../context/ThemeContext';
import { SpringPressable } from './SpringPressable';

const DISMISSED_KEY = 'shelf.preferencesPromptDismissed';

// A one-time, dismissible nudge for accounts created before goal/diet
// preferences existed (profile.goal is null) — never forces re-
// onboarding, never reappears once dismissed. `onOpen` reuses the exact
// same onboarding flow "Recalculate Targets" already opens, since it's
// now the same Goal-first flow, just prefilled with the real profile.
export function PreferencesPrompt({ visible, onOpen }) {
  const { colors } = useTheme();
  const common = useCommonStyles();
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
    <View style={[common.card, styles.wrap, { borderColor: `${colors.primary}40`, borderWidth: 1.5 }]}>
      <SpringPressable
        onPress={dismiss}
        haptic={null}
        hitSlop={10}
        style={styles.closeBtn}
        accessibilityLabel="Dismiss"
      >
        <Feather name="x" size={16} color={colors.inkMuted} />
      </SpringPressable>
      <Text style={styles.title}>Set your goal & diet preferences</Text>
      <Text style={[common.tagline, { marginTop: 4, fontSize: 13 }]}>
        A couple of quick questions so recipes and targets fit you better — editable any time.
      </Text>
      <SpringPressable onPress={onOpen} haptic={null} style={styles.cta}>
        <Text style={[styles.ctaText, { color: colors.primary }]}>Set preferences</Text>
        <Feather name="arrow-right" size={14} color={colors.primary} />
      </SpringPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 16, paddingRight: 36 },
  closeBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: FONTS.displaySemiBold, fontSize: 15 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, minHeight: 32 },
  ctaText: { fontFamily: FONTS.bodyBold, fontSize: 13.5 },
});
