import React, { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../context/ThemeContext';
import { MainTabs } from './MainTabs';
import { OnboardingNavigator } from './OnboardingNavigator';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { TrainingScreen } from '../screens/training/TrainingScreen';
import { TrainingAIBuilderScreen } from '../screens/training/TrainingAIBuilderScreen';
import { ChangePasswordScreen } from '../screens/settings/ChangePasswordScreen';
import { DeleteAccountScreen } from '../screens/settings/DeleteAccountScreen';
import { PrivacyInfoScreen } from '../screens/settings/PrivacyInfoScreen';
import { HowShelfCalculatesScreen } from '../screens/settings/HowShelfCalculatesScreen';
import { LogMealMethodScreen } from '../screens/logging/LogMealMethodScreen';
import { LogMealScreen } from '../screens/logging/LogMealScreen';
import { FoodSearchScreen } from '../screens/logging/FoodSearchScreen';
import { FoodDetailScreen } from '../screens/logging/FoodDetailScreen';
import { BarcodeScannerScreen } from '../screens/logging/BarcodeScannerScreen';
import { DescribeMealScreen } from '../screens/logging/DescribeMealScreen';
import { PhotoMealScreen } from '../screens/logging/PhotoMealScreen';
import { WeekPlanScreen } from '../screens/planning/WeekPlanScreen';
import { CookbookScreen } from '../screens/recipes/CookbookScreen';
import { RecapScreen } from '../screens/profile/RecapScreen';
import { AssignMealScreen } from '../screens/planning/AssignMealScreen';
import { ShoppingListScreen } from '../screens/planning/ShoppingListScreen';

const Stack = createNativeStackNavigator();

// Wraps the tab bar so Settings and the reused onboarding flow (for editing
// targets) can push/present over it — a flat Tab.Navigator has nowhere for
// those to live otherwise.
export function MainStackNavigator() {
  // iOS uses view-controller-based status bar appearance, so the stack sets
  // the style; expo-status-bar alone is ignored.
  const { isDark } = useTheme();
  useOpenRecapFromNotification();
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, statusBarStyle: isDark ? 'light' : 'dark' }}>
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="Training" component={TrainingScreen} />
      <Stack.Screen name="TrainingAIBuilder" component={TrainingAIBuilderScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
      <Stack.Screen name="PrivacyInfo" component={PrivacyInfoScreen} />
      <Stack.Screen name="HowShelfCalculates" component={HowShelfCalculatesScreen} />
      <Stack.Screen
        name="EditTargets"
        component={OnboardingNavigator}
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      {/* LogMealMethod is the sole modal entry point for logging a meal —
          FoodSearch/FoodDetail/LogMeal are reached only by pushing from
          within it, and continue inside that same modal card rather than
          each presenting their own. */}
      <Stack.Screen
        name="LogMealMethod"
        component={LogMealMethodScreen}
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="LogMeal" component={LogMealScreen} />
      <Stack.Screen name="FoodSearch" component={FoodSearchScreen} />
      <Stack.Screen name="FoodDetail" component={FoodDetailScreen} />
      <Stack.Screen name="BarcodeScanner" component={BarcodeScannerScreen} />
      <Stack.Screen name="DescribeMeal" component={DescribeMealScreen} />
      <Stack.Screen name="PhotoMeal" component={PhotoMealScreen} />

      <Stack.Screen name="WeekPlan" component={WeekPlanScreen} />
      <Stack.Screen name="Cookbook" component={CookbookScreen} />
      <Stack.Screen name="Recap" component={RecapScreen} />
      <Stack.Screen
        name="AssignMeal"
        component={AssignMealScreen}
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="ShoppingList" component={ShoppingListScreen} />
    </Stack.Navigator>
  );
}

// Tapping the Sunday note opens the recap, once per tap: the tap that
// launched the app (read once on mount) and each tap after. Every response
// is cleared once handled, so a remount (sign-out and in) never replays it.
// Not useLastNotificationResponse: it keeps the first response while the
// identifier stays the same, and the weekly note's never changes.
function useOpenRecapFromNotification() {
  const navigation = useNavigation();
  useEffect(() => {
    const handle = (response) => {
      if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      Notifications.clearLastNotificationResponse();
      // This hook runs in the Root stack's "Main" screen, so name the nested route.
      if (response.notification.request.content.data?.route === 'Recap') {
        navigation.navigate('Main', { screen: 'Recap' });
      }
    };
    handle(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, [navigation]);
}
