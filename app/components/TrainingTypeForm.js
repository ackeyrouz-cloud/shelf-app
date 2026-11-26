import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { FONTS } from '../theme/fonts';
import { useTheme, useCommonStyles } from '../context/ThemeContext';
import { GradientPressable } from './GradientPressable';
import { SpringPressable } from './SpringPressable';
import { INTENSITY_LEVELS, INTENSITY_INFO } from '../lib/trainingTypes';

const MAX_NAME_LENGTH = 30;
const EMOJI_OPTIONS = ['🏋️', '🏃', '🚴', '🏊', '🥊', '⚽', '🏀', '🎾', '🧘', '🤸', '🧗', '🥾', '⛹️', '🏐', '🛹', '💪'];

// The "+ New type" creation form — name (trimmed, 30-char cap with a
// live counter), an emoji grid instead of a single typed-emoji box (an
// emoji keyboard on a plain text field is easy to miss is even possible),
// and intensity as plain language + the same illustrative effect badge
// the picker uses, Moderate pre-selected since it's the most common
// case. "Create type" stays disabled until a name is actually entered.
export function TrainingTypeForm({ onSubmit, submitting, error, submitLabel = 'Create type' }) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJI_OPTIONS[0]);
  const [intensity, setIntensity] = useState('moderate');

  const trimmedName = name.trim();
  const canSubmit = trimmedName.length > 0 && !submitting;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({ name: trimmedName, emoji, intensity });
  };

  return (
    <View>
      <View style={styles.nameRow}>
        <Text style={common.filterTitle}>Name</Text>
        <Text style={[styles.counter, { color: colors.inkMuted }]}>
          {name.length}/{MAX_NAME_LENGTH}
        </Text>
      </View>
      <TextInput
        style={common.input}
        placeholder="e.g. Yoga, Swimming, Boxing"
        placeholderTextColor={colors.inkMuted}
        value={name}
        onChangeText={(t) => setName(t.slice(0, MAX_NAME_LENGTH))}
        maxLength={MAX_NAME_LENGTH}
        accessibilityLabel="Training type name"
      />

      <Text style={[common.filterTitle, { marginTop: 16 }]}>Emoji</Text>
      <View style={styles.emojiGrid}>
        {EMOJI_OPTIONS.map((e) => {
          const active = e === emoji;
          return (
            <SpringPressable
              key={e}
              onPress={() => setEmoji(e)}
              haptic={null}
              style={[
                styles.emojiCell,
                {
                  backgroundColor: active ? `${colors.primary}22` : colors.surfaceAlt,
                  borderColor: active ? colors.primary : 'transparent',
                },
              ]}
              accessibilityLabel={`Use emoji ${e}`}
              accessibilityState={{ selected: active }}
            >
              <Text style={styles.emojiCellText}>{e}</Text>
            </SpringPressable>
          );
        })}
      </View>

      <Text style={[common.filterTitle, { marginTop: 16 }]}>Default intensity</Text>
      <View style={{ gap: 8 }}>
        {INTENSITY_LEVELS.map((level) => {
          const active = level.v === intensity;
          const info = INTENSITY_INFO[level.v];
          return (
            <SpringPressable
              key={level.v}
              onPress={() => setIntensity(level.v)}
              haptic={null}
              style={[
                styles.intensityRow,
                {
                  backgroundColor: active ? `${colors.primary}1A` : colors.surfaceAlt,
                  borderColor: active ? colors.primary : 'transparent',
                },
              ]}
              accessibilityState={{ selected: active }}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.intensityName, { color: colors.ink }]}>{level.label}</Text>
                <Text style={[styles.intensityDesc, { color: colors.inkMuted }]}>{info.description}</Text>
              </View>
              <Text style={[styles.intensityEffect, { color: colors.inkMuted }]}>{info.effect}</Text>
            </SpringPressable>
          );
        })}
      </View>

      {!!error && <Text style={[common.errorText, { marginTop: 10 }]}>{error}</Text>}

      <GradientPressable onPress={handleSubmit} disabled={!canSubmit} style={[common.cta, { marginTop: 18 }]}>
        <Text style={common.ctaText}>{submitting ? 'Saving…' : submitLabel}</Text>
      </GradientPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  nameRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  counter: { fontFamily: FONTS.bodyRegular, fontSize: 11 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiCell: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiCellText: { fontSize: 22 },
  intensityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    paddingHorizontal: 14,
  },
  intensityName: { fontFamily: FONTS.bodyBold, fontSize: 13.5 },
  intensityDesc: { fontFamily: FONTS.bodyRegular, fontSize: 11, marginTop: 1 },
  intensityEffect: { fontFamily: FONTS.bodyBold, fontSize: 12 },
});
