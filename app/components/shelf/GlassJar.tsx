import { useEffect } from 'react';
import { Canvas, Group } from '@shopify/react-native-skia';
import { useDerivedValue, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import type { ThemeColors } from '../../theme/colors';
import { JAR, SPACE } from '../../theme/layout';
import { SPRING } from '../../theme/motion';
import { MAX_BANDS } from '../../lib/shelf';
import { JAR_H, drawJar, drawLid } from './jarArt';

interface Props {
  bands: number;
  /** Jar colours: the theme's, or the always-dark hero set on dark cards. */
  palette: ThemeColors;
  /** 1 = shelf size (32 pt wide). */
  scale?: number;
  /** Drop the lid on once, on mount (the day-logged moment). */
  lidDrop?: boolean;
}

const PAD = SPACE.xs; // room for the contact shadow's blur
const LID_LIFT = SPACE.l;
/** Width of one GlassJar at scale 1, shadow room included. */
export const GLASS_JAR_WIDTH = JAR.w + 2 * PAD;

// One glass jar on its own canvas, the same art as the Shelf tab. Static
// unless lidDrop: then the lid lands once with one bounce; with Reduce
// Motion it is simply on. Decorative: callers label the content.
export function GlassJar({ bands, palette, scale = 1, lidDrop = false }: Props) {
  const reducedMotion = useReducedMotion();
  const lift = useSharedValue(lidDrop && !reducedMotion ? -LID_LIFT : 0);
  useEffect(() => {
    if (lidDrop && !reducedMotion) lift.value = withSpring(0, SPRING.arrive);
  }, [lidDrop, reducedMotion, lift]);
  const lidTransform = useDerivedValue(() => [{ translateY: lift.value }]);

  const w = JAR.w + 2 * PAD;
  const h = JAR_H + 2 * PAD + (lidDrop && !reducedMotion ? LID_LIFT : 0);
  const base = h - PAD - 1; // jar base, above the shadow
  const [back, front] = drawJar('jar', PAD, base, Math.min(MAX_BANDS, bands), palette, { lid: false });
  return (
    <Canvas
      style={{ width: w * scale, height: h * scale }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Group transform={[{ scale }]}>
        {back}
        {front}
        <Group transform={lidTransform}>{drawLid(PAD, base, palette)}</Group>
      </Group>
    </Canvas>
  );
}
