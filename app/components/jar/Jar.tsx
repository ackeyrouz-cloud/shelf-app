import { memo } from 'react';
import {
  BlurMask,
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Oval,
  Path,
  RadialGradient,
  Rect,
  RoundedRect,
  rect,
  rrect,
  vec,
} from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import type { ThemeColors } from '../../theme/colors';
import type { JarMood } from '../../lib/jarMood';

// Jar, the mascot, drawn in Skia on a 120 × 160 grid (the design board's
// Jar component, ported), with a soft glow, a sheen on each band and a
// blurred contact shadow for depth. Static except for five shared values the parent
// animates on the UI thread: the newest layer rising, the lid popping off,
// a splash, a tilt and a squash. Nothing redraws at rest.

// top: room above the lid (accessories will need more; grow it then).
export const JAR_VIEW = { w: 120, h: 160, top: 10 } as const;

const BODY = rrect(rect(14, 40, 92, 98), 24, 24);
/** The glass body's centre and size in view units, for things drawn around the jar. */
export const JAR_BODY = { cx: 14 + 92 / 2, cy: JAR_VIEW.top + 40 + 98 / 2, w: 92, h: 98 } as const;
const INNER = rrect(rect(16, 42, 88, 94), 22, 22);
const LAYERS = [
  { y: 108, h: 32 },
  { y: 82, h: 26 },
  { y: 56, h: 26 },
] as const;
// A gentle meniscus: each band's top dips this much at the centre and rises
// as much at the walls. A band's bottom follows the same curve, so the bands
// meet without gaps.
const CURVE = 1.5;
const band = (y: number, h: number) =>
  `M10 ${y - CURVE} Q60 ${y + CURVE} 110 ${y - CURVE} L110 ${y + h - CURVE} Q60 ${y + h + CURVE} 10 ${y + h - CURVE} Z`;
const surface = (y: number) => `M10 ${y + 1 - CURVE} Q60 ${y + 1 + CURVE} 110 ${y + 1 - CURVE}`;
const BANDS = LAYERS.map((l) => ({ ...l, path: band(l.y, l.h), surface: surface(l.y) }));
// The warm glow behind the glass, centred on the body.
const GLOW = { cx: 60, cy: 89, r: 60 } as const;
const RISE = 26; // how far a new layer travels up into place
const PIVOT = { x: 60, y: 138 }; // the jar's base: tilt and squash happen here

export interface JarMotion {
  /** 0 → 1: the newest layer rising into place. */
  rise: SharedValue<number>;
  /** 0 = lid in place, 1 = popped off and gone. */
  pop: SharedValue<number>;
  /** 0 → 1 → 0: droplets over the rim. */
  splash: SharedValue<number>;
  /** Degrees, for the tap wiggle. */
  tilt: SharedValue<number>;
  /** 1 = rest; > 1 taller, < 1 squashed. */
  squash: SharedValue<number>;
}

interface Props {
  size: number;
  layers: number;
  /** The lid is drawn; its pop animation is driven by motion.pop. */
  lidOn: boolean;
  mood: JarMood;
  /** Hide rewards: a plain glass jar, no face, no lid. */
  plain: boolean;
  colors: ThemeColors;
  motion: JarMotion;
}

export const Jar = memo(function Jar({ size, layers, lidOn, mood, plain, colors, motion }: Props) {
  const scale = size / JAR_VIEW.w;
  const pose = useDerivedValue(() => {
    const s = motion.squash.value;
    return [
      { translateX: PIVOT.x },
      { translateY: PIVOT.y },
      { rotate: (motion.tilt.value * Math.PI) / 180 },
      { scaleX: 1 / s },
      { scaleY: s },
      { translateX: -PIVOT.x },
      { translateY: -PIVOT.y },
    ];
  });
  // Clamped: the spring overshoots past 1, which would lift the layer off the one below.
  const rising = useDerivedValue(() => [{ translateY: Math.max(0, 1 - motion.rise.value) * RISE }]);
  const lidMove = useDerivedValue(() => {
    const p = motion.pop.value;
    return [{ translateX: -26 * p }, { translateY: -36 * p }, { rotate: -0.5 * p }];
  });
  const lidOpacity = useDerivedValue(() => 1 - motion.pop.value);
  const splashMove = useDerivedValue(() => [{ translateY: -10 * motion.splash.value }]);

  const face = !plain;
  const showLid = lidOn && !plain;
  // Over glass in dark mode the face is cream; over liquid it is ink.
  const eye = layers >= 3 ? colors.jarFaceOnLiquid : colors.jarFaceOnGlass;
  const mouth = layers >= 2 ? colors.jarFaceOnLiquid : colors.jarFaceOnGlass;
  // Catchlights only on ink eyes: a dark dot on cream eyes reads as googly pupils.
  const glint = eye === colors.jarFaceOnLiquid ? colors.jarGlint : null;
  const blush = layers >= 2 ? colors.jarBlushOnLiquid : colors.jarBlush;
  const happyEyes = mood === 'proud' || mood === 'giggle';
  const closedEyes = mood === 'sleepy';
  const blinking = mood === 'blink';
  const layerColors = [colors.jarLayer1, colors.jarLayer2, colors.jarLayer3];

  return (
    <Canvas
      style={{ width: size, height: (JAR_VIEW.h * size) / JAR_VIEW.w }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Group transform={[{ scale }]}>
        <Group transform={[{ translateY: JAR_VIEW.top }]}>
          {!plain && (
            // Static, a touch warmer as the jar fills. Nothing animates at rest.
            <Circle cx={GLOW.cx} cy={GLOW.cy} r={GLOW.r} opacity={0.7 + 0.1 * layers}>
              <RadialGradient
                c={vec(GLOW.cx, GLOW.cy)}
                r={GLOW.r}
                colors={[colors.glowInner, colors.glowMid, colors.glowOuter]}
                positions={[0, 0.55, 1]}
              />
            </Circle>
          )}
          <Oval x={20} y={137} width={80} height={8} color={colors.jarContactShadow}>
            <BlurMask blur={2.5} style="normal" />
          </Oval>
          <Group transform={pose}>
            <RoundedRect rect={BODY} color={colors.jarGlass} />
            <Group clip={INNER}>
              {BANDS.slice(0, layers).map((l, i) => {
                const newest = i === layers - 1;
                return (
                  <Group key={i} transform={newest ? rising : undefined}>
                    <Path path={l.path} color={layerColors[i]} />
                    <Path path={l.path}>
                      <LinearGradient
                        start={vec(0, l.y - CURVE)}
                        end={vec(0, l.y + l.h * 0.7)}
                        colors={[colors.jarSheen, colors.jarSheenClear]}
                      />
                    </Path>
                    <Path path={l.surface} style="stroke" strokeWidth={2} color={colors.jarLayerGloss} />
                  </Group>
                );
              })}
              <RoundedRect rect={INNER} color={colors.jarInnerShade} style="stroke" strokeWidth={3} />
            </Group>
            <RoundedRect rect={BODY} color={colors.jarWall} style="stroke" strokeWidth={3} />
            <RoundedRect x={28} y={30} width={64} height={12} r={4} color={colors.jarGlass} />
            <RoundedRect
              x={28}
              y={30}
              width={64}
              height={12}
              r={4}
              color={colors.jarWall}
              style="stroke"
              strokeWidth={2.5}
            />

            {face && (
              <Group transform={splashMove} opacity={motion.splash}>
                <Circle cx={40} cy={24} r={3.5} color={colors.jarLayer2} />
                <Circle cx={80} cy={24} r={3} color={colors.jarLayer2} />
                <Circle cx={50} cy={14} r={2.5} color={colors.jarLayer3} />
                <Circle cx={72} cy={14} r={2.5} color={colors.jarLayer1} />
              </Group>
            )}

            {showLid && (
              <Group transform={lidMove} origin={{ x: 24, y: 18 }} opacity={lidOpacity}>
                <RoundedRect x={22} y={16} width={76} height={18} r={6} color={colors.jarLid} />
                <Rect x={22} y={29} width={76} height={5} color={colors.jarLidShade} />
                <RoundedRect x={30} y={20} width={22} height={3} r={1.5} color={colors.jarLayerGloss} />
              </Group>
            )}

            <RoundedRect x={24} y={54} width={6} height={56} r={3} color={colors.jarHighlight} />
            <Circle cx={27} cy={118} r={2.5} color={colors.jarHighlight} />

            {face && (
              <Group>
                {!closedEyes && (
                  <Group>
                    <Oval x={30} y={84.5} width={12} height={7} color={blush} />
                    <Oval x={78} y={84.5} width={12} height={7} color={blush} />
                  </Group>
                )}
                {happyEyes ? (
                  <Group>
                    <Path path="M39 76 Q45 68 51 76" style="stroke" strokeWidth={3.5} strokeCap="round" color={eye} />
                    <Path path="M69 76 Q75 68 81 76" style="stroke" strokeWidth={3.5} strokeCap="round" color={eye} />
                  </Group>
                ) : closedEyes ? (
                  <Group>
                    <Path path="M39 73 Q45 79 51 73" style="stroke" strokeWidth={3.5} strokeCap="round" color={eye} />
                    <Path path="M69 73 Q75 79 81 73" style="stroke" strokeWidth={3.5} strokeCap="round" color={eye} />
                  </Group>
                ) : blinking ? (
                  <Group>
                    <Path path="M39 74 L51 74" style="stroke" strokeWidth={3.5} strokeCap="round" color={eye} />
                    <Path path="M69 74 L81 74" style="stroke" strokeWidth={3.5} strokeCap="round" color={eye} />
                  </Group>
                ) : (
                  <Group>
                    <Circle cx={45} cy={74} r={5.5} color={eye} />
                    <Circle cx={75} cy={74} r={5.5} color={eye} />
                    {glint && <Circle cx={46.8} cy={72} r={1.7} color={glint} />}
                    {glint && <Circle cx={76.8} cy={72} r={1.7} color={glint} />}
                  </Group>
                )}
                {mood === 'hungry' ? (
                  <Oval x={55} y={86.5} width={10} height={9} color={mouth} />
                ) : happyEyes ? (
                  <Path path="M46 86 Q60 104 74 86 Z" color={mouth} />
                ) : closedEyes ? (
                  <Path path="M55 91 Q60 94 65 91" style="stroke" strokeWidth={3} strokeCap="round" color={mouth} />
                ) : (
                  <Path path="M50 88 Q60 98 70 88" style="stroke" strokeWidth={3.5} strokeCap="round" color={mouth} />
                )}
              </Group>
            )}
          </Group>
        </Group>
      </Group>
    </Canvas>
  );
});
