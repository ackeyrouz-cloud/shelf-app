import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { FONTS } from '../theme/fonts';
import { useTheme, useCommonStyles } from '../context/ThemeContext';
import { InkButton } from './InkButton';
import { SpringPressable } from './SpringPressable';
import { INTENSITY_LEVELS, INTENSITY_INFO } from '../lib/trainingTypes';
import { formatCarbPercent, trainingCarbPercent } from '../lib/targets';
import { RADIUS, SPACE, TYPE } from '../theme/layout';

const MAX_NAME_LENGTH = 30;
const EMOJI_OPTIONS = ['🏋️', '🏃', '🚴', '🏊', '🥊', '⚽', '🏀', '🎾', '🧘', '🤸', '🧗', '🥾', '⛹️', '🏐', '🛹', '💪'];

// The "+ New type" creation form — name (trimmed, 30-char cap with a
// live counter), an emoji grid instead of a single typed-emoji box (an
// emoji keyboard on a plain text field is easy to miss is even possible),
// and intensity as plain language + the carb change it causes, Moderate
// pre-selected since it's the most common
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
        <Text style={[styles.heading, { color: colors.inkMuted }]}>Name</Text>
        <Text style={[styles.counter, { color: colors.inkMuted }]}>
          {name.length}/{MAX_NAME_LENGTH}
        </Text>
      </View>
      <TextInput
        style={[common.input, styles.input]}
        placeholder="e.g. Yoga, Swimming, Boxing"
        placeholderTextColor={colors.inkMuted}
        value={name}
        onChangeText={(t) => setName(t.slice(0, MAX_NAME_LENGTH))}
        maxLength={MAX_NAME_LENGTH}
        accessibilityLabel="Training type name"
      />

      <Text style={[styles.heading, styles.headingGap, { color: colors.inkMuted }]}>Emoji</Text>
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
                  backgroundColor: colors.chip,
                  borderColor: active ? colors.solid : 'transparent',
                },
              ]}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Use emoji ${e}`}
              accessibilityState={{ selected: active }}
              onAccessibilityTap={() => setEmoji(e)}
            >
              <Text style={styles.emojiCellText}>{e}</Text>
            </SpringPressable>
          );
        })}
      </View>

      <Text style={[styles.heading, styles.headingGap, { color: colors.inkMuted }]}>Default intensity</Text>
      <View style={styles.intensityList}>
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
                  backgroundColor: colors.chip,
                  borderColor: active ? colors.solid : 'transparent',
                },
              ]}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`${level.label}: ${info.description}`}
              accessibilityState={{ selected: active }}
              onAccessibilityTap={() => setIntensity(level.v)}
            >
              <View style={styles.main}>
                <Text style={[styles.intensityName, { color: colors.ink }]}>{level.label}</Text>
                <Text style={[styles.intensityDesc, { color: colors.inkMuted }]}>{info.description}</Text>
              </View>
              <Text style={[styles.intensityEffect, { color: colors.inkMuted }]}>
                {formatCarbPercent(trainingCarbPercent({ intensity: level.v }))}
              </Text>
            </SpringPressable>
          );
        })}
      </View>

      {!!error && <Text style={[common.errorText, styles.error]}>{error}</Text>}

      <View style={styles.submit}>
        <InkButton
          label={submitting ? 'Saving…' : submitLabel}
          size="large"
          disabled={!canSubmit}
          onPress={handleSubmit}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nameRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  heading: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, marginBottom: SPACE.s },
  headingGap: { marginTop: SPACE.m },
  counter: { fontFamily: FONTS.bodyRegular, fontSize: TYPE.small },
  input: { flex: 0, fontSize: TYPE.body },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.s },
  emojiCell: {
    width: 48,
    height: 48,
    borderRadius: SPACE.m,
    borderCurve: 'continuous',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiCellText: { fontSize: TYPE.body },
  intensityList: { gap: SPACE.s },
  intensityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.s,
    minHeight: 56,
    paddingVertical: SPACE.s,
    borderRadius: RADIUS.card,
    borderCurve: 'continuous',
    borderWidth: 2,
    paddingHorizontal: SPACE.m,
  },
  main: { flex: 1 },
  intensityName: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small },
  intensityDesc: { fontFamily: FONTS.bodyRegular, fontSize: TYPE.small },
  intensityEffect: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small },
  error: { marginTop: SPACE.s },
  submit: { marginTop: SPACE.m, marginBottom: SPACE.s },
});
