import React, { useState } from 'react';
import { View } from 'react-native';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { RulerPicker } from '../../components/RulerPicker';
import { BodyUnitToggle } from '../../components/BodyUnitToggle';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { validateWeight } from '../../lib/bodyUnits';
import { SPACE } from '../../theme/layout';

export function TargetWeightScreen({ navigation }) {
  const { targetWeight, setTargetWeight, unitSystem, setUnitSystem, unitError, totalSteps } = useOnboarding();
  const { colors } = useTheme();
  const [typing, setTyping] = useState(false);

  return (
    <QuestionScreenLayout
      step={8}
      totalSteps={totalSteps}
      title="What's your target weight?"
      icon="target"
      iconColor={colors.premium}
      onBack={() => navigation.goBack()}
      onContinue={() => navigation.navigate('Pace')}
      continueDisabled={typing || !!validateWeight(targetWeight, unitSystem)}
    >
      <View style={{ gap: SPACE.l }}>
        <BodyUnitToggle kind="weight" unit={unitSystem} onChange={setUnitSystem} error={unitError} />
        <RulerPicker
          valueKg={targetWeight}
          unit={unitSystem}
          onChange={setTargetWeight}
          accessibilityLabel="Target weight"
          onEditingChange={setTyping}
        />
      </View>
    </QuestionScreenLayout>
  );
}
