import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, SPACE, TYPE } from '../../theme/layout';
import { formatWaterProgress } from '../../lib/waterFormat';
import { CelebrationBurst } from '../CelebrationBurst';
import { InkButton } from '../InkButton';
import { Skeleton } from '../Skeleton';
import { SpringPressable } from '../SpringPressable';

interface Props {
  loading: boolean;
  amountMl: number;
  targetMl: number;
  unitSystem: string;
  /** Today only: past days are read-only. */
  editable: boolean;
  busy: boolean;
  pulseKey: number;
  quickAdd: { label: string; ml: number };
  onQuickAdd: (ml: number) => void;
  onOpenOptions: () => void;
}

// Today's water: one tap adds the smallest amount; tapping the total opens
// the other amounts, a custom entry and reset.
export function WaterRow({
  loading,
  amountMl,
  targetMl,
  unitSystem,
  editable,
  busy,
  pulseKey,
  quickAdd,
  onQuickAdd,
  onOpenOptions,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { current, rest } = formatWaterProgress(amountMl, targetMl, unitSystem);

  return (
    <View style={styles.row}>
      <SpringPressable
        onPress={onOpenOptions}
        disabled={!editable || loading}
        style={styles.summary}
        accessible
        accessibilityRole={editable ? 'button' : 'text'}
        accessibilityLabel={`Water: ${current}${rest}`}
        accessibilityHint={editable ? 'Shows more water options' : undefined}
        onAccessibilityTap={editable && !loading ? onOpenOptions : undefined}
      >
        <View style={styles.head}>
          <CelebrationBurst pulseKey={pulseKey} color={colors.water}>
            <View style={styles.dot} />
          </CelebrationBurst>
          <Text style={styles.label}>Water</Text>
          {editable && <Feather name="chevron-right" size={TYPE.small} color={colors.inkMuted} />}
        </View>
        {loading ? (
          <Skeleton width={96} height={TYPE.body} />
        ) : (
          <Text style={styles.value}>
            {current}
            <Text style={styles.unit}>{rest}</Text>
          </Text>
        )}
      </SpringPressable>

      {editable && (
        <InkButton
          label={quickAdd.label}
          icon="plus"
          tone="raised"
          disabled={busy || loading}
          onPress={() => onQuickAdd(quickAdd.ml)}
          accessibilityLabel={`Add ${quickAdd.label} of water`}
        />
      )}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    summary: { minHeight: HIT, justifyContent: 'center', gap: SPACE.xs },
    head: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
    dot: { width: SPACE.s, height: SPACE.s, borderRadius: SPACE.xs, backgroundColor: colors.water },
    label: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    value: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    unit: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
  });
}
