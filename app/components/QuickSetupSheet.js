import React, { useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FONTS } from '../theme/fonts';
import { ICON } from '../theme/layout';
import { useTheme } from '../context/ThemeContext';
import { BottomSheet } from './BottomSheet';
import { SpringPressable } from './SpringPressable';
import { QUICK_SETUP_PRESETS } from '../lib/trainingPresets';

// "How do you train?" — one tap fills the whole week with a sensible
// schedule (see lib/trainingPresets.js), editable afterward from the
// weekly list exactly like anything picked by hand. Shown automatically
// the first time Training opens with nothing planned yet, and reachable
// any time after via its own button for anyone who skipped it.
export function QuickSetupSheet({ visible, onClose, onPick, applying, onOpenAIBuilder }) {
  const { colors } = useTheme();
  const [pickedKey, setPickedKey] = useState(null);

  const handlePick = (preset) => {
    setPickedKey(preset.key);
    onPick(preset.key);
  };

  return (
    <BottomSheet visible={visible} onClose={applying ? undefined : onClose}>
      <Text style={[styles.title, { color: colors.ink }]}>How do you train?</Text>
      <Text style={[styles.subtitle, { color: colors.inkMuted }]}>
        One tap fills in a sensible week — you can change any day afterward.
      </Text>
      <View style={styles.grid}>
        {QUICK_SETUP_PRESETS.map((preset) => (
          <SpringPressable
            key={preset.key}
            onPress={() => handlePick(preset)}
            haptic={null}
            disabled={applying}
            style={[styles.card, { backgroundColor: colors.chip, borderColor: colors.hairline }]}
          >
            {applying && pickedKey === preset.key ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <MaterialCommunityIcons name={preset.icon} size={ICON.row} color={colors.ink} />
            )}
            <Text style={[styles.cardLabel, { color: colors.ink }]}>{preset.label}</Text>
          </SpringPressable>
        ))}
        {!!onOpenAIBuilder && (
          <SpringPressable
            onPress={onOpenAIBuilder}
            haptic={null}
            disabled={applying}
            style={[styles.card, styles.aiCard, { borderColor: colors.primary }]}
          >
            <MaterialCommunityIcons name="creation-outline" size={ICON.row} color={colors.ink} />
            <Text style={[styles.cardLabel, { color: colors.ink }]}>Build with AI</Text>
          </SpringPressable>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONTS.displayExtraBold, fontSize: 20, letterSpacing: -0.3 },
  subtitle: { fontFamily: FONTS.bodyRegular, fontSize: 13, marginTop: 4, marginBottom: 16, lineHeight: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 8 },
  card: {
    width: '47%',
    minHeight: 72,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  aiCard: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed' },
  cardLabel: { flex: 1, fontFamily: FONTS.bodyBold, fontSize: 13 },
});
