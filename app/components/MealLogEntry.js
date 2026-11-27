import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HIT, SPACE, TYPE } from '../theme/layout';
import { updateMealLogServings, deleteMealLog } from '../lib/mealLogs';
import { InkButton } from './InkButton';
import { SpringPressable } from './SpringPressable';

function formatTime(isoString) {
  return new Date(isoString).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

// One row of the day's meal card. Tap to adjust servings or delete (more
// discoverable and accessible than a swipe); long-press deletes.
export function MealLogEntry({ log, onChanged, divider = false }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [expanded, setExpanded] = useState(false);
  const [servings, setServings] = useState(log.servings_logged);
  const [saving, setSaving] = useState(false);

  const toggle = () => {
    Haptics.selectionAsync();
    setServings(log.servings_logged);
    setExpanded((e) => !e);
  };

  const stepServings = (delta) => {
    Haptics.selectionAsync();
    setServings((s) => Math.max(0.5, Math.round((s + delta) * 100) / 100));
  };

  const save = async () => {
    setSaving(true);
    const { error } = await updateMealLogServings(log.id, servings);
    setSaving(false);
    if (error) {
      Alert.alert("Couldn't save that", 'Check your connection and try again.');
      return;
    }
    setExpanded(false);
    onChanged();
  };

  const confirmDelete = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert('Delete this entry?', `Remove "${log.recipe_title}" from your log.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await deleteMealLog(log.id);
          if (error) {
            Alert.alert("Couldn't delete that", 'Check your connection and try again.');
            return;
          }
          onChanged();
        },
      },
    ]);
  };

  const totalCalories = Math.round(log.calories_per_serving * log.servings_logged);
  const time = formatTime(log.logged_at);
  const meta = log.servings_logged === 1 ? time : `${time} · ${log.servings_logged} servings`;

  return (
    <View style={divider && styles.divider}>
      <SpringPressable
        onPress={toggle}
        onLongPress={confirmDelete}
        haptic={null}
        style={styles.row}
        accessible
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${log.recipe_title}, ${totalCalories} calories, ${meta}`}
        accessibilityHint="Edit or delete this meal"
        onAccessibilityTap={toggle}
      >
        <View style={styles.main}>
          <Text style={styles.title} numberOfLines={2}>
            {log.recipe_title}
          </Text>
          <Text style={styles.meta}>{meta}</Text>
        </View>
        <Text style={styles.calories}>
          {totalCalories}
          <Text style={styles.meta}> kcal</Text>
        </Text>
      </SpringPressable>

      {expanded && (
        <View style={styles.panel}>
          <View style={styles.stepperRow}>
            <Text style={styles.meta}>Servings eaten</Text>
            <View style={styles.stepper}>
              <InkButton
                icon="minus"
                tone="soft"
                haptic={null}
                onPress={() => stepServings(-0.5)}
                accessibilityLabel="Decrease servings"
              />
              <Text style={styles.stepperValue}>{servings}</Text>
              <InkButton
                icon="plus"
                tone="soft"
                haptic={null}
                onPress={() => stepServings(0.5)}
                accessibilityLabel="Increase servings"
              />
            </View>
          </View>

          <View style={styles.actions}>
            <SpringPressable
              onPress={confirmDelete}
              haptic={null}
              style={styles.deleteBtn}
              accessible
              accessibilityRole="button"
              accessibilityLabel="Delete meal"
              onAccessibilityTap={confirmDelete}
            >
              <Text style={styles.deleteText}>Delete</Text>
            </SpringPressable>
            <InkButton
              label={saving ? 'Saving…' : 'Save'}
              disabled={saving || servings === log.servings_logged}
              onPress={save}
            />
          </View>
        </View>
      )}
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.track },
    row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.m, minHeight: 64, paddingVertical: SPACE.s },
    main: { flex: 1 },
    title: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.body, color: colors.ink },
    meta: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    calories: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    panel: { paddingBottom: SPACE.m, gap: SPACE.m },
    stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: SPACE.m },
    stepperValue: {
      minWidth: SPACE.xl,
      textAlign: 'center',
      fontFamily: FONTS.displayExtraBold,
      fontSize: TYPE.body,
      color: colors.ink,
    },
    actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    deleteBtn: { minHeight: HIT, justifyContent: 'center', paddingRight: SPACE.m },
    deleteText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.destructive },
  });
}
