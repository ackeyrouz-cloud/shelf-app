import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedScrollHandler,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { SPACE, TYPE } from '../theme/layout';

const ITEM_HEIGHT = 56; // on the 8-pt grid
const VISIBLE_COUNT = 5;

function WheelItem({ label, index, scrollY, styles }) {
  const style = useAnimatedStyle(() => {
    const distance = (scrollY.value - index * ITEM_HEIGHT) / ITEM_HEIGHT;
    return {
      opacity: interpolate(distance, [-2, -1, 0, 1, 2], [0.2, 0.5, 1, 0.5, 0.2], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(distance, [-2, -1, 0, 1, 2], [0.8, 0.9, 1, 0.9, 0.8], Extrapolation.CLAMP) }],
    };
  });
  return (
    <View style={styles.item}>
      <Animated.Text style={[styles.itemText, style]} maxFontSizeMultiplier={1.3}>
        {label}
      </Animated.Text>
    </View>
  );
}

// Custom tactile scroll-wheel — snapping FlatList driven by Reanimated rather
// than a native picker component, so it can be styled to match Shelf's
// identity instead of inheriting OS chrome. Exposes an "adjustable"
// accessibility role with increment/decrement actions so it's still operable
// without a precise drag gesture (VoiceOver/TalkBack, switch control).
// Light ticks at most this often while scrolling; a firmer one on snap.
const TICK_MS = 40;
const tick = () => Haptics.selectionAsync();

/**
 * accentColor is accepted for older callers; the selection band is neutral.
 * @param {{
 *   value: number,
 *   onChange: (value: number) => void,
 *   min: number,
 *   max: number,
 *   step?: number,
 *   unit?: string,
 *   formatValue?: (value: number) => string,
 *   accentColor?: string,
 *   visibleCount?: number,
 *   size?: 'title' | 'heading',
 *   accessibilityLabel?: string,
 * }} props
 */
export function NumberWheelPicker({
  value,
  onChange,
  min,
  max,
  step = 1,
  unit,
  formatValue,
  accessibilityLabel,
  visibleCount = VISIBLE_COUNT,
  size = 'title',
}) {
  // 5 rows by default; 3 where a screen holds several pickers.
  const CONTAINER_HEIGHT = ITEM_HEIGHT * visibleCount;
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors, CONTAINER_HEIGHT, size), [colors, CONTAINER_HEIGHT, size]);
  const items = useMemo(() => {
    const out = [];
    for (let v = min; v <= max + 1e-6; v = Math.round((v + step) * 1000) / 1000) out.push(Math.round(v * 1000) / 1000);
    return out;
  }, [min, max, step]);

  const indexOf = (v) => {
    const idx = Math.round((v - min) / step);
    return Math.max(0, Math.min(items.length - 1, idx));
  };

  const listRef = useRef(null);
  const scrollY = useSharedValue(indexOf(value) * ITEM_HEIGHT);

  // Re-sync when the value changes from outside (a linked wheel, a unit
  // switch, VoiceOver): scroll there unless the wheel already shows it.
  const dragging = useSharedValue(false);
  useEffect(() => {
    const idx = indexOf(value);
    if (dragging.value || Math.round(scrollY.value / ITEM_HEIGHT) === idx) return;
    scrollY.value = idx * ITEM_HEIGHT;
    listRef.current?.scrollToOffset({ offset: idx * ITEM_HEIGHT, animated: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, min, max, step]);

  const lastIdx = useSharedValue(indexOf(value));
  const lastTick = useSharedValue(0);
  const scrollHandler = useAnimatedScrollHandler({
    onBeginDrag: () => {
      dragging.value = true;
    },
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
      const idx = Math.round(e.contentOffset.y / ITEM_HEIGHT);
      if (idx !== lastIdx.value) {
        lastIdx.value = idx;
        const now = Date.now();
        if (now - lastTick.value > TICK_MS) {
          lastTick.value = now;
          scheduleOnRN(tick);
        }
      }
    },
  });

  // Only a real drag commits. iOS also sends a scroll-end when a screen
  // leaves the window; committing then would save whatever the wheel shows
  // (once, the range minimum) without the user touching it.
  const commitFromOffset = (offsetY) => {
    if (!dragging.value) return;
    dragging.value = false;
    const idx = Math.max(0, Math.min(items.length - 1, Math.round(offsetY / ITEM_HEIGHT)));
    const next = items[idx];
    if (next !== value) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onChange(next);
    }
  };

  const step_ = (dir) => {
    const next = Math.max(min, Math.min(max, Math.round((value + dir * step) * 1000) / 1000));
    if (next !== value) {
      onChange(next);
      const idx = indexOf(next);
      listRef.current?.scrollToOffset({ offset: idx * ITEM_HEIGHT, animated: true });
    }
  };

  const display = (v) => (formatValue ? formatValue(v) : String(v));

  return (
    <View
      style={styles.wrap}
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel ?? (unit ? `${unit} picker` : 'Value picker')}
      // accessibilityValue.now/min/max must be integers — React Native's New
      // Architecture throws "Loss of precision during arithmetic conversion"
      // when a fractional number (e.g. a 0.5kg-step weight like 74.5) is
      // passed here (facebook/react-native#47635). Use the integer step
      // index instead and let `text` carry the exact decimal value.
      accessibilityValue={{
        min: 0,
        max: items.length - 1,
        now: indexOf(value),
        text: `${display(value)}${unit ? ` ${unit}` : ''}`,
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step_(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View
        pointerEvents="none"
        style={[styles.selectionWindow, { borderColor: colors.track, backgroundColor: colors.chip }]}
      />
      <Animated.FlatList
        ref={listRef}
        data={items}
        keyExtractor={(item) => String(item)}
        renderItem={({ item, index }) => (
          <WheelItem label={display(item)} index={index} scrollY={scrollY} styles={styles} />
        )}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => commitFromOffset(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={(e) => {
          // Any velocity still glides to a snap and fires momentum-end, so
          // only a dead-still release commits here.
          if ((e.nativeEvent.velocity?.y ?? 0) === 0) commitFromOffset(e.nativeEvent.contentOffset.y);
        }}
        contentContainerStyle={{ paddingVertical: (CONTAINER_HEIGHT - ITEM_HEIGHT) / 2 }}
        style={{ height: CONTAINER_HEIGHT }}
        importantForAccessibility="no-hide-descendants"
        getItemLayout={(_, index) => ({ length: ITEM_HEIGHT, offset: ITEM_HEIGHT * index, index })}
        // Open on the value itself (with its neighbours rendered), not at the minimum.
        initialScrollIndex={indexOf(value)}
      />
      {!!unit && <Text style={styles.unit}>{unit}</Text>}
    </View>
  );
}

function makeStyles(colors, CONTAINER_HEIGHT, size = 'title') {
  return StyleSheet.create({
    wrap: { height: CONTAINER_HEIGHT, alignItems: 'center', justifyContent: 'center' },
    selectionWindow: {
      position: 'absolute',
      top: (CONTAINER_HEIGHT - ITEM_HEIGHT) / 2,
      height: ITEM_HEIGHT,
      left: 0,
      right: 0,
      borderTopWidth: 1.5,
      borderBottomWidth: 1.5,
    },
    item: { height: ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
    itemText: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE[size], color: colors.ink },
    unit: {
      position: 'absolute',
      right: SPACE.l,
      top: '50%',
      marginTop: -SPACE.s,
      fontFamily: FONTS.bodySemiBold,
      fontSize: TYPE.small,
      color: colors.inkMuted,
    },
  });
}
