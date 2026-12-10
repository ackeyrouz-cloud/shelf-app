import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Icon } from '../../components/Icon';
import { ICON, TYPE } from '../../theme/layout';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { SpringPressable } from '../../components/SpringPressable';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { getTrainingTypes } from '../../lib/trainingTypes';
import { completeSetupLater } from '../../lib/setupLater';
import { QUICK_SETUP_PRESETS, buildPresetPlan } from '../../lib/trainingPresets';
import {
  trainingWeekStart,
  trainingWeekDates,
  setTrainingDayForDate,
  clearTrainingDayForDate,
} from '../../lib/trainingDay';

// "How do you train?" as an onboarding step — same presets Quick setup
// uses on the Training screen, so picking one here and picking one later
// do exactly the same thing. Entirely skippable: training is the one
// piece of this app nobody is required to use.
export function TrainingSetupScreen({ navigation, route }) {
  const { userId } = useAuth();
  const { colors } = useTheme();
  const common = useCommonStyles();
  // Opened on its own after the first session (inside the EditTargets
  // modal), so finishing or skipping closes the modal.
  const close = () => navigation.getParent()?.goBack();
  const finish = async () => {
    if (userId) await completeSetupLater(userId, 'training'); // before Profile re-reads it
    close();
  };
  // Back from the AI builder with a saved week: that's done too.
  const built = !!route?.params?.built;
  useEffect(() => {
    if (built) finish();
    // finish only closes; run once when the builder reports a saved week.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [built]);
  const [types, setTypes] = useState([]);
  // Presets map onto these types; until they load (or if they fail) a
  // preset would clear the whole week, so the cards wait.
  const [typesReady, setTypesReady] = useState(false);
  const [applyingKey, setApplyingKey] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    getTrainingTypes().then(({ data, error: typesError }) => {
      if (!live) return;
      if (typesError) {
        setError("Couldn't load your training types. Check your connection, then come back to this.");
        return;
      }
      setTypes(data);
      setTypesReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  const applyPreset = async (presetKey) => {
    if (presetKey === 'none') {
      finish();
      return;
    }
    if (!typesReady) return;
    setApplyingKey(presetKey);
    setError('');
    const { plan } = await buildPresetPlan(presetKey, types);
    const weekStart = trainingWeekStart(new Date());
    const weekDates = trainingWeekDates(weekStart);
    const writes = plan.map((entry, i) =>
      entry ? setTrainingDayForDate(userId, entry, weekDates[i]) : clearTrainingDayForDate(weekDates[i]),
    );
    const results = await Promise.all(writes);
    setApplyingKey(null);
    if (results.some((r) => r.error)) {
      setError("Couldn't save that — check your connection and try again, or skip for now.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    finish();
  };

  return (
    <QuestionScreenLayout
      step={1}
      totalSteps={1}
      onBack={close}
      title="How do you train?"
      subtitle="One tap fills in a sensible week — change any day later from Profile or Training."
      icon="activity"
      onContinue={close}
      continueLabel="Not now"
      error={error}
    >
      <View style={{ gap: 10 }}>
        {QUICK_SETUP_PRESETS.filter((p) => p.key !== 'none').map((preset) => (
          <SpringPressable
            key={preset.key}
            onPress={() => applyPreset(preset.key)}
            haptic={null}
            disabled={applyingKey != null || !typesReady}
            style={[styles.card(colors), !typesReady && { opacity: 0.5 }]}
          >
            {applyingKey === preset.key ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Icon name={preset.icon} size={ICON.row} color={colors.ink} />
            )}
            <Text style={[common.ghostButtonText, { fontSize: TYPE.body }]}>{preset.label}</Text>
          </SpringPressable>
        ))}
        <SpringPressable
          onPress={() => navigation.navigate('TrainingAIBuilder', { returnTo: 'TrainingSetup' })}
          haptic={null}
          disabled={applyingKey != null}
          style={[styles.card(colors), { borderStyle: 'dashed' }]}
        >
          <Icon name="zap" size={ICON.row} color={colors.ink} />
          <Text style={[common.ghostButtonText, { fontSize: TYPE.body }]}>Build with AI</Text>
        </SpringPressable>
      </View>
    </QuestionScreenLayout>
  );
}

const styles = {
  card: (colors) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    backgroundColor: colors.surfaceSoft,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingHorizontal: 16,
  }),
};
