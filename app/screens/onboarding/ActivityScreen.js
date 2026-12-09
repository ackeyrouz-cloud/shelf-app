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
      icon: 'coffee',
      color: colors.ink,
    },
    {
      v: 'light',
      label: 'Light',
      description: 'Some walking or standing most days, or 1–3 workouts a week (a gym session, a jog, a class)',
      icon: 'sun',
      color: colors.ink,
    },
    {
      v: 'moderate',
      label: 'Moderate',
      description: '3–5 workouts a week, or a job with lots of walking (retail, teaching, hospital wards)',
      icon: 'activity',
      color: colors.ink,
    },
    {
      v: 'active',
      label: 'Active',
      description: 'Hard training 6–7 days a week, or a physical job (construction, warehouse, landscaping)',
      icon: 'zap',
      color: colors.ink,
    },
    {
      v: 'very_active',
      label: 'Very Active',
      description: 'Two hard sessions a day, or heavy manual work plus training. Most people aren’t this',
      icon: 'flame',
      color: colors.ink,
    },
  ];
}

export function ActivityScreen({ navigation, route }) {
  // From Review's "Check activity level": straight back, not the whole flow.
  const returnTo = route?.params?.returnTo;
  const { activityLevel, setActivityLevel, totalSteps, needsPace, applyMaintainTarget } = useOnboarding();
  const { colors } = useTheme();
  const ACTIVITY_OPTIONS = activityOptions(colors);

  return (
    <QuestionScreenLayout
      step={3}
      totalSteps={totalSteps}
      title="How active are you day-to-day?"
      subtitle="Your usual week, workouts included. Training days add carbs on top, so if you're between two, pick the lower one."
      onBack={() => navigation.goBack()}
      onContinue={() => {
        if (returnTo) navigation.navigate(returnTo);
        else if (needsPace) navigation.navigate('TargetWeight');
        else {
          // Maintain/healthier never ask for a target weight or pace.
          applyMaintainTarget();
          navigation.navigate('Review');
        }
      }}
      continueDisabled={!activityLevel}
    >
      <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: '100%' }}>
        <View style={{ gap: 10, paddingBottom: 4 }}>
          {ACTIVITY_OPTIONS.map((opt) => (
            <SelectableCard
              key={opt.v}
              icon={opt.icon}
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
