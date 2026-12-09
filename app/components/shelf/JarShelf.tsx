import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Canvas, Circle, Group, Oval, Rect, RoundedRect, BlurMask, rrect, rect } from '@shopify/react-native-skia';
import {
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { JAR, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { DURATION, SPRING } from '../../theme/motion';
import { MAX_BANDS, type Jar, type Unlock } from '../../lib/shelf';
import { BAND_H, Band, JAR_H, bandRect, drawJar, type Frame } from './jarArt';

interface Props {
  jars: Jar[];
  total: number;
  unlocked: Unlock[];
  next: Unlock | null;
  today: string;
}

// Layout geometry comes from the JAR and SPACE tokens. The small offsets
// inside drawJar/drawUnlock (highlight positions, tin and pot sizes) are
// illustration detail, kept next to the drawing on purpose.
const PLANK = SPACE.s + SPACE.xs; // 12: board + front lip
const ROW_H = JAR_H + PLANK + SPACE.m; // one jar row incl. spacing
const LEDGE_H = SPACE.xl + SPACE.m + PLANK + SPACE.m; // display ledge for earned objects
const ROW_W = JAR.perRow * JAR.w + (JAR.perRow - 1) * JAR.gap;
const OAK_DAYS = 100;
// Earned objects that sit on the ledge (the oak shelf is the planks themselves).
const LEDGE_ITEMS = [7, 30, 365];

// "The shelf that fills": a glass jar per kitchen day, a band per meal (up to
// four), and earned objects on a ledge above. One Skia canvas; the scene is
// static, so nothing redraws at rest. Only today's newest band and a newly
// earned object move, once. Everything comes from meal logs; nothing writes.
export function JarShelf({ jars, total, unlocked, next, today }: Props) {
  const { colors } = useTheme();
  const { userId } = useAuth();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reducedMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  const ledgeItems = unlocked.filter((u) => LEDGE_ITEMS.includes(u.days));
  const oak = total >= OAK_DAYS;
  const rows: Jar[][] = [];
  for (let i = 0; i < jars.length; i += JAR.perRow) rows.push(jars.slice(i, i + JAR.perRow));
  if (rows.length === 0) rows.push([]);
  const ledgeH = ledgeItems.length > 0 ? LEDGE_H : 0;
  const height = ledgeH + rows.length * ROW_H;
  const left = Math.max(0, (width - ROW_W) / 2);

  // Today's newest band rises once when it's added while you're here (or on
  // the first look after logging elsewhere), with one light haptic; never on
  // the first load. Reduce Motion: it's simply there.
  const todayBands = jars.find((j) => j.day === today)?.bands ?? 0;
  const seen = useRef<number | null>(null);
  const band = useSharedValue(1);
  // Layout effect: the band is hidden before the frame that first draws it,
  // so it never flashes in full and then rises.
  useLayoutEffect(() => {
    if (seen.current != null && todayBands > seen.current) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (!reducedMotion) {
        band.value = 0;
        band.value = withTiming(1, { duration: DURATION.enter });
      }
    }
    seen.current = todayBands;
  }, [todayBands, reducedMotion, band]);

  // A newly earned object drops onto the ledge once, ever (per account):
  // one bounce and one success haptic. Reduce Motion: a short fade.
  const [arriving, setArriving] = useState<number | null>(null);
  const drop = useSharedValue(0);
  const fade = useSharedValue(1);
  const newest = ledgeItems.length ? ledgeItems[ledgeItems.length - 1].days : null;
  useEffect(() => {
    if (newest == null || !userId) return;
    let live = true;
    const key = `shelf.unlockSeen.${userId}.${newest}`;
    AsyncStorage.getItem(key)
      .then((v) => {
        if (!live || v) return;
        AsyncStorage.setItem(key, '1').catch(() => {});
        // Earned before this version tracked arrivals (total already past
        // it): recorded quietly, so an old item never "arrives" again.
        if (total > newest) return;
        setArriving(newest);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        if (reducedMotion) {
          fade.value = 0;
          fade.value = withTiming(1, { duration: DURATION.fast });
        } else {
          drop.value = -SPACE.l;
          drop.value = withSpring(0, SPRING.arrive);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [newest, userId, reducedMotion, drop, fade, total]);

  // The static scene: rebuilt only when the data, theme or width change.
  const scene = useMemo(() => {
    if (!width) return null;
    const nodes: ReactElement[] = [];
    const front: ReactElement[] = [];
    let k = 0;
    const plank = (y: number) => {
      nodes.push(
        <Rect key={k++} x={0} y={y} width={width} height={SPACE.s} color={oak ? colors.oak : colors.plank} />,
        <Rect
          key={k++}
          x={0}
          y={y + SPACE.s}
          width={width}
          height={SPACE.xs}
          color={oak ? colors.oakEdge : colors.plankEdge}
        />,
      );
    };
    if (ledgeH) plank(ledgeH - PLANK - SPACE.m);
    rows.forEach((row, r) => {
      const base = ledgeH + r * ROW_H + JAR_H; // plank top
      row.forEach((jar, i) => {
        const x = left + i * (JAR.w + JAR.gap);
        // Today's top band is drawn separately so it can rise in.
        const staticBands = jar.day === today ? jar.bands - 1 : jar.bands;
        const [back, glass] = drawJar(`j${jar.day}`, x, base, staticBands, colors);
        nodes.push(back);
        front.push(glass);
      });
      plank(base);
    });
    return { back: nodes, front };
    // rows/ledgeH/left derive from these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jars, today, colors, width, oak, ledgeItems.length]);

  // Position of today's newest band, if today has a jar.
  const todayIndex = jars.findIndex((j) => j.day === today);
  const todayX = left + (todayIndex % JAR.perRow) * (JAR.w + JAR.gap);
  const todayBase = ledgeH + Math.floor(todayIndex / JAR.perRow) * ROW_H + JAR_H;
  const todayBand = todayIndex >= 0 && todayBands > 0 && width ? bandRect(todayX, todayBase, todayBands - 1) : null;
  // The rising band stays inside its jar, never over the plank.
  const todayBody = rrect(rect(todayX, todayBase - JAR.h, JAR.w, JAR.h), SPACE.s, SPACE.s);

  const earned = unlocked.map((u) => u.item).join(', ');
  const summary = `${total} kitchen day${total === 1 ? '' : 's'}`;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>Your shelf</Text>
        <Text style={styles.meta}>{summary}</Text>
      </View>

      <View
        onLayout={onLayout}
        accessible
        accessibilityLabel={
          `${summary}. One jar for each day you logged, filled by that day's meals.` +
          (unlocked.length
            ? ` On your shelf: ${unlocked.map((u) => `${u.item}, earned at ${u.days} kitchen days`).join('; ')}.`
            : '')
        }
      >
        {width > 0 && (
          <Canvas style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {ledgeItems.map((u, i) => {
              const x = left + i * (SPACE.xl * 2);
              const base = ledgeH - PLANK - SPACE.m;
              const art = drawUnlock(u.days, x, base, colors);
              return u.days === arriving ? (
                <ArrivingGroup key={u.days} drop={drop} fade={fade}>
                  {art}
                </ArrivingGroup>
              ) : (
                <Group key={u.days}>{art}</Group>
              );
            })}
            {scene?.back}
            {todayBand && (
              <Group clip={todayBody}>
                <RisingBand frame={todayBand} progress={band} colors={colors} />
              </Group>
            )}
            {scene?.front}
          </Canvas>
        )}
      </View>

      {!!earned && <Text style={styles.meta}>On your shelf: {earned}</Text>}
      {/* Information only: what comes next, never a countdown or an empty slot. */}
      {next && (
        <Text style={styles.meta}>
          Next: {next.item} at {next.days} kitchen days
        </Text>
      )}
      <Text style={styles.meta}>
        {total === 0
          ? 'Log a meal and its jar appears here.'
          : total > jars.length
            ? `Your last ${jars.length} kitchen days: a jar for each, a band for each meal, up to ${MAX_BANDS}.`
            : `One jar for each day you log, a band for each meal, up to ${MAX_BANDS}.`}
      </Text>
    </View>
  );
}

/** Earned objects on the ledge, standing on the plank at `base`. */
function drawUnlock(days: number, x: number, base: number, colors: ThemeColors) {
  const shadow = (w: number) => (
    <Oval x={x + 2} y={base - 2} width={w - 4} height={SPACE.xs} color={colors.jarContactShadow}>
      <BlurMask blur={2} style="normal" />
    </Oval>
  );
  if (days === 7) {
    // Spice rack: an oak frame holding three small tins.
    const w = SPACE.xl + SPACE.m;
    return (
      <Group>
        {shadow(w)}
        <Rect x={x} y={base - SPACE.xl} width={SPACE.xs} height={SPACE.xl} color={colors.oak} />
        <Rect x={x + w - SPACE.xs} y={base - SPACE.xl} width={SPACE.xs} height={SPACE.xl} color={colors.oak} />
        <Rect x={x} y={base - SPACE.xs} width={w} height={SPACE.xs} color={colors.oakEdge} />
        <Rect x={x} y={base - SPACE.l} width={w} height={2} color={colors.oak} />
        {[0, 1, 2].map((i) => {
          const tx = x + 7 + i * 12;
          return (
            <Group key={i}>
              <RoundedRect
                x={tx}
                y={base - SPACE.xs - 12}
                width={SPACE.s}
                height={12}
                r={1.5}
                color={colors.jarGlass}
              />
              <RoundedRect
                x={tx}
                y={base - SPACE.xs - 12}
                width={SPACE.s}
                height={12}
                r={1.5}
                color={colors.jarWall}
                style="stroke"
                strokeWidth={1}
              />
              <Rect x={tx} y={base - SPACE.xs - 15} width={SPACE.s} height={3} color={colors.jarLid} />
              <Rect x={tx + 1.5} y={base - SPACE.xs - 10} width={1.5} height={6} color={colors.jarSpecular} />
            </Group>
          );
        })}
      </Group>
    );
  }
  if (days === 30) {
    // Copper pot: a squat body, darker base band, a side handle, one highlight.
    const w = SPACE.xl + SPACE.s;
    const h = 28;
    return (
      <Group>
        {shadow(w)}
        <RoundedRect x={x + w - 2} y={base - h + 6} width={10} height={4} r={2} color={colors.copperShade} />
        <RoundedRect x={x} y={base - h} width={w} height={h} r={SPACE.s} color={colors.copper} />
        <Rect x={x + 2} y={base - 6} width={w - 4} height={4} color={colors.copperShade} />
        <RoundedRect x={x - 2} y={base - h} width={w + 4} height={3} r={1.5} color={colors.copperShade} />
        <RoundedRect x={x + 5} y={base - h + 6} width={3} height={14} r={1.5} color={colors.jarSpecular} />
      </Group>
    );
  }
  // Herb garden: three terracotta pots with leaves.
  return (
    <Group>
      {[0, 1, 2].map((i) => {
        const px = x + i * 20;
        return (
          <Group key={i}>
            <Oval x={px + 1} y={base - 2} width={14} height={SPACE.xs} color={colors.jarContactShadow}>
              <BlurMask blur={2} style="normal" />
            </Oval>
            <Circle cx={px + 5} cy={base - 20} r={4} color={colors.herbLeaf} />
            <Circle cx={px + 11} cy={base - 21} r={4} color={colors.herbLeaf} />
            <Circle cx={px + 8} cy={base - 25} r={4} color={colors.herbLeaf} />
            <RoundedRect x={px} y={base - 16} width={16} height={16} r={3} color={colors.terracotta} />
            <Rect x={px - 1} y={base - 16} width={18} height={3} color={colors.copperShade} />
            <Rect x={px + 3} y={base - 12} width={2} height={8} color={colors.jarSpecular} />
          </Group>
        );
      })}
    </Group>
  );
}

function ArrivingGroup({
  drop,
  fade,
  children,
}: {
  drop: SharedValue<number>;
  fade: SharedValue<number>;
  children: ReactElement;
}) {
  const transform = useDerivedValue(() => [{ translateY: drop.value }]);
  return (
    <Group transform={transform} opacity={fade}>
      {children}
    </Group>
  );
}

function RisingBand({ frame, progress, colors }: { frame: Frame; progress: SharedValue<number>; colors: ThemeColors }) {
  const transform = useDerivedValue(() => [{ translateY: (1 - progress.value) * BAND_H }]);
  return (
    <Group transform={transform} opacity={progress}>
      <Band f={frame} colors={colors} />
    </Group>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      gap: SPACE.s,
      padding: SPACE.m,
      marginBottom: SPACE.m,
      borderRadius: RADIUS.card,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    title: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
    meta: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
  });
}
