import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { KEYBOARD_DONE_ID } from './KeyboardDone';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { HIT, SPACE, TYPE } from '../theme/layout';
import { KCAL_PER_G, rebalance, rebalanceByGrams, type MacroKey, type Split } from '../lib/macroSplit';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);
const LABELS: Record<MacroKey, string> = { protein: 'Protein', carbs: 'Carbs', fat: 'Fat' };
const ORDER: MacroKey[] = ['protein', 'carbs', 'fat'];
const THUMB = 28;
const TICK_MS = 40;
const tick = () => Haptics.selectionAsync();

interface RowProps {
  macro: MacroKey;
  /** The committed split (what React renders); `live` moves during a drag. */
  split: Split;
  live: SharedValue<Split>;
  calories: number;
  color: string;
  onCommit: (split: Split) => void;
  onType: (macro: MacroKey, value: number, as: 'pct' | 'g') => void;
  onEditing: (editing: boolean) => void;
  styles: ReturnType<typeof makeStyles>;
}

function MacroRow({ macro, split, live, calories, color, onCommit, onType, onEditing, styles }: RowProps) {
  const [width, setWidth] = useState(0);
  const [editing, setEditingState] = useState<'pct' | 'g' | null>(null);
  const setEditing = (next: 'pct' | 'g' | null) => {
    setEditingState(next);
    onEditing(next != null);
  };
  const [typed, setTyped] = useState('');
  // The split when this drag began: every step rebalances from it, so the
  // other two keep their ratio however far the drag goes and comes back.
  const start = useSharedValue(split);
  const lastPct = useSharedValue(split[macro]);
  const lastTick = useSharedValue(0);
  const per = KCAL_PER_G[macro];

  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    failOffsetY: [-10, 10],
    onBegin: () => {
      'worklet';
      start.value = live.value;
      lastPct.value = live.value[macro];
    },
    onUpdate: (e) => {
      'worklet';
      if (width <= 0) return;
      const pct = Math.round(Math.min(100, Math.max(0, (e.x / width) * 100)));
      if (pct === lastPct.value) return;
      lastPct.value = pct;
      live.value = rebalance(start.value, macro, pct);
      const now = Date.now();
      if (now - lastTick.value > TICK_MS) {
        lastTick.value = now;
        scheduleOnRN(tick);
      }
    },
    onDeactivate: () => {
      'worklet';
      const a = live.value;
      const b = start.value;
      if (a.protein !== b.protein || a.carbs !== b.carbs || a.fat !== b.fat) scheduleOnRN(onCommit, a);
    },
  });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (live.value[macro] / 100) * Math.max(0, width - THUMB) }],
  }));
  const fillStyle = useAnimatedStyle(() => ({ width: `${live.value[macro]}%` }));
  const pctProps = useAnimatedProps(() => {
    const t = `${live.value[macro]}%`;
    return { text: t, defaultValue: t } as never;
  });
  const gramsProps = useAnimatedProps(() => {
    const t = `${Math.round((calories * live.value[macro]) / 100 / per)} g`;
    return { text: t, defaultValue: t } as never;
  });

  const pct = split[macro];
  const grams = Math.round((calories * pct) / 100 / per);
  const startTyping = (as: 'pct' | 'g') => {
    setTyped(String(as === 'pct' ? pct : grams));
    setEditing(as);
  };
  const finish = () => {
    const v = parseFloat(typed);
    if (editing && Number.isFinite(v)) onType(macro, v, editing);
    setEditing(null);
  };

  return (
    <View style={styles.row}>
      <View style={styles.rowHead}>
        <View style={styles.label}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={styles.labelText}>{LABELS[macro]}</Text>
        </View>
        <View style={styles.values}>
          {editing ? (
            <View style={styles.editRow}>
              <TextInput
                style={[styles.value, styles.valueEditing]}
                value={typed}
                onChangeText={setTyped}
                keyboardType="number-pad"
                autoFocus
                selectTextOnFocus
                returnKeyType="done"
                inputAccessoryViewID={KEYBOARD_DONE_ID}
                onSubmitEditing={finish}
                onBlur={finish}
                accessibilityLabel={`${LABELS[macro]} in ${editing === 'pct' ? 'percent' : 'grams'}`}
              />
              <Text style={styles.grams}>{editing === 'pct' ? '%' : 'g'}</Text>
            </View>
          ) : (
            <>
              <Pressable
                onPress={() => startTyping('g')}
                style={styles.tap}
                accessibilityRole="button"
                accessibilityLabel={`${LABELS[macro]} ${grams} grams. Type grams`}
              >
                <AnimatedTextInput
                  editable={false}
                  pointerEvents="none"
                  style={[styles.value, styles.editable]}
                  animatedProps={gramsProps}
                  defaultValue={`${grams} g`}
                />
              </Pressable>
              <Pressable
                onPress={() => startTyping('pct')}
                style={styles.tap}
                accessibilityRole="button"
                accessibilityLabel={`${LABELS[macro]} ${pct} percent. Type a percent`}
              >
                <AnimatedTextInput
                  editable={false}
                  pointerEvents="none"
                  style={[styles.grams, styles.editable]}
                  animatedProps={pctProps}
                  defaultValue={`${pct}%`}
                />
              </Pressable>
            </>
          )}
        </View>
      </View>
      <GestureDetector gesture={pan}>
        <View
          style={styles.track}
          onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`${LABELS[macro]} share of calories`}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(pct), text: `${pct} percent, ${grams} grams` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => onType(macro, pct + (e.nativeEvent.actionName === 'increment' ? 1 : -1), 'pct')}
        >
          <View style={styles.rail} />
          <Animated.View style={[styles.fill, { backgroundColor: color }, fillStyle]} />
          <Animated.View style={[styles.thumb, thumbStyle]} />
        </View>
      </GestureDetector>
    </View>
  );
}

interface Props {
  split: Split;
  calories: number;
  onChange: (split: Split) => void;
  /** True while a value is being typed; the screen holds Save meanwhile. */
  onEditingChange?: (editing: boolean) => void;
}

// Three linked sliders as shares of a fixed calorie target. Dragging one
// rebalances the other two in proportion, live on the UI thread (no React
// render per step); the split is handed back once, on release. Each value
// can also be typed, as a percent or in grams.
export function MacroSplitEditor({ split, calories, onChange, onEditingChange }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const live = useSharedValue(split);
  useEffect(() => {
    live.value = split;
  }, [split, live]);
  const colorOf: Record<MacroKey, string> = { protein: colors.protein, carbs: colors.carbs, fat: colors.fat };

  const commit = (next: Split) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onChange(next);
  };
  const type = (macro: MacroKey, value: number, as: 'pct' | 'g') => {
    const next = as === 'pct' ? rebalance(split, macro, value) : rebalanceByGrams(split, macro, value, calories);
    live.value = next;
    onChange(next);
  };

  const bar = {
    protein: useAnimatedStyle(() => ({ flex: Math.max(0.0001, live.value.protein) })),
    carbs: useAnimatedStyle(() => ({ flex: Math.max(0.0001, live.value.carbs) })),
    fat: useAnimatedStyle(() => ({ flex: Math.max(0.0001, live.value.fat) })),
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {ORDER.map((m) => (
          <Animated.View key={m} style={[{ backgroundColor: colorOf[m] }, bar[m]]} />
        ))}
      </View>
      {ORDER.map((m) => (
        <MacroRow
          key={m}
          macro={m}
          split={split}
          live={live}
          calories={calories}
          color={colorOf[m]}
          onCommit={commit}
          onType={type}
          onEditing={(e) => onEditingChange?.(e)}
          styles={styles}
        />
      ))}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: SPACE.l },
    bar: { flexDirection: 'row', height: SPACE.s, borderRadius: SPACE.xs, overflow: 'hidden', gap: 2 },
    row: { gap: SPACE.s },
    rowHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    label: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    dot: { width: SPACE.s, height: SPACE.s, borderRadius: SPACE.xs },
    labelText: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    values: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, minHeight: HIT },
    tap: {
      minHeight: HIT,
      minWidth: HIT,
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingHorizontal: SPACE.xs,
    },
    editRow: { flexDirection: 'row', alignItems: 'baseline', gap: SPACE.xs },
    // Tappable numbers carry a dotted underline, so they read as editable.
    editable: { textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: colors.inkMuted },
    value: {
      fontFamily: FONTS.displayExtraBold,
      fontSize: TYPE.body,
      color: colors.ink,
      padding: 0,
      minWidth: SPACE.xl * 1.5,
      textAlign: 'right',
    },
    valueEditing: { borderBottomWidth: 2, borderBottomColor: colors.solid, minWidth: SPACE.xl * 2 },
    grams: {
      fontFamily: FONTS.bodySemiBold,
      fontSize: TYPE.small,
      color: colors.inkMuted,
      padding: 0,
      minWidth: SPACE.xl * 1.5,
      textAlign: 'right',
    },
    track: { height: HIT, justifyContent: 'center' },
    rail: { height: SPACE.xs, borderRadius: 2, backgroundColor: colors.sliderTrack },
    fill: { position: 'absolute', left: 0, height: SPACE.xs, borderRadius: 2 },
    thumb: {
      position: 'absolute',
      left: 0,
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      backgroundColor: colors.thumb,
      boxShadow: colors.thumbShadow,
    },
  });
}
