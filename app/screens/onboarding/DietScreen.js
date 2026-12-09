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
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useProfile } from '../../context/ProfileContext';
import { completeSetupLater } from '../../lib/setupLater';

const MAX_ALLERGY_LENGTH = 30;

// Saved once here and applied automatically everywhere a diet filter
// matters (Recipes' own filter row, the /find-recipes prompt, and the
// server's deterministic blocklist for the religious/health-critical
// ones) — see ProfileScreen/RecipesScreen for where this gets read back.
// Asked after the first session (Profile's "when you're ready" card, or
// Settings), inside the EditTargets modal: it saves on its own and closes.
export function DietScreen({ navigation }) {
  const { dietTags, setDietTags, allergies, setAllergies } = useOnboarding();
  const { userId } = useAuth();
  const { profile, setProfile } = useProfile();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const close = () => navigation.getParent()?.goBack();

  const save = async () => {
    if (saving || !userId) return;
    setSaving(true);
    setSaveError('');
    const { error } = await supabase
      .from('profiles')
      .update({ diet_tags: dietTags, allergies })
      .eq('id', userId);
    setSaving(false);
    if (error) {
      setSaveError("Couldn't save your preferences. Check your connection and try again.");
      return;
    }
    if (profile) setProfile({ ...profile, diet_tags: dietTags, allergies });
    await completeSetupLater(userId, 'diet'); // before Profile re-reads it
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    close();
  };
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
      step={1}
      totalSteps={1}
      onBack={close}
      title="Any dietary needs?"
      subtitle="Pick as many as apply. Recipes follow these everywhere; change them any time in Settings."
      icon="coffee"
      onContinue={save}
      continueLabel={saving ? 'Saving…' : 'Save'}
      continueDisabled={saving}
      error={saveError}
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
