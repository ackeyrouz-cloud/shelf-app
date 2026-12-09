import { useMemo } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { HIT, SPACE, TYPE } from '../theme/layout';
import { SUPPORT_LABEL, SUPPORT_URL, WELLBEING_NOTE, hasSupportLink } from '../lib/wellbeing';
import { SpringPressable } from './SpringPressable';

// A quiet line, not a card: information, never a warning. The link appears
// only once the owner has filled in a real support URL.
export function WellbeingNote() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const linked = hasSupportLink();
  return (
    <View style={styles.wrap}>
      <Text style={styles.text}>{WELLBEING_NOTE}</Text>
      {linked ? (
        <SpringPressable
          onPress={() => Linking.openURL(SUPPORT_URL).catch(() => {})}
          style={styles.link}
          accessible
          accessibilityRole="link"
          accessibilityLabel={SUPPORT_LABEL}
        >
          <Text style={styles.linkText}>{SUPPORT_LABEL}</Text>
        </SpringPressable>
      ) : (
        __DEV__ && <Text style={styles.text}>{`${SUPPORT_LABEL}: ${SUPPORT_URL}`}</Text>
      )}
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    wrap: { gap: SPACE.xs },
    text: {
      fontFamily: FONTS.bodySemiBold,
      fontSize: TYPE.small,
      lineHeight: TYPE.small * 1.45,
      color: colors.inkMuted,
    },
    link: { minHeight: HIT, justifyContent: 'center', alignSelf: 'flex-start' },
    linkText: {
      fontFamily: FONTS.bodyBold,
      fontSize: TYPE.small,
      color: colors.ink,
      textDecorationLine: 'underline',
    },
  });
}
