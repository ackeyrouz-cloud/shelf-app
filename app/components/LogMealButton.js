import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { logMeal } from '../lib/mealLogs';
import { GradientPressable } from './GradientPressable';
import { SpringPressable } from './SpringPressable';

// One tap opens an inline servings-adjust panel (not instant-log-on-tap) so
// a mis-tap on a recipe card can't silently pollute the daily total, and so
// there's somewhere for the required serving-multiplier adjustment to live.
// Values logged are always exactly (per-serving macro) x (servings) — never
// re-estimated, never manually typed.
//
// Both the idle "Log this meal" state and the transient "Logged!"
// confirmation use the harvest gradient throughout — it's a primary
// action in both states; green is reserved for actual ready/success
// *indicators* elsewhere (the ingredient-match bar, pantry dots), not
// every confirmation surface.
export function LogMealButton({ recipe }) {
  const { userId } = useAuth();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [expanded, setExpanded] = useState(false);
  const [servings, setServings] = useState(1);
  const [saving, setSaving] = useState(false);
  const [justLogged, setJustLogged] = useState(false);
  const [error, setError] = useState('');

  // Only offered once all four core macros are present — a log missing
  // protein/carbs/fat would defeat the point of a macro tracker, so partial
  // data blocks logging entirely rather than logging an incomplete entry.
  const canLog = recipe.calories != null && recipe.proteinG != null && recipe.carbsG != null && recipe.fatG != null;
  if (!canLog) return null;

  const stepServings = (delta) => {
    Haptics.selectionAsync();
    setServings((s) => Math.max(0.5, Math.round((s + delta) * 100) / 100));
  };

  const toggleExpanded = () => {
    Haptics.selectionAsync();
    setError('');
    setExpanded((e) => !e);
  };

  const confirm = async () => {
    setSaving(true);
    setError('');
    const { error: err } = await logMeal({
      userId,
      recipeTitle: recipe.title,
      servings,
      macros: {
        calories: recipe.calories,
        proteinG: recipe.proteinG,
        carbsG: recipe.carbsG,
        fatG: recipe.fatG,
        fiberG: recipe.fiberG,
      },
    });
    setSaving(false);
    if (err) {
      setError("Couldn't log this meal. Try again.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setExpanded(false);
    setServings(1);
    setJustLogged(true);
    setTimeout(() => setJustLogged(false), 1800);
  };

  const scaled = (perServing) => Math.round(perServing * servings);

  return (
    <View style={styles.wrap}>
      <GradientPressable
        onPress={toggleExpanded}
        haptic={null}
        style={styles.button}
        accessibilityLabel={justLogged ? 'Logged' : 'Log this meal'}
      >
        <Feather name={justLogged ? 'check-circle' : 'plus-circle'} size={16} color={colors.onGradient} />
        <Text style={[styles.buttonText, { color: colors.onGradient }]}>
          {justLogged ? 'Logged!' : 'Log this meal'}
        </Text>
      </GradientPressable>

      {expanded && (
        <View style={styles.panel}>
          <Text style={styles.panelLabel}>Servings eaten</Text>
          <View style={styles.stepperRow}>
            <SpringPressable
              onPress={() => stepServings(-0.5)}
              haptic={null}
              hitSlop={8}
              style={styles.stepperBtn}
              accessibilityLabel="Decrease servings"
            >
              <Feather name="minus" size={16} color={colors.ink} />
            </SpringPressable>
            <Text style={styles.stepperValue}>{servings}</Text>
            <SpringPressable
              onPress={() => stepServings(0.5)}
              haptic={null}
              hitSlop={8}
              style={styles.stepperBtn}
              accessibilityLabel="Increase servings"
            >
              <Feather name="plus" size={16} color={colors.ink} />
            </SpringPressable>
          </View>

          <Text style={styles.preview}>
            {scaled(recipe.calories)} kcal · P {scaled(recipe.proteinG)}g · C {scaled(recipe.carbsG)}g · F{' '}
            {scaled(recipe.fatG)}g{recipe.fiberG != null ? ` · Fiber ${scaled(recipe.fiberG)}g` : ''}
          </Text>

          {!!error && <Text style={styles.error}>{error}</Text>}

          <View style={styles.actions}>
            <SpringPressable onPress={toggleExpanded} haptic={null} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </SpringPressable>
            <GradientPressable onPress={confirm} disabled={saving} style={styles.confirmBtn}>
              <Text style={[styles.confirmText, { color: colors.onGradient }]}>{saving ? 'Logging…' : 'Confirm'}</Text>
            </GradientPressable>
          </View>
        </View>
      )}
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    wrap: { marginTop: 12 },
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      minHeight: 44,
      paddingHorizontal: 16,
    },
    buttonText: { fontFamily: FONTS.bodyBold, fontSize: 14 },

    panel: {
      marginTop: 10,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 16,
      borderCurve: 'continuous',
      padding: 14,
    },
    panelLabel: {
      fontFamily: FONTS.bodyBold,
      fontSize: 11,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
      color: colors.inkMuted,
      marginBottom: 10,
    },
    stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 },
    stepperBtn: {
      width: 36,
      height: 36,
      borderRadius: 12,
      borderCurve: 'continuous',
      backgroundColor: colors.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepperValue: {
      fontFamily: FONTS.displaySemiBold,
      fontSize: 20,
      color: colors.ink,
      minWidth: 40,
      textAlign: 'center',
    },

    preview: {
      fontFamily: FONTS.bodySemiBold,
      fontSize: 12.5,
      color: colors.inkMuted,
      textAlign: 'center',
      marginTop: 16,
    },
    error: {
      fontFamily: FONTS.bodySemiBold,
      fontSize: 12.5,
      color: colors.errorText,
      textAlign: 'center',
      marginTop: 8,
    },

    actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
    cancelBtn: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 999,
      borderCurve: 'continuous',
      borderWidth: 1.5,
      borderColor: colors.hairline,
    },
    cancelText: { fontFamily: FONTS.bodyBold, fontSize: 13, color: colors.inkMuted },
    confirmBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    confirmText: { fontFamily: FONTS.bodyBold, fontSize: 13 },
  });
}
