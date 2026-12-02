import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import Animated from 'react-native-reanimated';
import { useTransitionMs } from '../../hooks/useTransitionMs';
import { DURATION } from '../../theme/motion';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { formatCarbPercent, trainingCarbPercent } from '../../lib/targets';
import { INTENSITY_LEVELS, type Intensity } from '../../lib/trainingConstants';
import type { TrainingWeekMap } from '../../lib/trainingDay';
import { createTrainingType, describeTrainingTypeError } from '../../lib/trainingTypes';
import { BottomSheet } from '../BottomSheet';
import { InkButton } from '../InkButton';
import { IntensitySlider } from '../IntensitySlider';
import { SpringPressable } from '../SpringPressable';
import { TrainingTypeForm } from '../TrainingTypeForm';
import { WeekStrip } from '../WeekStrip';

export interface TrainingType {
  id: string;
  name: string;
  emoji: string;
  intensity?: Intensity | null;
}

interface Props {
  visible: boolean;
  userId: string;
  weekStart: Date;
  selectedDate: Date;
  todayKey: string;
  trainingMap: TrainingWeekMap;
  types: TrainingType[];
  selectedTypeId: string | null;
  selectedIntensity: Intensity;
  /** False until the shown week has loaded; editing is off until then. */
  ready: boolean;
  loadFailed: boolean;
  onRetry: () => void;
  onClose: () => void;
  onSelectDate: (date: Date) => void;
  onChangeWeek: (direction: number) => void;
  /** null clears the day. The whole row is passed so a brand-new type works. */
  onChangeType: (type: TrainingType | null) => void;
  onChangeIntensity: (intensity: Intensity) => void;
  onEditWeek: () => void;
  onBuildWithAI: () => void;
  onTypeCreated: (type: TrainingType) => void;
}

// Everything about a day's training, in a sheet over Profile: the week, the
// day's type and intensity, the full planner and the AI builder.
export function TrainingSheet({
  visible,
  userId,
  weekStart,
  selectedDate,
  todayKey,
  trainingMap,
  types,
  selectedTypeId,
  selectedIntensity,
  ready,
  loadFailed,
  onRetry,
  onClose,
  onSelectDate,
  onChangeWeek,
  onChangeType,
  onChangeIntensity,
  onEditWeek,
  onBuildWithAI,
  onTypeCreated,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const fade = useTransitionMs(DURATION.fast);
  const chipFade = useMemo(
    () => ({ transitionProperty: ['backgroundColor', 'opacity'], transitionDuration: fade }) as const,
    [fade],
  );
  const textFade = useMemo(() => ({ transitionProperty: 'color', transitionDuration: fade }) as const, [fade]);
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const selectedType = types.find((t) => t.id === selectedTypeId) ?? null;

  // Types already used this week come first. The order is set when the week
  // loads, not on every pick, so a chip never jumps away from the finger.
  const weekKey = weekStart.getTime();
  const orderedTypes = useMemo(() => {
    const used = new Set(Object.values(trainingMap).map((entry) => entry?.typeId));
    return [...types.filter((t) => used.has(t.id)), ...types.filter((t) => !used.has(t.id))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [types, weekKey, ready, visible]);

  const level = INTENSITY_LEVELS.find((l) => l.v === selectedIntensity)?.label ?? '';
  let effect = ready ? 'Not set' : 'Loading…';
  if (ready && selectedType) {
    effect = `${level} · carbs ${formatCarbPercent(trainingCarbPercent(selectedType, selectedIntensity))}`;
  }

  const close = () => {
    // Stay open while saving, so a failure is seen.
    if (creating) return;
    setCreatingOpen(false);
    setCreateError('');
    onClose();
  };

  const create = async (input: { name: string; emoji: string; intensity: Intensity }) => {
    setCreateError('');
    setCreating(true);
    const { data, error } = await createTrainingType({ userId, ...input });
    setCreating(false);
    if (error) {
      setCreateError(describeTrainingTypeError(error, input.name));
      return;
    }
    const created = data as TrainingType;
    onTypeCreated(created);
    setCreatingOpen(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onChangeType(created);
  };

  return (
    <BottomSheet visible={visible} onClose={close}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {creatingOpen ? 'New training type' : 'Training this week'}
        </Text>
        <SpringPressable
          onPress={creatingOpen ? () => setCreatingOpen(false) : onEditWeek}
          haptic={null}
          style={styles.headerAction}
          accessible
          accessibilityRole="button"
          accessibilityLabel={creatingOpen ? 'Back' : 'Edit week'}
          onAccessibilityTap={creatingOpen ? () => setCreatingOpen(false) : onEditWeek}
        >
          <Text style={styles.headerActionText}>{creatingOpen ? 'Back' : 'Edit week'}</Text>
        </SpringPressable>
      </View>

      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {creatingOpen ? (
          <TrainingTypeForm onSubmit={create} submitting={creating} error={createError} />
        ) : (
          <>
            <View style={styles.week}>
              <WeekStrip
                weekStart={weekStart}
                selectedDate={selectedDate}
                todayKey={todayKey}
                trainingMap={trainingMap}
                types={types}
                onSelectDate={onSelectDate}
                onChangeWeek={onChangeWeek}
              />
            </View>

            <Text style={styles.caption}>{selectedDate.toLocaleDateString(undefined, { weekday: 'long' })}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.typeScroll}
              contentContainerStyle={styles.typeRow}
            >
              {orderedTypes.map((type) => {
                const active = type.id === selectedTypeId;
                const press = () => onChangeType(active ? null : type);
                const off = !ready;
                return (
                  <SpringPressable
                    key={type.id}
                    onPress={press}
                    disabled={off}
                    style={[styles.type, active && styles.typeActive, off && styles.off, chipFade]}
                    accessible
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={type.name}
                    onAccessibilityTap={off ? undefined : press}
                  >
                    <Animated.Text style={[styles.typeText, active && styles.typeTextActive, textFade]}>
                      {type.name}
                    </Animated.Text>
                  </SpringPressable>
                );
              })}
              <SpringPressable
                onPress={() => setCreatingOpen(true)}
                disabled={!ready}
                haptic={null}
                style={[styles.type, styles.addType, !ready && styles.off]}
                accessible
                accessibilityRole="button"
                accessibilityLabel="New custom training type"
                onAccessibilityTap={ready ? () => setCreatingOpen(true) : undefined}
              >
                <Feather name="plus" size={TYPE.body} color={colors.ink} />
              </SpringPressable>
            </ScrollView>

            <View style={styles.intensityHead}>
              <Text style={styles.caption}>Intensity</Text>
              <Text style={styles.effect}>{effect}</Text>
            </View>
            <IntensitySlider
              value={selectedIntensity}
              onChange={onChangeIntensity}
              disabled={!ready || !selectedType}
            />
            {ready && !selectedType && <Text style={styles.hint}>Pick a type to set intensity.</Text>}
            {loadFailed && (
              <View style={styles.failed}>
                <Text style={styles.hint}>Couldn't load your training. Check your connection.</Text>
                <InkButton label="Try again" tone="soft" onPress={onRetry} />
              </View>
            )}

            <View style={styles.cta}>
              <InkButton label="Build my week with AI" icon="zap" size="large" onPress={onBuildWithAI} />
            </View>
          </>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: HIT },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    headerAction: { minHeight: HIT, justifyContent: 'center' },
    headerActionText: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.small, color: colors.ink },
    scroll: { flexGrow: 0, flexShrink: 1 },
    week: { marginTop: SPACE.m, marginBottom: SPACE.l },
    caption: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    typeScroll: { marginTop: SPACE.s },
    typeRow: { gap: SPACE.s },
    type: {
      minHeight: HIT,
      minWidth: HIT,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.chip,
    },
    typeActive: { backgroundColor: colors.solid },
    addType: { paddingHorizontal: 0 },
    off: { opacity: 0.4 },
    failed: { alignItems: 'center', gap: SPACE.s, marginTop: SPACE.s },
    typeText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink },
    typeTextActive: { color: colors.onSolid },
    intensityHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: SPACE.l,
      marginBottom: SPACE.s,
    },
    effect: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.small, color: colors.ink },
    hint: {
      fontFamily: FONTS.bodyRegular,
      fontSize: TYPE.small,
      color: colors.inkMuted,
      textAlign: 'center',
      marginTop: SPACE.s,
    },
    cta: { marginTop: SPACE.xl, marginBottom: SPACE.s },
  });
}
