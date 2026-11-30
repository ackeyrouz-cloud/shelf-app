import React, { useState } from 'react';
import { View } from 'react-native';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { RulerPicker } from '../../components/RulerPicker';
import { BodyUnitToggle } from '../../components/BodyUnitToggle';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { validateWeight } from '../../lib/bodyUnits';
import { SPACE } from '../../theme/layout';

export function WeightScreen({ navigation }) {
  const { weight, setWeight, unitSystem, setUnitSystem, unitError, totalSteps } = useOnboarding();
  const { colors } = useTheme();
  const [typing, setTyping] = useState(false);

  return (
    <QuestionScreenLayout
      step={5}
      totalSteps={totalSteps}
      title="What's your current weight?"
      icon="scale-bathroom"
      iconFamily="MaterialCommunityIcons"
      iconColor={colors.accentText}
      onBack={() => navigation.goBack()}
      onContinue={() => navigation.navigate('Activity')}
      continueDisabled={typing || !!validateWeight(weight, unitSystem)}
    >
      <View style={{ gap: SPACE.l }}>
        <BodyUnitToggle kind="weight" unit={unitSystem} onChange={setUnitSystem} error={unitError} />
        <RulerPicker
          valueKg={weight}
          unit={unitSystem}
          onChange={setWeight}
          accessibilityLabel="Current weight"
          onEditingChange={setTyping}
        />
      </View>
    </QuestionScreenLayout>
  );
}
