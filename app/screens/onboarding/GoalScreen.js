import React from 'react';
import { View } from 'react-native';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { SelectableCard } from '../../components/SelectableCard';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';

const GOAL_OPTIONS = [
  { v: 'lose', label: 'Lose fat', description: 'A sustainable calorie deficit', icon: 'trending-down' },
  { v: 'maintain', label: 'Maintain', description: 'Stay around where you are', icon: 'minus' },
  { v: 'gain', label: 'Build muscle', description: 'A lean surplus with higher protein', icon: 'trending-up' },
  {
    v: 'healthier',
    label: 'Eat healthier',
    description: 'No tracking pressure — just better balanced days',
    icon: 'heart',
  },
];

// Asked first, before any body-stat question, so the rest of the flow can
// branch off it: "maintain"/"healthier" skip the target-weight and pace
// questions entirely (target defaults to current weight), "lose"/"gain"
// go on to ask for a specific target and a pace.
export function GoalScreen({ navigation }) {
  const { goal, setGoal, totalSteps } = useOnboarding();
  const { colors } = useTheme();

  return (
    <QuestionScreenLayout
      step={1}
      totalSteps={totalSteps}
      title="What's your goal?"
      subtitle="This shapes the whole plan — you can always change it later in Settings."
      icon="flag"
      onContinue={() => navigation.navigate('AboutYou')}
      continueDisabled={!goal}
    >
      <View style={{ gap: 12 }}>
        {GOAL_OPTIONS.map((opt) => (
          <SelectableCard
            key={opt.v}
            icon={opt.icon}
            label={opt.label}
            description={opt.description}
            selected={goal === opt.v}
            onPress={() => setGoal(opt.v)}
            accentColor={colors.primary}
          />
        ))}
      </View>
    </QuestionScreenLayout>
  );
}
