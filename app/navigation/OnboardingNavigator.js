import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../context/ThemeContext';
import { OnboardingProvider } from '../context/OnboardingContext';
import { GoalScreen } from '../screens/onboarding/GoalScreen';
import { SexScreen } from '../screens/onboarding/SexScreen';
import { AgeScreen } from '../screens/onboarding/AgeScreen';
import { HeightScreen } from '../screens/onboarding/HeightScreen';
import { WeightScreen } from '../screens/onboarding/WeightScreen';
import { ActivityScreen } from '../screens/onboarding/ActivityScreen';
import { DietScreen } from '../screens/onboarding/DietScreen';
import { TargetWeightScreen } from '../screens/onboarding/TargetWeightScreen';
import { PaceScreen } from '../screens/onboarding/PaceScreen';
import { TrainingSetupScreen } from '../screens/onboarding/TrainingSetupScreen';
import { TargetsReviewScreen } from '../screens/onboarding/TargetsReviewScreen';
import { TrainingAIBuilderScreen } from '../screens/training/TrainingAIBuilderScreen';
import { HowShelfCalculatesScreen } from '../screens/settings/HowShelfCalculatesScreen';

const Stack = createNativeStackNavigator();

// Goal -> Sex -> Age -> Height -> Weight -> Activity -> Diet ->
// [TargetWeight -> Pace, only for lose/gain] -> TrainingSetup -> Review.
// TrainingAIBuilder is the exact same component MainStackNavigator uses
// for the Training tab's own "Build with AI" — registered here too since
// this is a fully separate navigator (RootNavigator swaps between
// Onboarding and Main, they never share a stack) and the screen itself
// always just goBack()s to wherever it was opened from.
export function OnboardingNavigator() {
  // iOS uses view-controller-based status bar appearance, so the stack sets
  // the style; expo-status-bar alone is ignored.
  const { isDark } = useTheme();
  return (
    <OnboardingProvider>
      <Stack.Navigator
        screenOptions={{ headerShown: false, statusBarStyle: isDark ? 'light' : 'dark', animation: 'slide_from_right' }}
      >
        <Stack.Screen name="Goal" component={GoalScreen} />
        <Stack.Screen name="Sex" component={SexScreen} />
        <Stack.Screen name="Age" component={AgeScreen} />
        <Stack.Screen name="Height" component={HeightScreen} />
        <Stack.Screen name="Weight" component={WeightScreen} />
        <Stack.Screen name="Activity" component={ActivityScreen} />
        <Stack.Screen name="Diet" component={DietScreen} />
        <Stack.Screen name="TargetWeight" component={TargetWeightScreen} />
        <Stack.Screen name="Pace" component={PaceScreen} />
        <Stack.Screen name="TrainingSetup" component={TrainingSetupScreen} />
        <Stack.Screen name="Review" component={TargetsReviewScreen} />
        <Stack.Screen name="TrainingAIBuilder" component={TrainingAIBuilderScreen} />
        <Stack.Screen name="HowShelfCalculates" component={HowShelfCalculatesScreen} />
      </Stack.Navigator>
    </OnboardingProvider>
  );
}
