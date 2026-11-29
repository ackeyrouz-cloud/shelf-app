import React from 'react';
import { Text } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { FONTS } from '../theme/fonts';
import { TYPE } from '../theme/layout';
import type { UnitSystem } from '../lib/bodyUnits';
import { SegmentedToggle } from './SegmentedToggle';

interface Props {
  unit: UnitSystem;
  onChange: (unit: UnitSystem) => void;
  /** 'weight' shows kg | lb, 'height' shows cm | ft + in. */
  kind: 'weight' | 'height';
  error?: string;
}

// The app's one unit switch for body stats: it changes profiles.unit_system,
// so Profile, Settings, water and onboarding all follow.
export function BodyUnitToggle({ unit, onChange, kind, error }: Props) {
  const { colors } = useTheme();
  const options =
    kind === 'weight'
      ? [
          { value: 'metric' as const, label: 'kg', a11yLabel: 'Kilograms' },
          { value: 'imperial' as const, label: 'lb', a11yLabel: 'Pounds' },
        ]
      : [
          { value: 'metric' as const, label: 'cm', a11yLabel: 'Centimetres' },
          { value: 'imperial' as const, label: 'ft + in', a11yLabel: 'Feet and inches' },
        ];
  return (
    <>
      <SegmentedToggle options={options} value={unit} onChange={onChange} accessibilityLabel="Units" />
      {!!error && (
        <Text
          style={{ fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted, textAlign: 'center' }}
        >
          {error}
        </Text>
      )}
    </>
  );
}
