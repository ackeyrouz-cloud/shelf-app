import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { BottomSheet } from './BottomSheet';
import { SpringPressable } from './SpringPressable';
import { TrainingTypeForm } from './TrainingTypeForm';

// The weekly editor's per-day picker: built-in presets, this user's own
// custom types, and "+ New type" inline (no navigating away to create
// one mid-pick) — plus "Rest / not planned" to clear the day. Picking
// anything closes the sheet itself with a haptic, so there's no separate
// confirm step.
export function TrainingTypePickerSheet({
  visible,
  onClose,
  types,
  dayLabel,
  onPick,
  onCreateType,
  creating,
  createError,
}) {
  const { colors } = useTheme();
  const [showCreate, setShowCreate] = useState(false);

  const builtIns = types.filter((t) => !t.user_id);
  const customs = types.filter((t) => !!t.user_id);

  const handlePick = (typeId) => {
    Haptics.selectionAsync();
    onPick(typeId);
    setShowCreate(false);
    onClose();
  };

  const handleCreate = async (payload) => {
    const newType = await onCreateType(payload);
    if (newType) {
      setShowCreate(false);
      handlePick(newType.id);
    }
  };

  const handleClose = () => {
    setShowCreate(false);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={handleClose}>
      <Text style={[styles.title, { color: colors.ink }]}>{dayLabel ? `What's ${dayLabel}?` : 'Choose a type'}</Text>
      <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
        <SpringPressable
          onPress={() => handlePick(null)}
          haptic={null}
          style={[styles.row, { backgroundColor: colors.surfaceAlt }]}
        >
          <Text style={styles.rowEmoji}>😌</Text>
          <Text style={[styles.rowLabel, { color: colors.ink }]}>Rest / not planned</Text>
        </SpringPressable>

        {builtIns.length > 0 && <Text style={[styles.sectionLabel, { color: colors.inkMuted }]}>PRESETS</Text>}
        {builtIns.map((type) => (
          <SpringPressable
            key={type.id}
            onPress={() => handlePick(type.id)}
            haptic={null}
            style={[styles.row, { backgroundColor: colors.surfaceSoft }]}
          >
            <Text style={styles.rowEmoji}>{type.emoji}</Text>
            <Text style={[styles.rowLabel, { color: colors.ink }]}>{type.name}</Text>
          </SpringPressable>
        ))}

        {customs.length > 0 && <Text style={[styles.sectionLabel, { color: colors.inkMuted }]}>MY TYPES</Text>}
        {customs.map((type) => (
          <SpringPressable
            key={type.id}
            onPress={() => handlePick(type.id)}
            haptic={null}
            style={[styles.row, { backgroundColor: colors.surfaceSoft }]}
          >
            <Text style={styles.rowEmoji}>{type.emoji}</Text>
            <Text style={[styles.rowLabel, { color: colors.ink }]}>{type.name}</Text>
          </SpringPressable>
        ))}

        {!showCreate ? (
          <SpringPressable
            onPress={() => setShowCreate(true)}
            haptic={null}
            style={[styles.row, styles.newRow, { borderColor: colors.hairline }]}
          >
            <Feather name="plus" size={16} color={colors.inkMuted} />
            <Text style={[styles.rowLabel, { color: colors.inkMuted }]}>New type</Text>
          </SpringPressable>
        ) : (
          <View style={{ marginTop: 10, marginBottom: 20 }}>
            <TrainingTypeForm onSubmit={handleCreate} submitting={creating} error={createError} />
          </View>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONTS.displayExtraBold, fontSize: 19, letterSpacing: -0.3, marginBottom: 12 },
  sectionLabel: { fontFamily: FONTS.bodyBold, fontSize: 10.5, letterSpacing: 0.8, marginTop: 14, marginBottom: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    borderRadius: 14,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  newRow: { borderWidth: 1.5, borderStyle: 'dashed', backgroundColor: 'transparent' },
  rowEmoji: { fontSize: 20 },
  rowLabel: { fontFamily: FONTS.bodyBold, fontSize: 14 },
});
