import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../theme/layout';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { usePantry } from '../context/PantryContext';
import { logMeal, deleteMealLogs } from '../lib/mealLogs';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { SpringPressable } from './SpringPressable';

// How long "Logged · Undo" stays on the card after a log.
const UNDO_MS = 6000;

const norm = (s) => String(s).toLowerCase().trim();
// Shelf items this recipe uses: a pantry name and a recipe "uses" entry
// match when either contains the other ("chicken" ~ "chicken thighs").
function shelfMatches(pantry, usesFromShelf) {
  const uses = (usesFromShelf || []).map(norm).filter(Boolean);
  return pantry.filter((p) => uses.some((u) => u.includes(norm(p.name)) || norm(p.name).includes(u)));
}

// "Cooked it": opens a sheet to confirm what was eaten (servings, macros)
// and what came off the shelf, then logs it. Nothing is logged until the
// sheet's Log button, and the card offers Undo for a few seconds after.
// Values logged are always (per-serving macro) x (servings), never re-estimated.
export function LogMealButton({ recipe }) {
  const { userId } = useAuth();
  const { pantry, takeItems, putBack } = usePantry();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [open, setOpen] = useState(false);
  const [servings, setServings] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [taken, setTaken] = useState(null); // ids to take off the shelf
  const [undo, setUndo] = useState(null); // { logId, names, note }
  const undoTimer = useRef(null);
  useEffect(() => () => clearTimeout(undoTimer.current), []);

  const matches = useMemo(() => shelfMatches(pantry, recipe.usesFromShelf), [pantry, recipe.usesFromShelf]);
  // Everything matched starts ticked; derived until the user changes one.
  const takeIds = taken ?? matches.map((m) => m.id);

  // Only when all four core macros are present: a log missing protein, carbs
  // or fat would defeat the point of a macro tracker.
  const canLog = recipe.calories != null && recipe.proteinG != null && recipe.carbsG != null && recipe.fatG != null;
  if (!canLog) return null;

  const scaled = (perServing) => Math.round(perServing * servings);
  const stepServings = (delta) => {
    Haptics.selectionAsync();
    setServings((s) => Math.max(0.5, Math.round((s + delta) * 100) / 100));
  };
  const toggleTake = (id) => {
    Haptics.selectionAsync();
    setTaken(takeIds.includes(id) ? takeIds.filter((x) => x !== id) : [...takeIds, id]);
  };
  const openSheet = () => {
    setError('');
    setServings(1);
    setTaken(null);
    setOpen(true);
  };

  const confirm = async () => {
    setSaving(true);
    setError('');
    const { data, error: logError } = await logMeal({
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
    if (logError) {
      setSaving(false);
      setError("Couldn't log this meal. Check your connection and try again.");
      return;
    }
    const takenItems = pantry.filter((p) => takeIds.includes(p.id));
    const { error: shelfError } = await takeItems(takenItems.map((p) => p.id));
    setSaving(false);
    setOpen(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setUndo({
      logId: data?.id,
      names: shelfError ? [] : takenItems.map((p) => p.name),
      note: shelfError ? "Logged. Your shelf didn't update." : 'Logged',
    });
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
  };

  const runUndo = async () => {
    const current = undo;
    if (!current) return;
    clearTimeout(undoTimer.current);
    setUndo(null);
    const { error: logError } = current.logId ? await deleteMealLogs([current.logId]) : { error: null };
    const { error: shelfError } = await putBack(current.names);
    if (logError || shelfError) {
      setUndo({ logId: null, names: [], note: "Couldn't undo all of it. Check today's meals and your shelf." });
      undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
    }
  };

  return (
    <View style={styles.wrap}>
      {undo ? (
        <View style={styles.undoRow} accessibilityLiveRegion="polite">
          <Icon name="check" size={TYPE.body} color={colors.ink} />
          <Text style={styles.undoText}>{undo.note}</Text>
          {!!undo.logId && (
            <SpringPressable
              onPress={runUndo}
              style={styles.undoBtn}
              accessible
              accessibilityRole="button"
              accessibilityLabel="Undo, remove this meal"
              onAccessibilityTap={runUndo}
            >
              <Text style={styles.undoAction}>Undo</Text>
            </SpringPressable>
          )}
        </View>
      ) : (
        <SpringPressable
          onPress={openSheet}
          style={styles.button}
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Cooked it: log ${recipe.title}`}
          onAccessibilityTap={openSheet}
        >
          <Icon name="check-circle" size={TYPE.body} color={colors.onSolid} />
          <Text style={styles.buttonText}>Cooked it</Text>
        </SpringPressable>
      )}

      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <View style={styles.sheet}>
          <Text style={styles.title} numberOfLines={2}>
            {recipe.title}
          </Text>

          <View style={styles.stepperRow}>
            <Text style={styles.label}>Servings eaten</Text>
            <View style={styles.stepper}>
              <SpringPressable
                onPress={() => stepServings(-0.5)}
                haptic={null}
                style={styles.stepperBtn}
                accessibilityRole="button"
                accessibilityLabel="Fewer servings"
              >
                <Icon name="minus" size={TYPE.body} color={colors.ink} />
              </SpringPressable>
              <Text style={styles.value} accessibilityLabel={`${servings} servings`}>
                {servings}
              </Text>
              <SpringPressable
                onPress={() => stepServings(0.5)}
                haptic={null}
                style={styles.stepperBtn}
                accessibilityRole="button"
                accessibilityLabel="More servings"
              >
                <Icon name="plus" size={TYPE.body} color={colors.ink} />
              </SpringPressable>
            </View>
          </View>

          <Text style={styles.label}>
            {scaled(recipe.calories)} kcal · P {scaled(recipe.proteinG)} g · C {scaled(recipe.carbsG)} g · F{' '}
            {scaled(recipe.fatG)} g
          </Text>

          {matches.length > 0 && (
            <View style={styles.shelf}>
              <Text style={styles.label}>Take off your shelf</Text>
              {matches.map((m) => {
                const on = takeIds.includes(m.id);
                return (
                  <SpringPressable
                    key={m.id}
                    onPress={() => toggleTake(m.id)}
                    haptic={null}
                    style={styles.shelfRow}
                    accessible
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={m.name}
                  >
                    <View style={[styles.box, on && styles.boxOn]}>
                      {on && <Icon name="check" size={TYPE.small} color={colors.onSolid} />}
                    </View>
                    <Text style={styles.shelfName}>{m.name}</Text>
                  </SpringPressable>
                );
              })}
            </View>
          )}

          {!!error && <Text style={styles.label}>{error}</Text>}

          <SpringPressable
            onPress={confirm}
            disabled={saving}
            style={[styles.button, styles.logBtn, saving && styles.busy]}
            accessibilityRole="button"
            accessibilityLabel="Log this meal"
          >
            <Text style={styles.buttonText}>{saving ? 'Logging…' : 'Log it'}</Text>
          </SpringPressable>
        </View>
      </BottomSheet>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    wrap: { marginTop: SPACE.s },
    button: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACE.s,
      minHeight: HIT,
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.solid,
    },
    buttonText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.onSolid },
    busy: { opacity: 0.6 },
    undoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.s,
      minHeight: HIT,
      paddingLeft: SPACE.m,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.chip,
    },
    undoText: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.ink },
    undoBtn: { minHeight: HIT, minWidth: HIT, paddingHorizontal: SPACE.m, justifyContent: 'center' },
    undoAction: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.accentText },
    sheet: { gap: SPACE.m, paddingBottom: SPACE.s },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    label: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    stepperBtn: {
      width: HIT,
      height: HIT,
      borderRadius: HIT / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.chip,
    },
    value: {
      minWidth: SPACE.xl,
      textAlign: 'center',
      fontFamily: FONTS.bodyBold,
      fontSize: TYPE.body,
      color: colors.ink,
    },
    shelf: { gap: SPACE.xs },
    shelfRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.m, minHeight: HIT },
    box: {
      width: SPACE.l,
      height: SPACE.l,
      borderRadius: SPACE.xs,
      borderWidth: 2,
      borderColor: colors.inkMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxOn: { backgroundColor: colors.solid, borderColor: colors.solid },
    shelfName: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: TYPE.body, color: colors.ink },
    logBtn: { marginTop: SPACE.s },
  });
}
