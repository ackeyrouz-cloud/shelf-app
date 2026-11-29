import React from 'react';
import { View, ScrollView } from 'react-native';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { SelectableCard } from '../../components/SelectableCard';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';

// Standard 5-zone fitness intensity mapping (the same low-to-high color ramp
// wearables/HR-zone charts use — blue/green/gold/orange/red) rather than
// assigning arbitrary colors, and rather than reusing the macro hues, which
// already carry a different fixed meaning elsewhere in the app.
function activityOptions(colors) {
  return [
    {
      v: 'sedentary',
      label: 'Sedentary',
      description: 'Desk job, mostly sitting. Under about 5,000 steps a day, little or no exercise',
      icon: 'sofa',
      color: colors.primary,
    },
    {
      v: 'light',
      label: 'Light',
      description: 'Some walking or standing most days, or 1–3 workouts a week (a gym session, a jog, a class)',
      icon: 'walk',
      color: colors.success,
    },
    {
      v: 'moderate',
      label: 'Moderate',
      description: '3–5 workouts a week, or a job with lots of walking (retail, teaching, hospital wards)',
      icon: 'run',
      color: colors.premium,
    },
    {
      v: 'active',
      label: 'Active',
      description: 'Hard training 6–7 days a week, or a physical job (construction, warehouse, landscaping)',
      icon: 'run-fast',
      color: colors.protein,
    },
    {
      v: 'very_active',
      label: 'Very Active',
      description: 'Two hard sessions a day, or heavy manual work plus training. Most people aren’t this',
      icon: 'fire',
      color: colors.destructive,
    },
  ];
}

export function ActivityScreen({ navigation, route }) {
  // From Review's "Check activity level": straight back, not the whole flow.
  const returnTo = route?.params?.returnTo;
  const { activityLevel, setActivityLevel, totalSteps } = useOnboarding();
  const { colors } = useTheme();
  const ACTIVITY_OPTIONS = activityOptions(colors);

  return (
    <QuestionScreenLayout
      step={6}
      totalSteps={totalSteps}
      title="How active are you day-to-day?"
      subtitle="Your usual week, workouts included. Training days add carbs on top, so if you're between two, pick the lower one."
      onBack={() => navigation.goBack()}
      onContinue={() => navigation.navigate(returnTo ?? 'Diet')}
      continueDisabled={!activityLevel}
    >
      <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: '100%' }}>
        <View style={{ gap: 10, paddingBottom: 4 }}>
          {ACTIVITY_OPTIONS.map((opt) => (
            <SelectableCard
              key={opt.v}
              icon={opt.icon}
              iconFamily="MaterialCommunityIcons"
              label={opt.label}
              description={opt.description}
              selected={activityLevel === opt.v}
              onPress={() => setActivityLevel(opt.v)}
              accentColor={opt.color}
            />
          ))}
        </View>
      </ScrollView>
    </QuestionScreenLayout>
  );
}
