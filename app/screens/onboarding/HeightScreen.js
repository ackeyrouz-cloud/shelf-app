import React from 'react';
import { View } from 'react-native';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { HeightPicker } from '../../components/HeightPicker';
import { BodyUnitToggle } from '../../components/BodyUnitToggle';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { validateHeight } from '../../lib/bodyUnits';
import { SPACE } from '../../theme/layout';

export function HeightScreen({ navigation }) {
  const { height, setHeight, unitSystem, setUnitSystem, unitError, totalSteps } = useOnboarding();
  const { colors } = useTheme();

  return (
    <QuestionScreenLayout
      step={4}
      totalSteps={totalSteps}
      title="How tall are you?"
      icon="human-male-height"
      iconFamily="MaterialCommunityIcons"
      iconColor={colors.accentText}
      onBack={() => navigation.goBack()}
      onContinue={() => navigation.navigate('Weight')}
      continueDisabled={!!validateHeight(height, unitSystem)}
    >
      <View style={{ gap: SPACE.l }}>
        <BodyUnitToggle kind="height" unit={unitSystem} onChange={setUnitSystem} error={unitError} />
        <HeightPicker valueCm={height} unit={unitSystem} onChange={setHeight} />
      </View>
    </QuestionScreenLayout>
  );
}
