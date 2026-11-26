import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { MultiChipRow } from '../../components/ChipRow';
import { GradientPressable } from '../../components/GradientPressable';
import { PantryTag } from '../../components/PantryTag';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { DIETS } from '../../lib/diets';

const MAX_ALLERGY_LENGTH = 30;

// Saved once here and applied automatically everywhere a diet filter
// matters (Recipes' own filter row, the /find-recipes prompt, and the
// server's deterministic blocklist for the religious/health-critical
// ones) — see ProfileScreen/RecipesScreen for where this gets read back.
export function DietScreen({ navigation }) {
  const { dietTags, setDietTags, allergies, setAllergies, totalSteps, needsPace, applyMaintainTarget } =
    useOnboarding();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const [allergyText, setAllergyText] = useState('');

  const toggleDiet = (v) => {
    if (v === 'none') {
      setDietTags([]);
      return;
    }
    setDietTags((prev) => (prev.includes(v) ? prev.filter((d) => d !== v) : [...prev, v]));
  };

  const addAllergy = () => {
    const trimmed = allergyText.trim();
    if (!trimmed) return;
    Haptics.selectionAsync();
    if (!allergies.some((a) => a.toLowerCase() === trimmed.toLowerCase())) {
      setAllergies((prev) => [...prev, trimmed]);
    }
    setAllergyText('');
  };

  const removeAllergy = (name) => setAllergies((prev) => prev.filter((a) => a !== name));

  return (
    <QuestionScreenLayout
      step={7}
      totalSteps={totalSteps}
      title="Any dietary needs?"
      subtitle="Pick as many as apply. We'll use these as your default filters everywhere — editable later in Settings."
      icon="coffee"
      onContinue={() => {
        if (needsPace) {
          navigation.navigate('TargetWeight');
          return;
        }
        applyMaintainTarget();
        navigation.navigate('TrainingSetup');
      }}
    >
      <View style={{ gap: 20 }}>
        <View>
          <Text style={common.filterTitle}>Diet</Text>
          <MultiChipRow options={DIETS.filter((d) => d.v !== 'none')} values={dietTags} onToggle={toggleDiet} />
        </View>
        <View>
          <Text style={common.filterTitle}>Allergies or foods to avoid</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={[common.input, { flex: 1 }]}
              placeholder="e.g. peanuts, shellfish"
              placeholderTextColor={colors.inkMuted}
              value={allergyText}
              onChangeText={(t) => setAllergyText(t.slice(0, MAX_ALLERGY_LENGTH))}
              onSubmitEditing={addAllergy}
              returnKeyType="done"
              accessibilityLabel="Add an allergy or food to avoid"
            />
            <GradientPressable onPress={addAllergy} borderRadius={14} style={styles.addBtn} accessibilityLabel="Add">
              <Text style={[styles.addBtnText, { color: colors.onGradient }]}>+</Text>
            </GradientPressable>
          </View>
          {allergies.length > 0 && (
            <View style={styles.tagRow}>
              {allergies.map((a) => (
                <PantryTag key={a} name={a} onRemove={() => removeAllergy(a)} />
              ))}
            </View>
          )}
        </View>
      </View>
    </QuestionScreenLayout>
  );
}

const styles = StyleSheet.create({
  inputRow: { flexDirection: 'row', gap: 8 },
  addBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  addBtnText: { fontFamily: FONTS.displayExtraBold, fontSize: 20 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
