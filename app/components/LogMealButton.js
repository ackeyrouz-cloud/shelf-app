import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../theme/layout';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { usePantry } from '../context/PantryContext';
import { logMeal, deleteMealLogs } from '../lib/mealLogs';
import { stampRecipe, unstampRecipe } from '../lib/cookbook';
import { BottomSheet } from './BottomSheet';
import { Icon } from './Icon';
import { SpringPressable } from './SpringPressable';
import { devHandle } from '../navigation/devLinking';

// How long "Logged · Undo" stays on the card after a log.
const UNDO_MS = 6000;

const words = (s) =>
  String(s)
    .toLowerCase()
    .match(/[a-z]+/g) || [];
// Shelf items this recipe uses: whole words only, so "chicken" matches
// "chicken thighs" but "ice" never matches "rice" or "egg" "eggplant".
function shelfMatches(pantry, usesFromShelf) {
  const uses = (usesFromShelf || []).map(words).filter((w) => w.length);
  const within = (small, big) => small.every((w) => big.includes(w));
  return pantry.filter((p) => {
    const name = words(p.name);
    return name.length > 0 && uses.some((u) => within(name, u) || within(u, name));
  });
}

// Undo outlives the card switching between its two layouts (each renders
// its own button), keyed by recipe title.
const pendingUndo = new Map(); // title -> { logId, names, note, until }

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
  const [undo, setUndoState] = useState(() => {
    const saved = pendingUndo.get(recipe.title);
    return saved && saved.until > Date.now() ? saved : null;
  }); // { logId, names, note, until }
  const setUndo = (value) => {
    if (value) pendingUndo.set(recipe.title, value);
    else pendingUndo.delete(recipe.title);
    setUndoState(value);
  };
  // Dev builds only: a sample shelf for a screenshot, never saved.
  const [previewShelf, setPreviewShelf] = useState(null);
  const shelf = previewShelf ?? pantry;
  const undoTimer = useRef(null);
  useEffect(() => {
    // Picks up the remaining time of an Undo started in the other layout.
    if (undo) undoTimer.current = setTimeout(() => setUndoState(null), Math.max(0, undo.until - Date.now()));
    return () => clearTimeout(undoTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Dev builds only: lets a screenshot script open this sheet (no writes).
  useEffect(() => {
    if (!devHandle || devHandle.preview.cookedIt) return undefined;
    devHandle.preview.cookedIt = (sampleShelf) => {
      setPreviewShelf(sampleShelf ?? null);
      setServings(1);
      setTaken(null);
      setOpen(true);
    };
    devHandle.preview.cookedItClose = () => setOpen(false);
    return () => {
      delete devHandle.preview.cookedIt;
      delete devHandle.preview.cookedItClose;
    };
  }, []);

  const matches = useMemo(() => shelfMatches(shelf, recipe.usesFromShelf), [shelf, recipe.usesFromShelf]);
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
    if (previewShelf) {
      // Dev preview: nothing is ever written.
      setOpen(false);
      return;
    }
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
    // From the list the sheet showed (a dev preview's sample shelf is never
    // matched against real items: its ids don't exist in the pantry).
    const takenItems = previewShelf ? [] : shelf.filter((p) => takeIds.includes(p.id));
    const { error: shelfError } = await takeItems(takenItems.map((p) => p.id));
    // Stamp the cookbook. A failed stamp never blocks the log; it's said.
    const { error: stampError } = await stampRecipe(recipe);
    setSaving(false);
    setOpen(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setUndo({
      logId: data?.id,
      names: shelfError ? [] : takenItems.map((p) => p.name),
      stamped: !stampError,
      note: shelfError
        ? "Logged. Your shelf didn't update."
        : stampError
          ? "Logged. Your cookbook didn't update."
          : 'Logged and stamped',
      until: Date.now() + UNDO_MS,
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
    if (logError) {
      // The meal is still logged, so the shelf stays as it is too.
      setUndo({
        logId: null,
        names: [],
        note: "Couldn't undo. The meal is still in today's log.",
        until: Date.now() + UNDO_MS,
      });
      undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
      return;
    }
    if (current.stamped) {
      const { error: stampError } = await unstampRecipe(recipe.title);
      if (stampError) {
        const { error: backError } = await putBack(current.names);
        setUndo({
          logId: null,
          names: [],
          note: backError
            ? "Meal removed. The stamp and your shelf items didn't change back."
            : 'Meal removed. The cookbook stamp stayed.',
          until: Date.now() + UNDO_MS,
        });
        undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
        return;
      }
    }
    const { error: shelfError } = await putBack(current.names);
    if (shelfError) {
      setUndo({
        logId: null,
        names: [],
        note: "Meal removed. Your shelf items didn't come back.",
        until: Date.now() + UNDO_MS,
      });
      undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
    }
  };

  return (
    <View style={styles.wrap}>
      {undo ? (
        <View style={styles.undoRow} accessibilityLiveRegion="polite">
          <Icon name={undo.logId ? 'check' : 'info'} size={TYPE.body} color={colors.ink} />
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
                disabled={servings <= 0.5}
                style={[styles.stepperBtn, servings <= 0.5 && styles.busy]}
                accessible
                accessibilityRole="button"
                accessibilityLabel="Fewer servings"
                accessibilityState={{ disabled: servings <= 0.5 }}
                onAccessibilityTap={() => stepServings(-0.5)}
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
                accessible
                accessibilityRole="button"
                accessibilityLabel="More servings"
                onAccessibilityTap={() => stepServings(0.5)}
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
