import React from 'react';
import { SafeAreaView, ScrollView, View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  HARVEST_GRADIENT,
  HARVEST_GRADIENT_START,
  HARVEST_GRADIENT_END,
  HERO_GRADIENT,
  HERO_GRADIENT_START,
  HERO_GRADIENT_END,
} from '../theme/gradients';
import { SpringPressable } from '../components/SpringPressable';

// TEMPORARY diagnostic screen — not part of the app's real navigation
// flow, reached only via the dev-only link at the bottom of Settings.
// Renders LinearGradient with zero layers, zero animation, and zero
// shared components around it, so a report of "still just flat yellow"
// here means the gradient itself isn't painting in this Expo Go client
// for this SDK (almost certainly a stale/mismatched native module in
// the Expo Go binary, not an app bug — see CHANGELOG note on
// expo-linear-gradient 58.0.3 fixing an ABI break right before this
// pinned version) — not a React Native layout/sizing issue, since
// nothing here can collapse to zero size. Safe to delete this file and
// its Settings link once the real cause is confirmed either way.
export function GradientTestScreen({ navigation }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
        <SpringPressable onPress={() => navigation.goBack()} haptic={null}>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>← Back</Text>
        </SpringPressable>

        <Text style={{ fontSize: 13, color: '#555' }}>
          If the two boxes below show smooth color gradients (yellow→orange→pink, and dark green→black), LinearGradient
          works fine and any remaining flat-color report is a specific screen's bug. If they show ONE FLAT COLOR (solid
          #FFC94D or solid #123B2E) instead of a gradient, the native module itself isn't rendering gradients in this
          Expo Go client — update Expo Go from the App/Play Store, fully quit and reopen it (not just reload), then
          recheck this screen.
        </Text>

        <View>
          <Text style={styles.label}>
            Harvest gradient — should go yellow → orange → pink, no shared components, no children, no border radius:
          </Text>
          <LinearGradient
            colors={HARVEST_GRADIENT}
            start={HARVEST_GRADIENT_START}
            end={HARVEST_GRADIENT_END}
            style={{ width: '100%', height: 120 }}
          />
        </View>

        <View>
          <Text style={styles.label}>Hero gradient — should go dark green → near-black:</Text>
          <LinearGradient
            colors={HERO_GRADIENT}
            start={HERO_GRADIENT_START}
            end={HERO_GRADIENT_END}
            style={{ width: '100%', height: 120 }}
          />
        </View>

        <View>
          <Text style={styles.label}>
            Same harvest gradient, but inside overflow:hidden + borderRadius (matches how GradientPressable/hero cards
            use it):
          </Text>
          <View
            style={{
              width: '100%',
              height: 120,
              borderRadius: 24,
              overflow: 'hidden',
              backgroundColor: HARVEST_GRADIENT[0],
            }}
          >
            <LinearGradient
              colors={HARVEST_GRADIENT}
              start={HARVEST_GRADIENT_START}
              end={HARVEST_GRADIENT_END}
              style={StyleSheet.absoluteFillObject}
            />
          </View>
        </View>

        <View>
          <Text style={styles.label}>
            Three solid colors (no gradient at all) for comparison — these should look identical to a working app icon:
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, height: 60, backgroundColor: '#FFC94D', borderRadius: 12 }} />
            <View style={{ flex: 1, height: 60, backgroundColor: '#FF8A4C', borderRadius: 12 }} />
            <View style={{ flex: 1, height: 60, backgroundColor: '#FF5E7E', borderRadius: 12 }} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, color: '#333', marginBottom: 6, fontWeight: '600' },
});
