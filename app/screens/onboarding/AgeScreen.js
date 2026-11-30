import React from 'react';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { NumberWheelPicker } from '../../components/NumberWheelPicker';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';

export function AgeScreen({ navigation }) {
  const { age, setAge, totalSteps } = useOnboarding();
  const { colors } = useTheme();

  return (
    <QuestionScreenLayout
      step={3}
      totalSteps={totalSteps}
      title="How old are you?"
      icon="calendar"
      iconColor={colors.accentText}
      onBack={() => navigation.goBack()}
      onContinue={() => navigation.navigate('Height')}
    >
      <NumberWheelPicker
        value={age}
        onChange={setAge}
        min={13}
        max={100}
        step={1}
        unit="years"
        accentColor={colors.accentText}
      />
    </QuestionScreenLayout>
  );
}
