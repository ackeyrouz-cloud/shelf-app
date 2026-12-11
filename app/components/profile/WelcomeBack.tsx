import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import type { ThemeColors } from '../../theme/colors';
import { FONTS } from '../../theme/fonts';
import { HIT, RADIUS, SPACE, TYPE } from '../../theme/layout';
import { DURATION } from '../../theme/motion';
import { Icon } from '../Icon';
import { SpringPressable } from '../SpringPressable';

interface Props {
  /** The week's rest day covered the gap (the run is still going). */
  restCovered: boolean;
  onFindMeal: () => void;
  onClose: () => void;
}

// Coming back after time away: no scolding, nothing about what was missed.
export function WelcomeBack({ restCovered, onFindMeal, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <Animated.View entering={FadeIn.duration(DURATION.base)} style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          Welcome back
        </Text>
        <SpringPressable
          onPress={onClose}
          haptic={null}
          style={styles.close}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Close"
          onAccessibilityTap={onClose}
        >
          <Icon name="x" size={TYPE.body} color={colors.inkMuted} />
        </SpringPressable>
      </View>
      <Text style={styles.text}>
        Your shelf kept your place.{' '}
        {restCovered
          ? 'This week’s rest day covered the time you were away.'
          : 'Your jars and kitchen days are all still here.'}
      </Text>
      <SpringPressable
        onPress={onFindMeal}
        style={styles.button}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Find a meal"
        onAccessibilityTap={onFindMeal}
      >
        <Text style={styles.buttonText}>Find a meal</Text>
      </SpringPressable>
    </Animated.View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    card: {
      gap: SPACE.s + SPACE.xs,
      paddingVertical: SPACE.s + SPACE.xs,
      paddingHorizontal: SPACE.m,
      marginTop: SPACE.m,
      borderRadius: RADIUS.card,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    // Room on the right for the close button, which sits in the card's corner.
    head: { paddingRight: HIT - SPACE.m },
    title: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.body, color: colors.ink },
    close: {
      position: 'absolute',
      top: -(SPACE.s + SPACE.xs),
      right: -SPACE.m,
      width: HIT,
      height: HIT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { fontFamily: FONTS.bodySemiBold, fontSize: TYPE.body, color: colors.inkSecondary },
    button: {
      minHeight: HIT,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: RADIUS.pill,
      backgroundColor: colors.solid,
    },
    buttonText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.body, color: colors.onSolid },
  });
}
