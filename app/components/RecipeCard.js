import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { LinearGradient } from 'expo-linear-gradient';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  Easing,
  LinearTransition,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme, useCommonStyles } from '../context/ThemeContext';
import { HARVEST_GRADIENT, HARVEST_GRADIENT_START, HARVEST_GRADIENT_END } from '../theme/gradients';
import { MacroRing } from './MacroRing';
import { MacroBar } from './MacroBar';
import { LogMealButton } from './LogMealButton';
import { GradientPressable } from './GradientPressable';
import { SpringPressable } from './SpringPressable';

// Shared by every recipe card, not recreated per instance — a fresh builder
// per card would still animate correctly, but wastes allocations across a
// list of 5 cards for identical timing.
const CARD_LAYOUT_TRANSITION = LinearTransition.duration(260).easing(Easing.out(Easing.cubic));
const SWIPE_REVEAL = 96;
const SWIPE_SPRING = { damping: 18, stiffness: 260, mass: 0.7 };

// onAssign switches the card into meal-planning picker mode: the log button
// is replaced with a single-tap "Assign to plan" action (no inline
// servings-adjust panel the way logging has — a plan doesn't need "servings
// eaten" yet, it's assigned at the search's own serving count and adjustable
// later). Only one action button is ever shown, never both. It's a primary
// action just like "Log this meal", so it gets the same gradient pill.
function AssignButton({ recipe, onAssign, colors }) {
  const canAssign = recipe.calories != null && recipe.proteinG != null && recipe.carbsG != null && recipe.fatG != null;
  if (!canAssign) return null;
  return (
    <View style={{ marginTop: 12 }}>
      <GradientPressable
        onPress={() => onAssign(recipe)}
        style={sharedStyles.actionBtn}
        accessibilityLabel="Assign to plan"
      >
        <Feather name="calendar" size={16} color={colors.onGradient} />
        <Text style={[sharedStyles.actionBtnText, { color: colors.onGradient }]}>Assign to plan</Text>
      </GradientPressable>
    </View>
  );
}

// A one-time light-sweep across the "Ready now" badge the first moment it
// appears — distinct from (and timed after) the card's own staggered
// fade-in, so it reads as a second, deliberate beat rather than
// simultaneous motion. Fires once per mount, never loops.
function ReadyBadge({ colors }) {
  const sweep = useSharedValue(-1);
  useEffect(() => {
    sweep.value = withDelay(450, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, []);
  const sweepStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: sweep.value * 90 }],
    opacity: sweep.value < 0.95 ? 1 : 0,
  }));

  return (
    <View style={sharedStyles.badgeWrap}>
      <LinearGradient
        colors={HARVEST_GRADIENT}
        start={HARVEST_GRADIENT_START}
        end={HARVEST_GRADIENT_END}
        style={StyleSheet.absoluteFill}
      />
      <Text style={[sharedStyles.matchBadgeText, { color: colors.onGradient }]}>Ready now</Text>
      <Animated.View
        style={[sharedStyles.shimmerStrip, { backgroundColor: colors.frost }, sweepStyle]}
        pointerEvents="none"
      />
    </View>
  );
}

export function RecipeCard({ recipe, servings, open, onToggle, onAssign }) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const missing = recipe.missing || [];
  const usesFromShelf = recipe.usesFromShelf || [];
  const totalRelevant = usesFromShelf.length + missing.length;
  const ready = missing.length === 0;
  const matchColor = ready ? colors.success : colors.carbs;
  const fraction = totalRelevant > 0 ? usesFromShelf.length / totalRelevant : 0;
  const [checked, setChecked] = useState({});
  const toggleIngredient = (i) => {
    setChecked((prev) => ({ ...prev, [i]: !prev[i] }));
  };
  const handleToggle = () => {
    Haptics.selectionAsync();
    onToggle();
  };

  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withTiming(fraction, { duration: 300, easing: Easing.out(Easing.cubic) });
  }, [fraction]);
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));

  // Swipe-to-log: dragging the card left (without this being mistaken for
  // the ScrollView's own vertical scroll — the Pan only activates once the
  // drag has moved meaningfully more horizontally than vertically, and
  // fails immediately otherwise, handing the touch straight to the scroll
  // view) reveals a "Log" shortcut behind it. Tapping that shortcut jumps
  // straight to the card's own existing expand-and-log flow (onAssign's
  // assign flow in picker mode) — it's a second, faster gesture path to an
  // action that already exists, never a new way to mutate data.
  const swipeX = useSharedValue(0);
  const swipeStartX = useSharedValue(0);
  const pressVisual = useSharedValue(0);
  const openRef = useSharedValue(open);
  useEffect(() => {
    openRef.value = open;
  }, [open]);

  const closeSwipe = () => {
    swipeX.value = withSpring(0, SWIPE_SPRING);
  };
  const runSwipeAction = () => {
    Haptics.selectionAsync();
    if (!openRef.value) onToggle();
  };

  const pan = usePanGesture({
    activeOffsetX: [-16, 16],
    failOffsetY: [-14, 14],
    onActivate: () => {
      'worklet';
      swipeStartX.value = swipeX.value;
    },
    onUpdate: (e) => {
      'worklet';
      swipeX.value = Math.min(0, Math.max(-SWIPE_REVEAL, swipeStartX.value + e.translationX));
    },
    onDeactivate: () => {
      'worklet';
      if (swipeX.value < -SWIPE_REVEAL / 2) {
        swipeX.value = withSpring(-SWIPE_REVEAL, SWIPE_SPRING);
      } else {
        swipeX.value = withSpring(0, SWIPE_SPRING);
      }
    },
  });

  const tap = useTapGesture({
    maxDistance: 10,
    onBegin: () => {
      'worklet';
      pressVisual.set(withTiming(1, { duration: 80 }));
    },
    onFinalize: () => {
      'worklet';
      pressVisual.set(withTiming(0, { duration: 150 }));
    },
    onDeactivate: () => {
      'worklet';
      if (swipeX.get() < -4) {
        swipeX.set(withSpring(0, SWIPE_SPRING));
        return;
      }
      scheduleOnRN(handleToggle);
    },
  });

  const composedGesture = useExclusiveGestures(pan, tap);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: swipeX.value }],
    opacity: 1 - pressVisual.value * 0.06,
  }));
  const actionStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, -swipeX.value / (SWIPE_REVEAL * 0.6)),
  }));

  return (
    <View style={styles.swipeWrap}>
      <Animated.View style={[styles.swipeAction, actionStyle]} pointerEvents="box-none">
        <SpringPressable
          onPress={() => {
            runSwipeAction();
            closeSwipe();
          }}
          haptic={null}
          style={styles.swipeActionBtn}
          accessibilityLabel="Log this meal"
        >
          <LinearGradient
            colors={HARVEST_GRADIENT}
            start={HARVEST_GRADIENT_START}
            end={HARVEST_GRADIENT_END}
            style={StyleSheet.absoluteFill}
          />
          <Feather name="zap" size={18} color={colors.onGradient} />
          <Text style={[styles.swipeActionText, { color: colors.onGradient }]}>Log</Text>
        </SpringPressable>
      </Animated.View>

      <GestureDetector gesture={composedGesture}>
        <Animated.View
          layout={CARD_LAYOUT_TRANSITION}
          style={[styles.recipe, { borderLeftColor: matchColor }, cardAnimatedStyle]}
        >
          <View style={styles.recipeTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.recipeTitle}>{recipe.title}</Text>
              <Text style={styles.recipeMeta}>
                {recipe.time} · {recipe.difficulty} · Serves {servings}
              </Text>
            </View>
            {ready ? (
              <ReadyBadge colors={colors} />
            ) : (
              <View style={[sharedStyles.badgeWrap, { backgroundColor: `${colors.carbs}22` }]}>
                <Text style={[sharedStyles.matchBadgeText, { color: colors.ink }]}>
                  Needs {missing.length} item{missing.length > 1 ? 's' : ''}
                </Text>
              </View>
            )}
          </View>

          {totalRelevant > 0 && (
            <View style={styles.usesBlock}>
              <View style={styles.usesLabelRow}>
                <Text style={styles.usesNumber}>
                  {usesFromShelf.length}
                  <Text style={styles.usesNumberMuted}> / {totalRelevant} ingredients you have</Text>
                </Text>
              </View>
              <View style={styles.usesTrack}>
                <Animated.View style={[styles.usesFill, fillStyle, { backgroundColor: matchColor }]} />
              </View>
            </View>
          )}

          {!ready && (
            <Text style={styles.missingLine}>
              Pick up: <Text style={{ fontFamily: FONTS.bodyBold, color: colors.ink }}>{missing.join(', ')}</Text>
            </Text>
          )}

          {/* Collapsed compact macro view — hidden once expanded, where the
              fuller ring+bars section below covers the same data. */}
          {!open && recipe.calories != null && (
            <View style={styles.macroChips}>
              <View style={styles.macroChip}>
                <Text style={styles.macroChipLabel}>KCAL</Text>
                <Text style={styles.macroChipValue}>{Math.round(recipe.calories)}</Text>
              </View>
              {recipe.proteinG != null && (
                <View style={styles.macroChip}>
                  <View style={[styles.macroDot, { backgroundColor: colors.protein }]} />
                  <Text style={styles.macroChipLabel}>PROTEIN</Text>
                  <Text style={styles.macroChipValue}>{Math.round(recipe.proteinG)}g</Text>
                </View>
              )}
              {recipe.carbsG != null && (
                <View style={styles.macroChip}>
                  <View style={[styles.macroDot, { backgroundColor: colors.carbs }]} />
                  <Text style={styles.macroChipLabel}>CARBS</Text>
                  <Text style={styles.macroChipValue}>{Math.round(recipe.carbsG)}g</Text>
                </View>
              )}
              {recipe.fatG != null && (
                <View style={styles.macroChip}>
                  <View style={[styles.macroDot, { backgroundColor: colors.fat }]} />
                  <Text style={styles.macroChipLabel}>FAT</Text>
                  <Text style={styles.macroChipValue}>{Math.round(recipe.fatG)}g</Text>
                </View>
              )}
              {recipe.fiberG != null && (
                <View style={styles.macroChip}>
                  <View style={[styles.macroDot, { backgroundColor: colors.fiber }]} />
                  <Text style={styles.macroChipLabel}>FIBER</Text>
                  <Text style={styles.macroChipValue}>{Math.round(recipe.fiberG)}g</Text>
                </View>
              )}
            </View>
          )}

          {!open &&
            (onAssign ? (
              <AssignButton recipe={recipe} onAssign={onAssign} colors={colors} />
            ) : (
              <LogMealButton recipe={recipe} />
            ))}

          <View style={styles.expandRow}>
            <Text style={common.expandHint}>{open ? 'Tap to collapse' : 'Tap for full recipe, or swipe to log'}</Text>
            <Feather name={open ? 'chevron-up' : 'chevron-down'} size={14} color={colors.inkMuted} />
          </View>

          {open && (
            <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={styles.recipeDetail}>
              {recipe.calories != null && (
                <View style={styles.fullMacros}>
                  <View style={{ alignItems: 'center', marginBottom: 16 }}>
                    <MacroRing value={recipe.calories} size={104} label="KCAL / SERVING" />
                  </View>
                  {recipe.proteinG != null && (
                    <MacroBar
                      label="Protein"
                      grams={recipe.proteinG}
                      kcalPerGram={4}
                      totalCalories={recipe.calories}
                      color={colors.protein}
                    />
                  )}
                  {recipe.carbsG != null && (
                    <MacroBar
                      label="Carbs"
                      grams={recipe.carbsG}
                      kcalPerGram={4}
                      totalCalories={recipe.calories}
                      color={colors.carbs}
                    />
                  )}
                  {recipe.fatG != null && (
                    <MacroBar
                      label="Fat"
                      grams={recipe.fatG}
                      kcalPerGram={9}
                      totalCalories={recipe.calories}
                      color={colors.fat}
                    />
                  )}
                  {/* Fiber has no separate calorie share to fill a composition
                      bar with (it's already counted inside carbs) — a plain
                      stat is the honest treatment here, not a bar stuck at 0%. */}
                  {recipe.fiberG != null && (
                    <View style={styles.fiberStat}>
                      <View style={[styles.macroDot, { backgroundColor: colors.fiber, marginBottom: 0 }]} />
                      <Text style={styles.fiberStatLabel}>FIBER</Text>
                      <Text style={styles.fiberStatValue}>{Math.round(recipe.fiberG)}g</Text>
                    </View>
                  )}
                  {onAssign ? (
                    <AssignButton recipe={recipe} onAssign={onAssign} colors={colors} />
                  ) : (
                    <LogMealButton recipe={recipe} />
                  )}
                </View>
              )}

              <Text style={styles.detailHeading}>Ingredients</Text>
              {(recipe.ingredients || []).map((ing, i) => (
                <SpringPressable
                  key={i}
                  style={styles.ingredientRow}
                  onPress={() => toggleIngredient(i)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: !!checked[i] }}
                  accessibilityLabel={ing}
                >
                  <View style={[styles.ingredientCheck, checked[i] && styles.ingredientCheckActive]}>
                    {!!checked[i] && <Feather name="check" size={11} color={colors.onFill} />}
                  </View>
                  <Text style={[styles.ingredientText, checked[i] && styles.ingredientTextChecked]}>{ing}</Text>
                </SpringPressable>
              ))}

              <Text style={[styles.detailHeading, { marginTop: 18 }]}>Steps</Text>
              {(recipe.steps || []).map((s, i) => (
                <View key={i} style={styles.stepRow}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{i + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{s}</Text>
                </View>
              ))}
            </Animated.View>
          )}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const sharedStyles = StyleSheet.create({
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 16,
  },
  actionBtnText: { fontFamily: FONTS.bodyBold, fontSize: 14 },
  badgeWrap: {
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 11,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: HARVEST_GRADIENT[0], // fallback for ReadyBadge if the gradient layer fails to paint; the "Needs N items" badge overrides this with its own flat color
  },
  shimmerStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '-30%',
    width: '45%',
    transform: [{ skewX: '-20deg' }],
  },
  matchBadgeText: { fontFamily: FONTS.bodyBold, fontSize: 11.5 },
});

function makeStyles(colors) {
  return StyleSheet.create({
    swipeWrap: { marginBottom: 16 },
    swipeAction: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: 0,
      width: 96,
      alignItems: 'center',
      justifyContent: 'center',
      paddingRight: 4,
    },
    swipeActionBtn: {
      width: 72,
      height: 72,
      borderRadius: 20,
      borderCurve: 'continuous',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      overflow: 'hidden',
      backgroundColor: HARVEST_GRADIENT[0], // fallback if the gradient layer fails to paint
    },
    swipeActionText: { fontFamily: FONTS.bodyBold, fontSize: 11 },

    recipe: {
      backgroundColor: colors.bg,
      borderLeftWidth: 4,
      borderRadius: 18,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.hairline,
      padding: 16,
      boxShadow: colors.cardShadow,
    },
    recipeTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    recipeTitle: { fontFamily: FONTS.displaySemiBold, fontSize: 17, color: colors.ink, letterSpacing: -0.2 },
    recipeMeta: { fontFamily: FONTS.bodySemiBold, fontSize: 12, color: colors.inkMuted, marginTop: 4 },

    usesBlock: { marginTop: 16 },
    usesLabelRow: { marginBottom: 7 },
    usesNumber: { fontFamily: FONTS.displaySemiBold, fontSize: 15, color: colors.ink },
    usesNumberMuted: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: colors.inkMuted },
    usesTrack: { height: 8, borderRadius: 999, backgroundColor: colors.hairline, overflow: 'hidden' },
    usesFill: { height: '100%', width: '100%', borderRadius: 999, transformOrigin: 'left' },

    missingLine: { fontFamily: FONTS.bodyRegular, fontSize: 13, color: colors.inkMuted, marginTop: 10 },

    macroChips: { flexDirection: 'row', gap: 8, marginTop: 12 },
    macroChip: {
      flex: 1,
      backgroundColor: colors.surfaceSoft,
      borderRadius: 12,
      borderCurve: 'continuous',
      padding: 8,
      alignItems: 'flex-start',
    },
    macroDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 4 },
    macroChipLabel: { fontFamily: FONTS.bodyBold, fontSize: 9, letterSpacing: 0.5, color: colors.inkMuted },
    macroChipValue: { fontFamily: FONTS.displaySemiBold, fontSize: 13, color: colors.ink, marginTop: 2 },
    fiberStat: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 2 },
    fiberStatLabel: { fontFamily: FONTS.bodyBold, fontSize: 11.5, letterSpacing: 0.6, color: colors.inkMuted },
    fiberStatValue: { fontFamily: FONTS.displaySemiBold, fontSize: 14, color: colors.ink, marginLeft: 'auto' },
    expandRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
    recipeDetail: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.hairline },
    fullMacros: { marginBottom: 20 },
    detailHeading: {
      fontFamily: FONTS.bodyBold,
      fontSize: 11.5,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      color: colors.inkMuted,
      marginBottom: 8,
    },

    ingredientRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 44,
      paddingVertical: 4,
      marginBottom: 6,
    },
    ingredientCheck: {
      width: 20,
      height: 20,
      borderWidth: 1.5,
      borderColor: colors.hairline,
      borderRadius: 6,
      borderCurve: 'continuous',
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ingredientCheckActive: { backgroundColor: colors.success, borderColor: colors.success },
    ingredientText: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 14, color: colors.ink, lineHeight: 20 },
    ingredientTextChecked: { color: colors.inkMuted, textDecorationLine: 'line-through' },

    stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 16 },
    stepNumber: {
      width: 22,
      height: 22,
      marginTop: 1,
      borderRadius: 8,
      borderCurve: 'continuous',
      backgroundColor: `${colors.primary}22`,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepNumberText: { fontFamily: FONTS.bodyBold, fontSize: 11, color: colors.ink },
    stepText: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 14, color: colors.ink, lineHeight: 21 },
  });
}
