import { BlurMask, Circle, Group, Oval, Rect, RoundedRect, rect, rrect } from '@shopify/react-native-skia';
import type { ThemeColors } from '../../theme/colors';
import { JAR, SPACE } from '../../theme/layout';
import { MAX_BANDS } from '../../lib/shelf';

// The glass jar, drawn with Skia, shared by the Shelf tab (JarShelf), the
// day-logged sheet and the recap (GlassJar). Layout geometry comes from the
// JAR and SPACE tokens; the small offsets inside are illustration detail.
export const BODY_TOP = JAR.lid + JAR.neck; // body starts under lid + neck
export const JAR_H = BODY_TOP + JAR.h; // 60: lid to base
export const BAND_GAP = 2;
export const BAND_H = (JAR.h - 2 * JAR.inset - (MAX_BANDS - 1) * BAND_GAP) / MAX_BANDS;

export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Band `i` (0 = bottom) of a jar whose base sits at `base`. */
export function bandRect(x: number, base: number, i: number): Frame {
  const bottom = base - JAR.inset - i * (BAND_H + BAND_GAP);
  return { x: x + JAR.inset, y: bottom - BAND_H, w: JAR.w - 2 * JAR.inset, h: BAND_H };
}

export function Band({ f, colors }: { f: Frame; colors: ThemeColors }) {
  return (
    <Group>
      <RoundedRect x={f.x} y={f.y} width={f.w} height={f.h} r={2} color={colors.primary} />
      <Rect x={f.x} y={f.y + f.h - 2} width={f.w} height={2} color={colors.jarBandShade} />
      <Rect x={f.x + 1} y={f.y} width={f.w - 2} height={1} color={colors.jarBandGloss} />
    </Group>
  );
}

/**
 * One glass jar as [back, front]: shadow, glass and bands behind; inner
 * shade, wall, lid and highlight in front, so today's rising band passes
 * behind the glass like the rest of the contents.
 */
export function drawJar(
  key: string,
  x: number,
  base: number,
  bands: number,
  colors: ThemeColors,
  { lid = true }: { lid?: boolean } = {},
) {
  const top = base - JAR.h;
  const body = rrect(rect(x, top, JAR.w, JAR.h), SPACE.s, SPACE.s);
  const back = (
    <Group key={`${key}-back`}>
      <Oval x={x + 2} y={base - 2} width={JAR.w - 4} height={SPACE.xs} color={colors.jarContactShadow}>
        <BlurMask blur={2} style="normal" />
      </Oval>
      <RoundedRect rect={body} color={colors.jarGlass} />
      {Array.from({ length: Math.max(0, bands) }, (_, i) => (
        <Band key={i} f={bandRect(x, base, i)} colors={colors} />
      ))}
    </Group>
  );
  const front = (
    <Group key={`${key}-front`}>
      <Group clip={body}>
        <RoundedRect
          x={x - 1}
          y={top - 1}
          width={JAR.w}
          height={JAR.h}
          r={SPACE.s}
          color={colors.jarInnerShade}
          style="stroke"
          strokeWidth={2}
        >
          <BlurMask blur={1.5} style="normal" />
        </RoundedRect>
      </Group>
      <RoundedRect rect={body} color={colors.jarWall} style="stroke" strokeWidth={1.5} />
      <Rect
        x={x + JAR.inset}
        y={top - JAR.neck}
        width={JAR.w - 2 * JAR.inset}
        height={JAR.neck}
        color={colors.jarGlass}
      />
      <Rect
        x={x + JAR.inset}
        y={top - JAR.neck}
        width={JAR.w - 2 * JAR.inset}
        height={JAR.neck}
        color={colors.jarWall}
        style="stroke"
        strokeWidth={1}
      />
      {lid && drawLid(x, base, colors)}
      <RoundedRect x={x + 5} y={top + 8} width={3} height={26} r={1.5} color={colors.jarSpecular} />
      <Circle cx={x + 6.5} cy={top + 38} r={1} color={colors.jarSpecular} />
    </Group>
  );
  return [back, front] as const;
}


/** The tin lid of a jar whose base sits at `base`. */
export function drawLid(x: number, base: number, colors: ThemeColors) {
  const top = base - JAR.h;
  return (
    <Group>
      <RoundedRect
        x={x + JAR.inset}
        y={top - JAR.neck - JAR.lid}
        width={JAR.w - 2 * JAR.inset}
        height={JAR.lid}
        r={2}
        color={colors.jarLid}
      />
      <Rect
        x={x + JAR.inset}
        y={top - JAR.neck - 2}
        width={JAR.w - 2 * JAR.inset}
        height={2}
        color={colors.jarLidShade}
      />
    </Group>
  );
}
