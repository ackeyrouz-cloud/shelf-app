import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, ICON, RADIUS, SPACE, TYPE } from '../../theme/layout';
import type { LaterState, LaterItem } from '../../lib/setupLater';
import { Icon, type IconName } from '../Icon';
import { SpringPressable } from '../SpringPressable';

interface Props {
  pending: LaterState;
  onOpen: (item: LaterItem) => void;
  onDismiss: () => void;
}

const ITEMS: { item: LaterItem; icon: IconName; label: string; note: string }[] = [
  { item: 'diet', icon: 'utensils', label: 'Diet and allergies', note: 'So recipes fit you' },
  { item: 'training', icon: 'dumbbell', label: 'Your training week', note: 'Carbs follow your training days' },
];

// The two questions moved out of the first session. Optional, quiet, and
// gone for good once both are done or the card is closed.
export function SetupLaterCard({ pending, onOpen, onDismiss }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const items = ITEMS.filter((i) => pending[i.item]);
  if (items.length === 0) return null;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          When you’re ready
        </Text>
        <SpringPressable
          onPress={onDismiss}
          haptic={null}
          style={styles.close}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Close. You can set these in Settings."
        >
          <Icon name="x" size={TYPE.body} color={colors.inkMuted} />
        </SpringPressable>
      </View>
      {items.map((i) => (
        <SpringPressable
          key={i.item}
          onPress={() => onOpen(i.item)}
          style={styles.row}
          accessible
          accessibilityRole="button"
          accessibilityLabel={`${i.label}. ${i.note}.`}
        >
          <Icon name={i.icon} size={ICON.row} color={colors.ink} />
          <View style={styles.text}>
            <Text style={styles.label}>{i.label}</Text>
            <Text style={styles.note}>{i.note}</Text>
          </View>
          <Icon name="chevron-right" size={ICON.row} color={colors.inkMuted} />
        </SpringPressable>
      ))}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      gap: SPACE.xs,
      padding: SPACE.m,
      marginBottom: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    title: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.ink },
    close: { width: HIT, height: HIT, alignItems: 'flex-end', justifyContent: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.m, minHeight: HIT + SPACE.s },
    text: { flex: 1, gap: SPACE.xs },
    label: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.body, color: colors.ink },
    note: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.small, color: colors.inkMuted },
  });
}
