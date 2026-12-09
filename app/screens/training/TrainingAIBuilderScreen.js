import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  Image,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { KeyboardAvoider } from '../../components/KeyboardAvoider';
import * as ImagePicker from 'expo-image-picker';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { SpringPressable } from '../../components/SpringPressable';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Toast } from '../../components/Toast';
import { TrainingTypePickerSheet } from '../../components/TrainingTypePickerSheet';
import { useAuth } from '../../context/AuthContext';
import { parseTrainingPlan } from '../../lib/trainingPlanParse';
import {
  getTrainingTypes,
  createTrainingType,
  describeTrainingTypeError,
  INTENSITY_LEVELS,
} from '../../lib/trainingTypes';
import {
  trainingWeekStart,
  trainingWeekDates,
  setTrainingDayForDate,
  clearTrainingDayForDate,
  describeTrainingDayError,
} from '../../lib/trainingDay';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WEEKDAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const MAX_TEXT_LENGTH = 1000;
const INTENSITY_LABEL = Object.fromEntries(INTENSITY_LEVELS.map((l) => [l.v, l.label]));
const DAY_COUNT_OPTIONS = ['1', '2', '3', '4', '5', '6', '7'];

// "✨ Build with AI" — type a routine in your own words, attach a photo of
// a written program, or answer 3 short questions; Claude (via
// server/index.js's /parse-training-plan) turns it into a 7-day plan the
// user reviews and edits before anything is saved. Nothing touches the
// database until "Save my week" — a cancelled or abandoned session never
// creates an orphan custom type.
export function TrainingAIBuilderScreen({ navigation, route }) {
  const { userId } = useAuth();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const toastRef = useRef(null);

  const [mode, setMode] = useState('choose'); // choose | text | photo | guided | preview
  const [types, setTypes] = useState([]);
  useEffect(() => {
    getTrainingTypes().then(({ data }) => setTypes(data));
  }, []);

  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null); // { uri, base64 }
  const [days, setDays] = useState('4');
  const [kind, setKind] = useState('');
  const [sports, setSports] = useState('');

  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [notAPlan, setNotAPlan] = useState(false);

  const [previewWeek, setPreviewWeek] = useState(null); // 7 entries, each null or { typeId|null, pendingLabel?, pendingEmoji?, intensity, isNew }
  const [pickerDayIndex, setPickerDayIndex] = useState(null);
  const [pickerCreating, setPickerCreating] = useState(false);
  const [pickerCreateError, setPickerCreateError] = useState('');
  const [saving, setSaving] = useState(false);

  // Matches an AI-suggested label against an EXISTING type by name only
  // (read-only — never writes) so the preview can tell "this is already
  // one of your types" from "this would be a brand-new custom type"
  // without creating anything until the user actually saves.
  const resolveDay = (aiDay, currentTypes) => {
    if (!aiDay) return null;
    const existing = currentTypes.find((t) => t.name.toLowerCase() === aiDay.label.toLowerCase());
    if (existing)
      return {
        typeId: existing.id,
        intensity: aiDay.intensity,
        label: existing.name,
        emoji: existing.emoji,
        isNew: false,
      };
    return {
      typeId: null,
      pendingLabel: aiDay.label,
      pendingEmoji: aiDay.emoji || '💪',
      intensity: aiDay.intensity,
      isNew: true,
    };
  };

  const runParse = async (payload) => {
    setParsing(true);
    setParseError('');
    setNotAPlan(false);
    const result = await parseTrainingPlan(payload);
    setParsing(false);
    if (result.error) {
      setParseError(
        result.error === 'timeout'
          ? 'This is taking longer than expected — try again.'
          : result.error === 'overloaded'
            ? 'Briefly overloaded right now — try again in a moment.'
            : "Couldn't read that. Check your connection and try again.",
      );
      return;
    }
    if (!result.canParse) {
      setNotAPlan(true);
      return;
    }
    const byKey = {};
    for (const d of result.week || []) {
      if (d) byKey[d.weekday] = d;
    }
    setPreviewWeek(WEEKDAY_KEYS.map((k) => resolveDay(byKey[k], types)));
    setMode('preview');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const submitText = () => {
    if (text.trim()) runParse({ text: text.trim() });
  };

  const submitGuided = () => {
    const sentence = `I train about ${days} day${days === '1' ? '' : 's'} a week. My main type of training is ${kind.trim() || 'general fitness'}.${sports.trim() ? ` ${sports.trim()}` : ''}`;
    runParse({ text: sentence });
  };

  const takePhoto = async () => {
    setParseError('');
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setParseError('Enable camera access in Settings to photograph your plan.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.7, allowsEditing: false });
    if (result.canceled) return;
    const asset = result.assets[0];
    setPhoto({ uri: asset.uri, base64: asset.base64 });
    setNotAPlan(false);
  };

  const pickPhoto = async () => {
    setParseError('');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setParseError('Enable photo access in Settings to upload your plan.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.7 });
    if (result.canceled) return;
    const asset = result.assets[0];
    setPhoto({ uri: asset.uri, base64: asset.base64 });
    setNotAPlan(false);
  };

  const submitPhoto = () => {
    if (photo) runParse({ base64: photo.base64, mediaType: 'image/jpeg' });
  };

  const handlePickDay = (typeId) => {
    if (pickerDayIndex == null) return;
    const dayIndex = pickerDayIndex;
    setPreviewWeek((prev) => {
      const next = [...prev];
      if (typeId == null) {
        next[dayIndex] = null;
        return next;
      }
      const type = types.find((t) => t.id === typeId);
      next[dayIndex] = {
        typeId,
        intensity: type?.intensity || 'moderate',
        label: type?.name,
        emoji: type?.emoji,
        isNew: false,
      };
      return next;
    });
    setPickerDayIndex(null);
    setPickerCreateError('');
  };

  const handleCreateFromPicker = async ({ name, emoji, intensity }) => {
    setPickerCreateError('');
    setPickerCreating(true);
    const { data, error } = await createTrainingType({ userId, name, emoji, intensity });
    setPickerCreating(false);
    if (error) {
      setPickerCreateError(describeTrainingTypeError(error, name));
      return null;
    }
    setTypes((prev) => [...prev, data]);
    return data;
  };

  // Only now — on explicit confirmation — does anything get created or
  // written. Still-pending AI suggestions are deduped by name (so "CrossFit"
  // suggested on 3 different days creates exactly one type, not three) and
  // every write's error is checked before the week is considered saved.
  const saveWeek = async () => {
    setSaving(true);
    const workingTypes = [...types];
    const resolvedWeek = [];
    for (const day of previewWeek) {
      if (!day) {
        resolvedWeek.push(null);
        continue;
      }
      if (!day.isNew) {
        resolvedWeek.push({ typeId: day.typeId, intensity: day.intensity });
        continue;
      }
      const existingMatch = workingTypes.find((t) => t.name.toLowerCase() === day.pendingLabel.toLowerCase());
      if (existingMatch) {
        resolvedWeek.push({ typeId: existingMatch.id, intensity: day.intensity });
        continue;
      }
      const { data, error } = await createTrainingType({
        userId,
        name: day.pendingLabel,
        emoji: day.pendingEmoji,
        intensity: day.intensity,
      });
      if (error) {
        setSaving(false);
        toastRef.current?.show({
          text: describeTrainingTypeError(error, day.pendingLabel),
          haptic: Haptics.NotificationFeedbackType.Error,
        });
        return;
      }
      workingTypes.push(data);
      resolvedWeek.push({ typeId: data.id, intensity: day.intensity });
    }

    const weekStart = trainingWeekStart(new Date());
    const weekDates = trainingWeekDates(weekStart);
    const writes = resolvedWeek.map((entry, i) =>
      entry ? setTrainingDayForDate(userId, entry, weekDates[i]) : clearTrainingDayForDate(weekDates[i]),
    );
    const results = await Promise.all(writes);
    const failures = results.filter((r) => r.error);
    setSaving(false);
    setTypes(workingTypes);

    if (failures.length > 0) {
      toastRef.current?.show({
        text: describeTrainingDayError(failures[0].error),
        haptic: Haptics.NotificationFeedbackType.Error,
      });
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // goBack rather than navigate('Training') — this screen is reachable
    // from both the main Training flow and (reused, same component) from
    // onboarding's own isolated navigator, which has no 'Training' route
    // at all. Going back always lands wherever this was actually opened
    // from, in either case. A caller that passed returnTo hears that a week
    // was saved (onboarding's TrainingSetup counts it as done).
    const returnTo = route?.params?.returnTo;
    if (returnTo) navigation.popTo(returnTo, { built: true });
    else navigation.goBack();
  };

  const resetToChoose = () => {
    setMode('choose');
    setText('');
    setPhoto(null);
    setKind('');
    setSports('');
    setDays('4');
    setParseError('');
    setNotAPlan(false);
    setPreviewWeek(null);
  };

  return (
    <SafeAreaView style={common.safe}>
      <KeyboardAvoider behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={common.wrap} keyboardShouldPersistTaps="handled">
          <View style={[common.header, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <SpringPressable
              onPress={() => (mode === 'choose' ? navigation.goBack() : resetToChoose())}
              hitSlop={12}
              accessibilityLabel="Back"
            >
              <Feather name="chevron-left" size={24} color={colors.ink} />
            </SpringPressable>
            <Text style={[common.h1, { marginTop: 0 }]}>✨ Build with AI</Text>
          </View>

          {mode === 'choose' && (
            <View style={{ marginTop: 8, gap: 10 }}>
              <Text style={common.tagline}>
                Tell us about your training however is easiest — we'll turn it into a weekly plan you can tweak before
                saving.
              </Text>
              <ChoiceCard
                icon="message-circle"
                title="Type it"
                subtitle={'e.g. "upper/lower 4x a week, soccer Saturday"'}
                onPress={() => setMode('text')}
                colors={colors}
                styles={styles}
              />
              <ChoiceCard
                icon="camera"
                title="Photo or screenshot"
                subtitle="A coach's plan, a whiteboard, an Instagram post"
                onPress={() => setMode('photo')}
                colors={colors}
                styles={styles}
              />
              <ChoiceCard
                icon="help-circle"
                title="3 quick questions"
                subtitle="Answer a few short prompts instead"
                onPress={() => setMode('guided')}
                colors={colors}
                styles={styles}
              />
            </View>
          )}

          {mode === 'text' && (
            <View style={{ marginTop: 12 }}>
              <View style={styles.counterRow}>
                <Text style={common.filterTitle}>Describe your routine</Text>
                <Text style={styles.counter}>
                  {text.length}/{MAX_TEXT_LENGTH}
                </Text>
              </View>
              <TextInput
                style={[common.input, styles.textArea]}
                placeholder={
                  '"CrossFit Mon/Wed/Fri and I run Tuesday" or "upper/lower 4x a week, soccer Saturday, Sunday off"'
                }
                placeholderTextColor={colors.inkMuted}
                value={text}
                onChangeText={(t) => setText(t.slice(0, MAX_TEXT_LENGTH))}
                multiline
                textAlignVertical="top"
                accessibilityLabel="Describe your training routine"
              />
              {!!parseError && (
                <View style={common.errorBox}>
                  <Text style={common.errorText}>{parseError}</Text>
                </View>
              )}
              <PrimaryButton
                label={parsing ? 'Reading your week…' : 'Parse my week'}
                onPress={submitText}
                disabled={parsing || !text.trim()}
              />
              {parsing && <ActivityIndicator style={{ marginTop: 12 }} color={colors.primary} />}
            </View>
          )}

          {mode === 'photo' && (
            <View style={{ marginTop: 12 }}>
              {photo ? (
                <View>
                  <Image source={{ uri: photo.uri }} style={styles.photoPreview} resizeMode="cover" />
                  <SpringPressable onPress={() => setPhoto(null)} haptic={null} style={styles.retakeLink}>
                    <Text style={styles.retakeLinkText}>Choose a different photo</Text>
                  </SpringPressable>
                  {!!parseError && (
                    <View style={common.errorBox}>
                      <Text style={common.errorText}>{parseError}</Text>
                    </View>
                  )}
                  <PrimaryButton
                    label={parsing ? 'Reading your plan…' : 'Parse my week'}
                    onPress={submitPhoto}
                    disabled={parsing}
                  />
                  {parsing && <ActivityIndicator style={{ marginTop: 12 }} color={colors.primary} />}
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  <SpringPressable onPress={takePhoto} haptic={null} style={[common.ghostButton]}>
                    <Feather name="camera" size={16} color={colors.ink} />
                    <Text style={common.ghostButtonText}>Take a photo</Text>
                  </SpringPressable>
                  <SpringPressable onPress={pickPhoto} haptic={null} style={[common.ghostButton]}>
                    <Feather name="image" size={16} color={colors.ink} />
                    <Text style={common.ghostButtonText}>Choose from library</Text>
                  </SpringPressable>
                  {!!parseError && (
                    <View style={common.errorBox}>
                      <Text style={common.errorText}>{parseError}</Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {mode === 'guided' && (
            <View style={{ marginTop: 12, gap: 20 }}>
              <View>
                <Text style={common.filterTitle}>How many days a week do you train?</Text>
                <View style={common.chipRow}>
                  {DAY_COUNT_OPTIONS.map((d) => {
                    const active = days === d;
                    return (
                      <SpringPressable
                        key={d}
                        onPress={() => setDays(d)}
                        haptic={null}
                        style={[common.chip, active ? styles.guidedChipActive : styles.guidedChipInactive]}
                        accessibilityState={{ selected: active }}
                      >
                        <Text style={[common.chipText, { color: active ? colors.onFill : colors.inkSecondary }]}>
                          {d}
                        </Text>
                      </SpringPressable>
                    );
                  })}
                </View>
              </View>
              <View>
                <Text style={common.filterTitle}>What kind of training is it mostly?</Text>
                <TextInput
                  style={common.input}
                  placeholder="e.g. weightlifting, running, CrossFit"
                  placeholderTextColor={colors.inkMuted}
                  value={kind}
                  onChangeText={setKind}
                  accessibilityLabel="Main type of training"
                />
              </View>
              <View>
                <Text style={common.filterTitle}>Any sports or activities on specific days? (optional)</Text>
                <TextInput
                  style={common.input}
                  placeholder="e.g. soccer on Saturdays"
                  placeholderTextColor={colors.inkMuted}
                  value={sports}
                  onChangeText={setSports}
                  accessibilityLabel="Sports or activities on specific days"
                />
              </View>
              {!!parseError && (
                <View style={common.errorBox}>
                  <Text style={common.errorText}>{parseError}</Text>
                </View>
              )}
              <PrimaryButton
                label={parsing ? 'Reading your week…' : 'Parse my week'}
                onPress={submitGuided}
                disabled={parsing || !kind.trim()}
              />
              {parsing && <ActivityIndicator style={{ marginTop: 4 }} color={colors.primary} />}
            </View>
          )}

          {notAPlan && (
            <View style={[common.card, { marginTop: 16, alignItems: 'center', gap: 8 }]}>
              <Feather name="alert-circle" size={22} color={colors.inkMuted} />
              <Text style={[common.tagline, { textAlign: 'center', marginTop: 0 }]}>
                That doesn't look like a training plan — try a clearer photo, or just type it instead.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                {mode === 'photo' && (
                  <SpringPressable
                    onPress={() => setPhoto(null)}
                    haptic={null}
                    style={[common.ghostButton, { paddingHorizontal: 16 }]}
                  >
                    <Text style={common.ghostButtonText}>Try another photo</Text>
                  </SpringPressable>
                )}
                <SpringPressable
                  onPress={() => {
                    setNotAPlan(false);
                    setMode('text');
                  }}
                  haptic={null}
                  style={[common.ghostButton, { paddingHorizontal: 16 }]}
                >
                  <Text style={common.ghostButtonText}>Type it instead</Text>
                </SpringPressable>
              </View>
            </View>
          )}

          {mode === 'preview' && previewWeek && (
            <View style={{ marginTop: 8 }}>
              <Text style={[common.h1, { fontSize: 20, marginTop: 0 }]}>Here's your week</Text>
              <Text style={common.tagline}>Tap any day to change it.</Text>
              <View style={{ marginTop: 14, gap: 8 }}>
                {previewWeek.map((day, i) => (
                  <SpringPressable key={i} onPress={() => setPickerDayIndex(i)} haptic={null} style={styles.previewRow}>
                    <Text style={styles.previewDay}>{DAY_NAMES[i].slice(0, 3)}</Text>
                    {day ? (
                      <>
                        <Text style={styles.previewEmoji}>{day.emoji || day.pendingEmoji}</Text>
                        <Text style={styles.previewLabel} numberOfLines={1}>
                          {day.label || day.pendingLabel}
                        </Text>
                        {day.isNew && (
                          <View style={styles.newBadge}>
                            <Text style={styles.newBadgeText}>NEW</Text>
                          </View>
                        )}
                        <View style={styles.previewIntensity}>
                          <Text style={styles.previewIntensityText}>
                            {INTENSITY_LABEL[day.intensity] || 'Moderate'}
                          </Text>
                        </View>
                      </>
                    ) : (
                      <Text style={styles.previewMuted}>Rest / not planned</Text>
                    )}
                  </SpringPressable>
                ))}
              </View>
              <PrimaryButton
                label={saving ? 'Saving…' : 'Save my week'}
                onPress={saveWeek}
                disabled={saving}
                style={{ marginTop: 20 }}
              />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoider>

      <TrainingTypePickerSheet
        visible={pickerDayIndex != null}
        onClose={() => {
          setPickerDayIndex(null);
          setPickerCreateError('');
        }}
        types={types}
        dayLabel={pickerDayIndex != null ? DAY_NAMES[pickerDayIndex] : null}
        onPick={handlePickDay}
        onCreateType={handleCreateFromPicker}
        creating={pickerCreating}
        createError={pickerCreateError}
      />

      <Toast ref={toastRef} />
    </SafeAreaView>
  );
}

function ChoiceCard({ icon, title, subtitle, onPress, colors, styles }) {
  return (
    <SpringPressable onPress={onPress} haptic={null} style={styles.choiceCard}>
      <View style={styles.choiceIcon}>
        <Feather name={icon} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.choiceTitle}>{title}</Text>
        <Text style={styles.choiceSubtitle}>{subtitle}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={colors.inkMuted} />
    </SpringPressable>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    choiceCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 72,
      backgroundColor: colors.surfaceSoft,
      borderRadius: 18,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.hairline,
      padding: 14,
    },
    choiceIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      borderCurve: 'continuous',
      backgroundColor: `${colors.primary}22`,
      alignItems: 'center',
      justifyContent: 'center',
    },
    choiceTitle: { fontFamily: FONTS.displaySemiBold, fontSize: 15.5, color: colors.ink },
    choiceSubtitle: { fontFamily: FONTS.bodyRegular, fontSize: 11.5, color: colors.inkMuted, marginTop: 2 },

    counterRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    counter: { fontFamily: FONTS.bodyRegular, fontSize: 11, color: colors.inkMuted },
    textArea: { minHeight: 110, paddingTop: 12 },

    photoPreview: { width: '100%', height: 220, borderRadius: 18, borderCurve: 'continuous', marginBottom: 10 },
    retakeLink: { alignSelf: 'center', minHeight: 36, justifyContent: 'center', marginBottom: 14 },
    retakeLinkText: { fontFamily: FONTS.bodyBold, fontSize: 13, color: colors.accentText },

    guidedChipActive: { backgroundColor: colors.primary },
    guidedChipInactive: { backgroundColor: colors.surfaceAlt },

    previewRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 56,
      backgroundColor: colors.surfaceSoft,
      borderRadius: 14,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.hairline,
      paddingHorizontal: 14,
    },
    previewDay: { fontFamily: FONTS.bodyBold, fontSize: 11, color: colors.inkMuted, width: 32 },
    previewEmoji: { fontSize: 18 },
    previewLabel: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: 14, color: colors.ink },
    previewMuted: { flex: 1, fontFamily: FONTS.bodyRegular, fontSize: 13.5, color: colors.inkMuted },
    newBadge: { backgroundColor: `${colors.success}22`, borderRadius: 999, paddingVertical: 2, paddingHorizontal: 7 },
    newBadgeText: { fontFamily: FONTS.bodyBold, fontSize: 8.5, letterSpacing: 0.5, color: colors.ink },
    previewIntensity: {
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      paddingVertical: 4,
      paddingHorizontal: 9,
    },
    previewIntensityText: { fontFamily: FONTS.bodyBold, fontSize: 10, color: colors.inkSecondary },
  });
}
