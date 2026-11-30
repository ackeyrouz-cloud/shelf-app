import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useCommonStyles, useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, SPACE, TYPE } from '../../theme/layout';
import { BottomSheet } from '../BottomSheet';
import { InkButton } from '../InkButton';
import { SpringPressable } from '../SpringPressable';

interface Props {
  visible: boolean;
  busy: boolean;
  quickAdds: { label: string; ml: number }[];
  unitLabel: string;
  canReset: boolean;
  onClose: () => void;
  onQuickAdd: (ml: number) => void;
  /** The amount typed by the user, in their own unit. */
  onCustomAdd: (amount: number) => void;
  onReset: () => void;
}

export function WaterSheet({
  visible,
  busy,
  quickAdds,
  unitLabel,
  canReset,
  onClose,
  onQuickAdd,
  onCustomAdd,
  onReset,
}: Props) {
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [text, setText] = useState('');
  const amount = parseFloat(text);
  const valid = Number.isFinite(amount) && amount > 0;

  const submit = () => {
    if (!valid || busy) return;
    setText('');
    onCustomAdd(amount);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={styles.title} accessibilityRole="header">
        Add water
      </Text>
      <View style={styles.quickRow}>
        {quickAdds.map((option) => (
          <InkButton
            key={option.label}
            label={option.label}
            icon="plus"
            tone="soft"
            disabled={busy}
            onPress={() => onQuickAdd(option.ml)}
          />
        ))}
      </View>
      <View style={styles.customRow}>
        <TextInput
          style={[common.input, styles.input]}
          placeholder={`Custom (${unitLabel})`}
          placeholderTextColor={colors.inkMuted}
          keyboardType="decimal-pad"
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          returnKeyType="done"
          accessibilityLabel={`Custom water amount in ${unitLabel}`}
        />
        <InkButton label="Add" disabled={!valid || busy} onPress={submit} accessibilityLabel="Add custom amount" />
      </View>
      {canReset && (
        <SpringPressable
          onPress={onReset}
          disabled={busy}
          haptic={null}
          style={styles.reset}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Reset today's water"
          onAccessibilityTap={busy ? undefined : onReset}
        >
          <Text style={styles.resetText}>Reset today</Text>
        </SpringPressable>
      )}
    </BottomSheet>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.s, marginTop: SPACE.m },
    customRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s, marginTop: SPACE.m },
    input: { fontSize: TYPE.body },
    reset: { alignSelf: 'center', minHeight: HIT, justifyContent: 'center', marginTop: SPACE.s },
    resetText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.inkSecondary },
  });
}
