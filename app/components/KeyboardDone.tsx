import React, { useMemo } from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { FONTS } from '../theme/fonts';
import { HIT, SPACE, TYPE } from '../theme/layout';

/** Give number fields `inputAccessoryViewID={KEYBOARD_DONE_ID}`. */
export const KEYBOARD_DONE_ID = 'shelf-number-done';

// iOS number pads have no return key, so typed numbers get a Done bar.
// Done dismisses the keyboard, which blurs the field and commits it.
// Render once per screen that has number fields.
export function KeyboardDone() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={KEYBOARD_DONE_ID}>
      <View style={styles.bar}>
        <Pressable onPress={Keyboard.dismiss} style={styles.done} accessibilityRole="button" accessibilityLabel="Done">
          <Text style={styles.text}>Done</Text>
        </Pressable>
      </View>
    </InputAccessoryView>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    bar: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      paddingHorizontal: SPACE.m,
      backgroundColor: colors.chip,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.track,
    },
    done: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: SPACE.s },
    text: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
  });
}
