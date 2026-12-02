import React from 'react';
import Feather from '@expo/vector-icons/Feather';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// Shelf's one icon set: Feather, plus a few icons Feather doesn't have,
// drawn to match it (24 pt grid, 2 pt round stroke, no fill). Using a
// single set keeps every icon the same weight, and it means only Feather's
// small font ships (MaterialCommunityIcons alone was 1.3 MB of the bundle).

const CUSTOM = {
  dumbbell: (p: Paths) => (
    <>
      <Path d="M6 5v14M18 5v14M3 8v8M21 8v8M6 12h12" {...p} />
    </>
  ),
  flame: (p: Paths) => (
    <Path d="M12 3c.5 3 4 5 4 9a4 4 0 0 1-8 0c0-1.7.8-3 2-4 .2 1.5 1 2.5 2 2.5-.3-2.6-.8-4.6 0-7.5z" {...p} />
  ),
  scale: (p: Paths) => (
    <>
      <Rect x={3} y={4} width={18} height={16} rx={3} {...p} />
      <Path d="M8 11a4 4 0 0 1 8 0M12 11l1.5-2" {...p} />
    </>
  ),
  height: (p: Paths) => (
    <>
      <Rect x={8} y={2} width={8} height={20} rx={2} {...p} />
      <Path d="M8 6h3M8 10h4M8 14h3M8 18h4" {...p} />
    </>
  ),
  barcode: (p: Paths) => (
    <Path
      d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 8v8M12 8v8M16 8v8"
      {...p}
    />
  ),
  fridge: (p: Paths) => (
    <>
      <Rect x={5} y={2} width={14} height={20} rx={2} {...p} />
      <Path d="M5 10h14M9 5v2M9 13v3" {...p} />
    </>
  ),
  utensils: (p: Paths) => <Path d="M7 2v20M4 2v6a3 3 0 0 0 6 0V2M17 22V2c-2.5 1-4 4-4 7v4h4" {...p} />,
  male: (p: Paths) => (
    <>
      <Circle cx={10} cy={14} r={6} {...p} />
      <Path d="M14.5 9.5L21 3M15 3h6v6" {...p} />
    </>
  ),
  female: (p: Paths) => (
    <>
      <Circle cx={12} cy={9} r={6} {...p} />
      <Path d="M12 15v7M9 19h6" {...p} />
    </>
  ),
} as const;

type Paths = { stroke: string; strokeWidth: number; strokeLinecap: 'round'; strokeLinejoin: 'round'; fill: 'none' };
export type CustomIconName = keyof typeof CUSTOM;
export type IconName = CustomIconName | React.ComponentProps<typeof Feather>['name'];

interface Props {
  name: IconName;
  size?: number;
  color: string;
}

export function Icon({ name, size = 24, color }: Props) {
  const draw = CUSTOM[name as CustomIconName];
  if (!draw) return <Feather name={name as React.ComponentProps<typeof Feather>['name']} size={size} color={color} />;
  const paths: Paths = { stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {draw(paths)}
    </Svg>
  );
}
