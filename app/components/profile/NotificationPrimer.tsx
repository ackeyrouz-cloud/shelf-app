import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { RADIUS, SPACE, TYPE } from '../../theme/layout';
import { Icon } from '../Icon';
import { InkButton } from '../InkButton';

interface Props {
  busy: boolean;
  onYes: () => void;
  onNotNow: () => void;
}

// Our own question first; the iOS prompt only follows a yes. One kind of
// note, on Sundays, about the week that happened, never about logging.
export function NotificationPrimer({ busy, onYes, onNotNow }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Icon name="calendar" size={TYPE.body} color={colors.ink} />
        <Text style={styles.text}>Want a short Sunday look back at your week? One note on Sundays, nothing else.</Text>
      </View>
      <View style={styles.actions}>
        <InkButton label={busy ? 'Asking…' : 'Yes, Sundays'} onPress={onYes} disabled={busy} />
        <InkButton label="Not now" tone="soft" onPress={onNotNow} disabled={busy} />
      </View>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      gap: SPACE.m,
      padding: SPACE.m,
      marginTop: SPACE.m,
      borderRadius: RADIUS.card,
      borderCurve: 'continuous',
      backgroundColor: colors.chip,
    },
    row: { flexDirection: 'row', gap: SPACE.s, alignItems: 'flex-start' },
    text: {
      flex: 1,
      fontFamily: FONTS.bodySemiBold,
      fontSize: TYPE.body,
      lineHeight: TYPE.body * 1.35,
      color: colors.ink,
    },
    actions: { flexDirection: 'row', gap: SPACE.s, flexWrap: 'wrap' },
  });
}
