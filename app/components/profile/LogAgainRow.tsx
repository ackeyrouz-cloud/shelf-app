import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { Icon } from '../Icon';
import { SpringPressable } from '../SpringPressable';

export interface RecentFood {
  id: string;
  recipe_title: string;
  servings_logged: number | null;
  calories_per_serving: number | null;
}

interface Props {
  foods: RecentFood[];
  busyId: string | null;
  onLog: (food: RecentFood) => void;
  /** Opens the amount screen; null for a food with nothing to rescale. */
  onAdjust: (food: RecentFood) => (() => void) | null;
}

const kcal = (f: RecentFood) => Math.round((f.calories_per_serving ?? 0) * (f.servings_logged ?? 1));

// "Log again": one tap logs a recent food at the amount you had last time,
// with Undo in the toast. A long press opens the amount instead.
export function LogAgainRow({ foods, busyId, onLog, onAdjust }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (foods.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Log again</Text>
      <View style={styles.chips}>
        {foods.map((food) => {
          const busy = busyId === food.id;
          const adjust = onAdjust(food);
          return (
            <SpringPressable
              key={food.id}
              onPress={() => onLog(food)}
              onLongPress={adjust ?? undefined}
              disabled={busyId != null}
              style={styles.chip}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Log ${food.recipe_title} again, ${kcal(food)} calories`}
              accessibilityHint={adjust ? 'Long press to change the amount' : undefined}
              accessibilityState={{ busy, disabled: busyId != null }}
              accessibilityActions={adjust ? [{ name: 'longpress', label: 'Change the amount' }] : undefined}
              onAccessibilityAction={(e: { nativeEvent: { actionName: string } }) => {
                if (e.nativeEvent.actionName === 'longpress') adjust?.();
              }}
            >
              <Icon name="plus" size={TYPE.small} color={colors.ink} />
              <Text style={styles.name} numberOfLines={1}>
                {busy ? 'Logging…' : food.recipe_title}
              </Text>
              <Text style={styles.kcal}>{kcal(food)} kcal</Text>
            </SpringPressable>
          );
        })}
      </View>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: SPACE.s },
    label: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.s },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.xs,
      minHeight: HIT,
      maxWidth: '100%',
      paddingHorizontal: SPACE.m,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.chip,
    },
    name: { flexShrink: 1, fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.ink },
    kcal: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
  });
}
