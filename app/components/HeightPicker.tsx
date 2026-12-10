import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { SPACE, TYPE } from '../theme/layout';
import { RANGES, clampHeightCm, cmToFtIn, formatHeight, ftInToCm, type UnitSystem } from '../lib/bodyUnits';
import { NumberWheelPicker } from './NumberWheelPicker';

interface Props {
  /** Canonical cm. */
  valueCm: number;
  unit: UnitSystem;
  onChange: (cm: number) => void;
  accentColor?: string;
  /** Wheel rows shown; 5 by default. */
  visibleCount?: number;
  /** Wheel number size; 'heading' where the screen has other pickers. */
  size?: 'title' | 'heading';
}

const FT = { min: cmToFtIn(RANGES.heightCm.min).ft, max: cmToFtIn(RANGES.heightCm.max).ft };

// cm: one wheel. ft + in: two linked wheels; turning either converts the
// pair to cm exactly (1 in = 2.54 cm) and keeps it inside the range. The
// stored cm only changes when a wheel is turned, never on a unit switch.
export function HeightPicker({ valueCm, unit, onChange, accentColor, visibleCount, size }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  // Both layouts end in one reading line (the other unit), so they are the
  // same height and switching units doesn't make the screen jump.
  const reading = (
    <Text style={styles.reading} accessibilityElementsHidden importantForAccessibility="no">
      {formatHeight(valueCm, unit === 'metric' ? 'imperial' : 'metric')}
    </Text>
  );

  if (unit === 'metric') {
    return (
      <View style={styles.pair}>
        <View style={styles.wheel}>
          <NumberWheelPicker
            visibleCount={visibleCount}
            size={size}
            value={Math.round(valueCm)}
            onChange={(cm: number) => onChange(cm)}
            min={RANGES.heightCm.min}
            max={RANGES.heightCm.max}
            step={1}
            unit="cm"
            accentColor={accentColor}
            accessibilityLabel="Height in centimetres"
          />
        </View>
        {reading}
      </View>
    );
  }

  const { ft, in: inches } = cmToFtIn(valueCm);
  const setFtIn = (nextFt: number, nextIn: number) => onChange(clampHeightCm(ftInToCm(nextFt, nextIn)));

  return (
    <View style={styles.pair}>
      <View style={styles.wheel}>
        <NumberWheelPicker
            visibleCount={visibleCount}
            size={size}
          value={ft}
          onChange={(v: number) => setFtIn(v, inches)}
          min={FT.min}
          max={FT.max}
          step={1}
          unit="ft"
          accentColor={accentColor}
          accessibilityLabel="Height, feet"
        />
      </View>
      <View style={styles.wheel}>
        <NumberWheelPicker
            visibleCount={visibleCount}
            size={size}
          value={inches}
          onChange={(v: number) => setFtIn(ft, v)}
          min={0}
          max={11}
          step={1}
          unit="in"
          accentColor={accentColor}
          accessibilityLabel="Height, inches"
        />
      </View>
      {reading}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    pair: { flexDirection: 'row', gap: SPACE.m, flexWrap: 'wrap', justifyContent: 'center' },
    wheel: { flex: 1, minWidth: 120 },
    reading: {
      width: '100%',
      textAlign: 'center',
      fontFamily: FONTS.bodySemiBold,
      fontSize: TYPE.small,
      color: colors.inkMuted,
    },
  });
}
