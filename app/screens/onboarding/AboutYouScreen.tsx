import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { QuestionScreenLayout } from '../../components/QuestionScreenLayout';
import { NumberWheelPicker } from '../../components/NumberWheelPicker';
import { HeightPicker } from '../../components/HeightPicker';
import { RulerPicker } from '../../components/RulerPicker';
import { BodyUnitToggle } from '../../components/BodyUnitToggle';
import { SpringPressable } from '../../components/SpringPressable';
import { Icon } from '../../components/Icon';
import { useTheme } from '../../context/ThemeContext';
import { useOnboarding } from '../../context/OnboardingContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT_LARGE, ICON, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { MAX_AGE, MIN_AGE, SEX_OPTIONS, type Sex } from '../../lib/targets';
import { formatHeight, formatWeight, validateHeight, validateWeight } from '../../lib/bodyUnits';

type Field = 'age' | 'height' | 'weight';

interface Props {
  navigation: { navigate: (route: string) => void; goBack: () => void };
  route?: { params?: { open?: Field } };
}

// Sex, age, height and weight on one screen: the four numbers the energy
// formula needs. One picker is open at a time (wheels can't sit in a scroll
// view), so the screen fits; each closed row shows its value.
export function AboutYouScreen({ navigation, route }: Props) {
  const o = useOnboarding();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [open, setOpen] = useState<Field>(route?.params?.open ?? 'age');
  const [typing, setTyping] = useState(false);

  // A profile saved before the 18+ minimum (age under 18) opens at 18: the
  // wheel can't show less, and nothing is saved unless they press Save.
  const { age, setAge } = o;
  useEffect(() => {
    if (age < MIN_AGE) setAge(MIN_AGE);
  }, [age, setAge]);

  const invalid = !o.sex || !!validateHeight(o.height, o.unitSystem) || !!validateWeight(o.weight, o.unitSystem);
  const rows: { key: Field; label: string; value: string }[] = [
    { key: 'age', label: 'Age', value: `${o.age} years` },
    { key: 'height', label: 'Height', value: formatHeight(o.height, o.unitSystem) },
    { key: 'weight', label: 'Weight', value: formatWeight(o.weight, o.unitSystem) },
  ];

  return (
    <QuestionScreenLayout
      step={2}
      totalSteps={o.totalSteps}
      title="About you"
      icon="user"
      onBack={() => navigation.goBack()}
      onContinue={() => navigation.navigate('Activity')}
      continueDisabled={typing || invalid}
    >
      <View style={styles.content}>
        <View style={styles.sexRow} accessibilityRole="radiogroup" accessibilityLabel="Sex">
          {SEX_OPTIONS.map((opt: { v: Sex; label: string }) => {
            const selected = o.sex === opt.v;
            const pick = () => {
              Haptics.selectionAsync();
              o.setSex(opt.v);
            };
            return (
              <SpringPressable
                key={opt.v}
                onPress={pick}
                haptic={null}
                style={[styles.sex, selected && styles.sexSelected]}
                accessible
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={opt.label}
                onAccessibilityTap={pick}
              >
                <Icon name={opt.v} size={ICON.row} color={selected ? colors.onSolid : colors.ink} />
                <Text style={[styles.sexLabel, selected && styles.sexLabelSelected]}>{opt.label}</Text>
              </SpringPressable>
            );
          })}
        </View>

        {rows.map((row) => {
          const isOpen = open === row.key;
          return (
            <View key={row.key} style={styles.field}>
              {isOpen ? (
                // The open picker shows the value large; the row holds its units.
                <View style={styles.row}>
                  <Text style={styles.rowLabel} accessibilityRole="header">
                    {row.label}
                  </Text>
                  {row.key === 'age' ? (
                    <>
                      <Text style={styles.rowValue}>{row.value}</Text>
                      {/* Holds the chevron's place, so values line up. */}
                      <View style={{ width: ICON.row }} />
                    </>
                  ) : (
                    <BodyUnitToggle kind={row.key} unit={o.unitSystem} onChange={o.setUnitSystem} />
                  )}
                </View>
              ) : (
                <SpringPressable
                  onPress={() => setOpen(row.key)}
                  disabled={typing}
                  style={styles.row}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={`${row.label}, ${row.value}`}
                  accessibilityHint="Opens the picker"
                  accessibilityState={{ expanded: false }}
                >
                  <Text style={styles.rowLabel}>{row.label}</Text>
                  <Text style={styles.rowValue}>{row.value}</Text>
                  <Icon name="chevron-down" size={ICON.row} color={colors.inkMuted} />
                </SpringPressable>
              )}
              {isOpen && row.key !== 'age' && !!o.unitError && <Text style={styles.error}>{o.unitError}</Text>}
              {isOpen && row.key === 'age' && (
                <NumberWheelPicker
                  value={o.age}
                  onChange={o.setAge}
                  min={MIN_AGE}
                  max={MAX_AGE}
                  step={1}
                  unit="years"
                  visibleCount={3}
                  accentColor={colors.accentText}
                />
              )}
              {isOpen && row.key === 'height' && (
                <HeightPicker valueCm={o.height} unit={o.unitSystem} onChange={o.setHeight} visibleCount={3} />
              )}
              {isOpen && row.key === 'weight' && (
                <RulerPicker
                  valueKg={o.weight}
                  unit={o.unitSystem}
                  onChange={o.setWeight}
                  accessibilityLabel="Current weight"
                  onEditingChange={setTyping}
                  size="heading"
                />
              )}
            </View>
          );
        })}
        <Text style={styles.note}>Shelf is for adults 18+.</Text>
      </View>
    </QuestionScreenLayout>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    content: { gap: SPACE.s, paddingVertical: SPACE.m },
    sexRow: { flexDirection: 'row', gap: SPACE.s, marginBottom: SPACE.s },
    sex: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACE.s,
      minHeight: HIT_LARGE,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.chip,
    },
    sexSelected: { backgroundColor: colors.solid },
    sexLabel: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
    sexLabelSelected: { color: colors.onSolid },
    field: { gap: SPACE.s },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.s,
      minHeight: HIT_LARGE,
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.card,
      backgroundColor: colors.card,
    },
    rowLabel: { flex: 1, fontFamily: FONTS.bodySemiBold, fontSize: TYPE.body, color: colors.inkMuted },
    rowValue: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
    note: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted, textAlign: 'center' },
    error: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted, textAlign: 'center' },
  });
}
