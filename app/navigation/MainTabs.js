import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  interpolateColor,
} from 'react-native-reanimated';
import { FONTS } from '../theme/fonts';
import { useTheme } from '../context/ThemeContext';
import { HARVEST_GRADIENT, HARVEST_GRADIENT_START, HARVEST_GRADIENT_END } from '../theme/gradients';
import { SpringPressable } from '../components/SpringPressable';
import { ShelfScreen } from '../screens/shelf/ShelfScreen';
import { RecipesScreen } from '../screens/recipes/RecipesScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';

const Tab = createBottomTabNavigator();
const AnimatedIonicons = Animated.createAnimatedComponent(Ionicons);

// One signature color system for the tab bar, not a different hue per
// tab: inactive is always inkMuted, active is always ink — sitting on the
// small gradient pill that appears behind the active icon — so the only
// thing that changes between tabs is which glyph is filled in, not which
// color means "active." The outline->filled glyph swap is still a hard
// cut (there's no interpolating between two different icon shapes); only
// the color cross-fades, 150ms.
const TAB_CONFIG = {
  Shelf: { icon: 'archive', iconOutline: 'archive-outline' },
  Recipes: { icon: 'restaurant', iconOutline: 'restaurant-outline' },
  Profile: { icon: 'person-circle', iconOutline: 'person-circle-outline' },
};

function TabIcon({ focused, activeIcon, inactiveIcon, activeColor, inactiveColor }) {
  const progress = useSharedValue(focused ? 1 : 0);
  const pillOpacity = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, { duration: 150 });
    pillOpacity.value = withTiming(focused ? 1 : 0, { duration: 150 });
  }, [focused]);
  const animatedProps = useAnimatedProps(() => ({
    color: interpolateColor(progress.value, [0, 1], [inactiveColor, activeColor]),
  }));
  const pillStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
    transform: [{ scale: 0.7 + pillOpacity.value * 0.3 }],
  }));

  return (
    <View style={styles.iconWrap}>
      <Animated.View style={[styles.activePill, pillStyle]} pointerEvents="none">
        <LinearGradient
          colors={HARVEST_GRADIENT}
          start={HARVEST_GRADIENT_START}
          end={HARVEST_GRADIENT_END}
          style={StyleSheet.absoluteFillObject}
        />
      </Animated.View>
      <AnimatedIonicons name={focused ? activeIcon : inactiveIcon} size={22} animatedProps={animatedProps} />
    </View>
  );
}

function CustomTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const barStyles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={[barStyles.outer, { paddingBottom: Math.max(insets.bottom, 0) }]}>
      <View style={barStyles.bar}>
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
              style={barStyles.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
            >
              <TabIcon
                focused={focused}
                activeIcon={config.icon}
                inactiveIcon={config.iconOutline}
                activeColor={colors.onGradient}
                inactiveColor={colors.inkMuted}
              />
              <Text style={[barStyles.label, focused && { color: colors.ink, fontFamily: FONTS.bodyBold }]}>
                {label}
              </Text>
            </SpringPressable>
          );
        })}
      </View>
    </View>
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

const styles = StyleSheet.create({
  iconWrap: { width: 40, height: 32, alignItems: 'center', justifyContent: 'center' },
  activePill: {
    position: 'absolute',
    width: 40,
    height: 32,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: HARVEST_GRADIENT[0], // fallback if the gradient layer fails to paint
  },
});

function makeStyles(colors) {
  return StyleSheet.create({
    outer: { backgroundColor: colors.bg },
    bar: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceSoft,
      borderRadius: 28,
      borderCurve: 'continuous',
      marginHorizontal: 16,
      marginBottom: 10,
      paddingTop: 10,
      paddingBottom: 8,
      borderWidth: 1,
      borderColor: colors.hairline,
      boxShadow: '0 12px 28px -8px rgba(255,138,76,0.28)',
    },
    tab: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    label: {
      fontFamily: FONTS.bodySemiBold,
      fontSize: 11,
      color: colors.inkMuted,
    },
  });
}
