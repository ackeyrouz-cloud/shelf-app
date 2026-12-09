import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedProps,
  useAnimatedScrollHandler,
  useReducedMotion,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { KEYBOARD_DONE_ID, KeyboardDone } from './KeyboardDone';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../theme/layout';
import { DURATION } from '../theme/motion';
import {
  RANGES,
  STEPS,
  kgToLb,
  snapToStep,
  validateWeight,
  weightForDisplay,
  weightFromDisplay,
  type UnitSystem,
} from '../lib/bodyUnits';

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

const TICK = 8; // px between steps
const TICKS_PER_GROUP = 10;
const GROUP = TICK * TICKS_PER_GROUP;
const TICK_MS = 40;
const tick = () => Haptics.selectionAsync();

function rangeFor(unit: UnitSystem) {
  const step = unit === 'imperial' ? STEPS.lb : STEPS.kg;
  const lo = unit === 'imperial' ? kgToLb(RANGES.weightKg.min) : RANGES.weightKg.min;
  const hi = unit === 'imperial' ? kgToLb(RANGES.weightKg.max) : RANGES.weightKg.max;
  // Inside the kg range at both ends, on the unit's own steps.
  const min = snapToStep(Math.ceil(lo / step - 1e-9) * step, step);
  const max = snapToStep(Math.floor(hi / step + 1e-9) * step, step);
  return { step, min, max, count: Math.round((max - min) / step) };
}

const TickGroup = memo(function TickGroup({
  group,
  min,
  step,
  count,
  unit,
  styles,
}: {
  group: number;
  min: number;
  step: number;
  count: number;
  unit: UnitSystem;
  styles: ReturnType<typeof makeStyles>;
}) {
  const ticks = [];
  for (let j = 0; j < TICKS_PER_GROUP; j++) {
    const i = group * TICKS_PER_GROUP + j;
    if (i > count) break;
    const value = snapToStep(min + i * step, step);
    // A labelled tick every 1 kg or 5 lb; a mid tick halfway.
    const major = unit === 'imperial' ? value % 5 === 0 : Number.isInteger(value);
    const mid = !major && (unit === 'imperial' ? value % 2.5 === 0 : Math.abs((value % 1) - 0.5) < 1e-6);
    ticks.push(
      <View key={j} style={styles.slot}>
        <View style={[styles.tick, major ? styles.tickMajor : mid ? styles.tickMid : null]} />
        {major && (
          <Text style={styles.tickLabel} maxFontSizeMultiplier={1.3}>
            {value}
          </Text>
        )}
      </View>,
    );
  }
  // The last group is only as wide as its ticks, so the ruler ends at max.
  return <View style={[styles.group, { width: ticks.length * TICK }]}>{ticks}</View>;
});

interface Props {
  /** Canonical kg. */
  valueKg: number;
  unit: UnitSystem;
  onChange: (kg: number) => void;
  accessibilityLabel: string;
  /** True while a typed value is open; the screen holds Continue meanwhile. */
  onEditingChange?: (editing: boolean) => void;
  /** 'heading' where the screen already has other pickers (About you), to keep 3 text sizes. */
  size?: 'hero' | 'heading';
}

// A horizontal ruler with a big live number. Scrubbing runs on the UI
// thread: the number updates without a React render, light ticks are
// throttled, and the value is committed once, on release, with a firmer
// haptic. Tap the number to type one. Switching units counts the number
// across without touching the stored kg.
export function RulerPicker({ valueKg, unit, onChange, accessibilityLabel, onEditingChange, size = 'hero' }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors, size), [colors, size]);
  const reducedMotion = useReducedMotion();
  const { step, min, count } = useMemo(() => rangeFor(unit), [unit]);
  const groups = useMemo(() => Array.from({ length: Math.ceil((count + 1) / TICKS_PER_GROUP) }, (_, k) => k), [count]);
  const listRef = useRef<FlatList<number>>(null);
  const [width, setWidth] = useState(0);
  const [editing, setEditingState] = useState(false);
  const setEditing = (next: boolean) => {
    setEditingState(next);
    onEditingChange?.(next);
  };
  const [typed, setTyped] = useState('');
  const [widestWidth, setWidestWidth] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  const indexOf = (v: number) => Math.max(0, Math.min(count, Math.round((v - min) / step)));
  // Clamped to the ruler, so the number and the ruler always agree.
  const shown = snapToStep(min + indexOf(weightForDisplay(valueKg, unit)) * step, step);
  const live = useSharedValue(shown);
  const lastIdx = useSharedValue(indexOf(shown));
  const lastTick = useSharedValue(0);
  // Only a real drag commits: programmatic scrolls (sync, unit switch) and
  // the momentum-end iOS sends when a screen leaves the window must not
  // re-save the weight from its rounded on-screen value.
  const userScrolling = useSharedValue(false);
  const dragged = useSharedValue(false);
  const decimals = 1;

  // Sync from outside: on mount, on a unit switch, or a typed value.
  const lastUnit = useRef(unit);
  useEffect(() => {
    if (width <= 0) return;
    const idx = indexOf(shown);
    lastIdx.value = idx;
    userScrolling.value = false;
    listRef.current?.scrollToOffset({ offset: idx * TICK, animated: false });
    if (lastUnit.current !== unit && !reducedMotion) {
      live.value = withTiming(shown, { duration: DURATION.base, easing: Easing.out(Easing.cubic) });
    } else {
      live.value = shown;
    }
    lastUnit.current = unit;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, unit, width]);

  const commit = (idx: number) => {
    if (idx === indexOf(shown)) return; // same tick: keep the exact stored kg
    const value = snapToStep(min + idx * step, step);
    const kg = weightFromDisplay(value, unit);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setMessage(null);
    onChange(kg);
  };

  const scrollHandler = useAnimatedScrollHandler({
    onBeginDrag: () => {
      userScrolling.value = true;
      dragged.value = true;
    },
    onScroll: (e) => {
      if (!userScrolling.value) return;
      const idx = Math.max(0, Math.min(count, Math.round(e.contentOffset.x / TICK)));
      if (idx === lastIdx.value) return;
      lastIdx.value = idx;
      live.value = min + idx * step;
      const now = Date.now();
      if (now - lastTick.value > TICK_MS) {
        lastTick.value = now;
        scheduleOnRN(tick);
      }
    },
    onMomentumEnd: (e) => {
      userScrolling.value = false;
      if (!dragged.value) return;
      dragged.value = false;
      scheduleOnRN(commit, Math.max(0, Math.min(count, Math.round(e.contentOffset.x / TICK))));
    },
    onEndDrag: (e) => {
      // Any velocity, however small, still glides to a snap and fires
      // momentum-end: commit there, at the tick it lands on.
      if ((e.velocity?.x ?? 0) !== 0) return;
      userScrolling.value = false;
      if (!dragged.value) return;
      dragged.value = false;
      scheduleOnRN(commit, Math.max(0, Math.min(count, Math.round(e.contentOffset.x / TICK))));
    },
  });

  const numberProps = useAnimatedProps(() => {
    const v = Math.round(live.value / 0.1) * 0.1;
    return { text: v.toFixed(decimals), defaultValue: v.toFixed(decimals) } as never;
  });

  const startTyping = () => {
    setTyped(String(shown));
    setEditing(true);
  };

  const finishTyping = () => {
    const value = parseFloat(typed.replace(',', '.'));
    const kg = weightFromDisplay(snapToStep(value, step), unit);
    const problem = validateWeight(kg, unit);
    if (problem) {
      // Calm note, and the last good value stays: nothing invalid gets saved.
      setMessage(problem);
      setEditing(false);
      return;
    }
    setMessage(null);
    setEditing(false);
    if (Math.abs(kg - valueKg) > 1e-9) onChange(kg);
  };

  const nudge = (direction: 1 | -1) => {
    const next = Math.max(0, Math.min(count, indexOf(shown) + direction));
    onChange(weightFromDisplay(snapToStep(min + next * step, step), unit));
  };

  const unitLabel = unit === 'imperial' ? 'lb' : 'kg';
  const spoken = unit === 'imperial' ? 'pounds' : 'kilograms';
  const pad = Math.max(0, width / 2 - TICK / 2);
  const widest = (min + count * step).toFixed(decimals).replace(/\d/g, '0');

  return (
    <View style={styles.wrap}>
      <KeyboardDone />
      <View style={styles.numberRow}>
        {editing ? (
          <TextInput
            style={[styles.number, styles.numberEditing, widestWidth > 0 && { minWidth: widestWidth }]}
            value={typed}
            onChangeText={setTyped}
            keyboardType="decimal-pad"
            autoFocus
            selectTextOnFocus
            returnKeyType="done"
            inputAccessoryViewID={KEYBOARD_DONE_ID}
            onSubmitEditing={finishTyping}
            onBlur={finishTyping}
            maxFontSizeMultiplier={1.2}
            accessibilityLabel={`${accessibilityLabel} in ${spoken}`}
          />
        ) : (
          <Pressable onPress={startTyping} accessible={false} hitSlop={SPACE.s}>
            {/* The current value, invisible, sets the width so the number sits
                centred and right against its unit. The live number is as wide
                as the widest value and grows leftwards, so it never clips
                mid-scrub (e.g. 99.9 to 100.0). */}
            <Text style={[styles.number, styles.sizer]} maxFontSizeMultiplier={1.2} aria-hidden>
              {shown.toFixed(decimals)}
            </Text>
            <Text
              style={[styles.number, styles.sizer, styles.measure]}
              maxFontSizeMultiplier={1.2}
              aria-hidden
              onLayout={(e) => setWidestWidth(e.nativeEvent.layout.width)}
            >
              {widest}
            </Text>
            <AnimatedTextInput
              editable={false}
              pointerEvents="none"
              style={[styles.number, styles.live, widestWidth > 0 && { width: widestWidth }]}
              animatedProps={numberProps}
              defaultValue={shown.toFixed(decimals)}
              maxFontSizeMultiplier={1.2}
              importantForAccessibility="no"
              accessibilityElementsHidden
            />
          </Pressable>
        )}
        <Text style={styles.unit}>{unitLabel}</Text>
      </View>
      <Text style={styles.hint}>{message ?? 'Slide the ruler, or tap the number to type it.'}</Text>

      <View
        style={styles.ruler}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ min: 0, max: count, now: indexOf(shown), text: `${shown} ${spoken}` }}
        accessibilityActions={[
          { name: 'increment' },
          { name: 'decrement' },
          { name: 'activate', label: 'Type a value' },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'activate') startTyping();
          else nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1);
        }}
      >
        {width > 0 && (
          <Animated.FlatList
            ref={listRef as never}
            horizontal
            data={groups}
            keyExtractor={(g) => String(g)}
            renderItem={({ item }) => (
              <TickGroup group={item} min={min} step={step} count={count} unit={unit} styles={styles} />
            )}
            getItemLayout={(_, index) => ({ length: GROUP, offset: GROUP * index, index })}
            initialNumToRender={Math.ceil(width / GROUP) + 2}
            windowSize={5}
            showsHorizontalScrollIndicator={false}
            snapToInterval={TICK}
            decelerationRate="fast"
            onScroll={scrollHandler}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingHorizontal: pad }}
            // Render the ticks around the value on first open (the effect
            // above then scrolls to the exact tick).
            initialScrollIndex={Math.floor(indexOf(shown) / TICKS_PER_GROUP)}
            // initialScrollIndex lands on the block's first tick; once the
            // list has laid out, move to the exact tick.
            onLayout={() =>
              requestAnimationFrame(() =>
                listRef.current?.scrollToOffset({ offset: indexOf(shown) * TICK, animated: false }),
              )
            }
            importantForAccessibility="no-hide-descendants"
          />
        )}
        <View pointerEvents="none" style={styles.needle} />
      </View>
    </View>
  );
}

function makeStyles(colors: ThemeColors, size: 'hero' | 'heading' = 'hero') {
  return StyleSheet.create({
    wrap: { gap: SPACE.m },
    numberRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: SPACE.s },
    number: {
      fontFamily: FONTS.displayExtraBold,
      fontSize: TYPE[size],
      letterSpacing: size === 'hero' ? -2 : -0.8,
      fontVariant: ['tabular-nums'],
      color: colors.ink,
      padding: 0,
      textAlign: 'center',
    },
    sizer: { opacity: 0 },
    live: { position: 'absolute', top: 0, right: 0, bottom: 0, textAlign: 'right' },
    measure: { position: 'absolute' },
    numberEditing: {
      textAlign: 'right',
      borderBottomWidth: 2,
      borderBottomColor: colors.solid,
    },
    unit: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.body, color: colors.inkMuted },
    hint: { fontFamily: FONTS.bodyRegular, fontSize: TYPE.small, color: colors.inkMuted, textAlign: 'center' },
    ruler: {
      height: SPACE.xl * 3,
      borderRadius: RADIUS.card,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
      overflow: 'hidden',
      justifyContent: 'center',
    },
    group: { flexDirection: 'row', width: GROUP, height: SPACE.xl * 3 },
    slot: { width: TICK, alignItems: 'center', paddingTop: SPACE.m },
    tick: { width: 1.5, height: SPACE.m, borderRadius: 1, backgroundColor: colors.track },
    tickMid: { height: SPACE.l, backgroundColor: colors.inkMuted },
    tickMajor: { height: SPACE.xl, width: 2, backgroundColor: colors.ink },
    tickLabel: {
      position: 'absolute',
      top: SPACE.xl + SPACE.m + SPACE.xs,
      width: SPACE.xl * 2,
      textAlign: 'center',
      fontFamily: FONTS.bodySemiBold,
      fontSize: TYPE.small,
      color: colors.inkMuted,
    },
    needle: {
      position: 'absolute',
      left: '50%',
      marginLeft: -1.5,
      top: SPACE.s,
      width: 3,
      height: SPACE.xl + SPACE.s,
      borderRadius: 2,
      backgroundColor: colors.solid,
    },
  });
}
