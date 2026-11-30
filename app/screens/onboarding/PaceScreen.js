import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { SelectableCard } from '../../components/SelectableCard';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { paceRateLabel } from '../../lib/targets';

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
  const { pace, applyPace, planForPace, unitSystem, totalSteps, goal } = useOnboarding();
  const { colors } = useTheme();
  const isImperial = unitSystem === 'imperial';
  const isLoss = goal === 'lose';

  // Applies the pre-selected "steady" default even if the user never
  // taps a card — Continue would otherwise move on with whatever stale
  // targetTimeframeWeeks the context started with.
  useEffect(() => {
    applyPace(pace);
  }, []);

  // The real rate the whole-week timeframe gives, the same number the
  // targets are calculated from, plus how long it takes.
  const describe = (paceKey) => {
    const { weeks, kgPerWeek } = planForPace(paceKey);
    // No usable target yet (same as today, or on the other side of the
    // goal): say so plainly instead of "Gain 0 kg per week".
    if (!Number.isFinite(kgPerWeek) || kgPerWeek === 0 || kgPerWeek < 0 !== isLoss) {
      return `${PACE_META[paceKey].description}. Set a target weight ${isLoss ? 'below' : 'above'} today's to see the pace.`;
    }
    const rate = paceRateLabel(kgPerWeek, isImperial ? 'imperial' : 'metric');
    return `${PACE_META[paceKey].description}. ${rate} for ${weeks}\u00A0${weeks === 1 ? 'week' : 'weeks'}.`;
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
            description={describe(key)}
            selected={pace === key}
            onPress={() => applyPace(key)}
            accentColor={colors.accentText}
          />
        ))}
      </View>
    </QuestionScreenLayout>
  );
}
