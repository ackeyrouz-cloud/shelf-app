import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { SelectableCard } from '../../components/SelectableCard';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { kgToLb } from '../../lib/measurements';

const PACE_META = {
  gentle: { label: 'Gentle', description: 'The easiest to stick with' },
  steady: { label: 'Steady', description: 'A solid, sustainable pace' },
  aggressive: { label: 'Aggressive', description: 'Faster, but harder to maintain' },
};

// Only reached for "lose"/"gain" goals (see OnboardingContext's
// needsPace) — translates a felt pace into the specific weekly rate
// calculateTargets() will actually use, shown in the user's own units
// rather than asking them to pick a raw number of weeks.
export function PaceScreen({ navigation }) {
  const { pace, applyPace, weeklyRateForPace, unitSystem, totalSteps, goal } = useOnboarding();
  const { colors } = useTheme();
  const isImperial = unitSystem === 'imperial';
  const isLoss = goal === 'lose';

  // Applies the pre-selected "steady" default even if the user never
  // taps a card — Continue would otherwise move on with whatever stale
  // targetTimeframeWeeks the context started with.
  useEffect(() => {
    applyPace(pace);
  }, []);

  const formatRate = (paceKey) => {
    const kgPerWeek = weeklyRateForPace(paceKey);
    const value = isImperial ? kgToLb(kgPerWeek) : kgPerWeek;
    const unit = isImperial ? 'lb' : 'kg';
    // "Lose 0.4 kg per week": the verb gives the direction, one decimal at
    // most, and no-break spaces keep the phrase on one line.
    const amount = String(Math.round(value * 10) / 10);
    return [isLoss ? 'Lose' : 'Gain', amount, unit, 'per', 'week'].join('\u00A0');
  };

  return (
    <QuestionScreenLayout
      step={9}
      totalSteps={totalSteps}
      onBack={() => navigation.goBack()}
      title="What pace works for you?"
      subtitle={
        isLoss
          ? 'A slower pace is easier to stick with and protects muscle.'
          : 'A slower pace keeps more of the gain lean muscle, not just weight.'
      }
      icon="activity"
      onContinue={() => navigation.navigate('TrainingSetup')}
      continueDisabled={!pace}
    >
      <View style={{ gap: 12 }}>
        {Object.keys(PACE_META).map((key) => (
          <SelectableCard
            key={key}
            icon="clock"
            label={PACE_META[key].label}
            description={`${PACE_META[key].description}. ${formatRate(key)}.`}
            selected={pace === key}
            onPress={() => applyPace(key)}
            accentColor={colors.primary}
          />
        ))}
      </View>
    </QuestionScreenLayout>
  );
}
