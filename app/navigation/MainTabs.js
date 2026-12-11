import React, { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../components/Icon';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HIT, RADIUS, SPACE, TAB_BAR, TYPE, tabBarOffset } from '../theme/layout';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useTransitionMs } from '../hooks/useTransitionMs';
import { SpringPressable } from '../components/SpringPressable';
import { DURATION, resizeTransition } from '../theme/motion';
import { ShelfScreen } from '../screens/shelf/ShelfScreen';
import { RecipesScreen } from '../screens/recipes/RecipesScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';

// Tabs resize as the label moves to the new active tab. Both follow the
// system Reduce Motion setting.
const TAB_LAYOUT = resizeTransition();
const LABEL_IN = FadeIn.duration(DURATION.fast);
const LABEL_OUT = FadeOut.duration(DURATION.fast);

const Tab = createBottomTabNavigator();

// fade: the screen's background, which content fades into under the bar.
const TAB_CONFIG = {
  Shelf: { icon: 'fridge', fade: ['bgClear', 'bg'] },
  Recipes: { icon: 'utensils', fade: ['bgClear', 'bg'] },
  Profile: { icon: 'user', fade: ['canvasClear', 'canvas'] },
};

// A bar floating over the content. The active tab is an ink pill with its
// name; the others are icons (still named for VoiceOver). No harvest
// gradient here: each screen keeps its one gradient element for itself (the
// fade behind the bar is just the screen's background going clear).
function CustomTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // The ink pill fades in as it springs to its new width.
  const fill = { transitionProperty: 'backgroundColor', transitionDuration: useTransitionMs(DURATION.fast) };
  // Content fades out under the bar, so rows don't peek round its rounded
  // corners or below it. From the bar's top down it's solid and takes the
  // touches, so nothing hidden there can be tapped; above it a short fade
  // that lets touches through (short, so it stays clear of the toast).
  const [clear, solid] = TAB_CONFIG[state.routes[state.index].name].fade;
  const coverHeight = tabBarOffset(insets.bottom) + TAB_BAR.height;

  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={[colors[clear], colors[solid]]}
        style={[styles.fade, { bottom: coverHeight, height: SPACE.s }]}
      />
      <View style={[styles.fade, { bottom: 0, height: coverHeight, backgroundColor: colors[solid] }]} />
      <View style={[styles.bar, { bottom: tabBarOffset(insets.bottom) }]} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label = options.tabBarLabel ?? options.title ?? route.name;
          const focused = state.index === index;
          const config = TAB_CONFIG[route.name];

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <SpringPressable
              key={route.key}
              onPress={onPress}
              style={[styles.tab, focused && styles.tabActive, fill]}
              layout={TAB_LAYOUT}
              accessible
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onAccessibilityTap={onPress}
            >
              <Icon name={config.icon} size={22} color={focused ? colors.onSolid : colors.inkMuted} />
              {focused && (
                <Animated.Text entering={LABEL_IN} exiting={LABEL_OUT} style={styles.label} numberOfLines={1}>
                  {label}
                </Animated.Text>
              )}
            </SpringPressable>
          );
        })}
      </View>
    </>
  );
}

export function MainTabs() {
  return (
    <Tab.Navigator tabBar={(props) => <CustomTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Shelf" component={ShelfScreen} />
      <Tab.Screen name="Recipes" component={RecipesScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    fade: { position: 'absolute', left: 0, right: 0 },
    bar: {
      position: 'absolute',
      left: TAB_BAR.side,
      right: TAB_BAR.side,
      height: TAB_BAR.height,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingHorizontal: SPACE.s,
      borderRadius: RADIUS.sheet,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.hairline,
      backgroundColor: colors.card,
      boxShadow: colors.shadow,
    },
    tab: {
      minWidth: 64,
      minHeight: HIT,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACE.s,
      borderRadius: RADIUS.pill,
      // The label is laid out at its final width while the pill springs.
      overflow: 'hidden',
      backgroundColor: 'transparent',
    },
    tabActive: { backgroundColor: colors.solid, paddingHorizontal: SPACE.m },
    label: { fontFamily: FONTS.displayExtraBold, fontSize: TYPE.small, color: colors.onSolid },
  });
}
