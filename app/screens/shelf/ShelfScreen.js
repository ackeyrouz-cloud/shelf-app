import React, { useMemo, useState } from 'react';
import {
  SafeAreaView, ScrollView, View, Text, TextInput,
  StyleSheet, ActivityIndicator, Platform, KeyboardAvoidingView, Alert, RefreshControl,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInUp } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { usePantry } from '../../context/PantryContext';
import { GradientPressable } from '../../components/GradientPressable';
import { SpringPressable } from '../../components/SpringPressable';

export function ShelfScreen() {
  const { pantry, pantryLoading, pantryBusy, pantryError, photoLoading, photoError, addFromText, removeItem, clearAll, pickPhoto, reloadPantry } = usePantry();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [inputText, setInputText] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    await reloadPantry();
    setRefreshing(false);
  };

  const submitText = () => {
    Haptics.selectionAsync();
    addFromText(inputText);
    setInputText('');
  };

  const handlePickPhoto = () => {
    Haptics.selectionAsync();
    pickPhoto();
  };

  const handleRemove = (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    removeItem(id);
  };

  const handleClearAll = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      'Clear your whole pantry?',
      `This removes all ${pantry.length} item${pantry.length === 1 ? '' : 's'}. You can always add them back later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear All', style: 'destructive', onPress: clearAll },
      ],
    );
  };

  return (
    <SafeAreaView style={common.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={common.wrap}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} colors={[colors.primary]} />
          }
        >

          <View style={common.header}>
            <View style={styles.headerRow}>
              <View style={styles.headerIcon}>
                <MaterialCommunityIcons name="fridge-outline" size={22} color={colors.carbs} />
              </View>
              <Text style={common.eyebrow}>SHELF</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <Text style={[common.h1, { flex: 1 }]}>What's in your kitchen?</Text>
              {!pantryLoading && pantry.length > 0 && (
                <View style={styles.countPill}>
                  <View style={styles.countPillDot} />
                  <Text style={styles.countPillText}>{pantry.length}</Text>
                  <Text style={styles.countPillLabel}>{pantry.length === 1 ? 'ITEM' : 'ITEMS'}</Text>
                </View>
              )}
            </View>
            <Text style={common.tagline}>Tell it what's in your fridge and pantry. It finds recipes that need the least extra shopping.</Text>
          </View>

          <Animated.View entering={FadeInUp.duration(320)}>
            <View style={common.card}>
              {pantry.length > 0 && !pantryLoading && (
                <SpringPressable onPress={handleClearAll} haptic={null} disabled={pantryBusy} style={styles.clearAllRow}>
                  <Text style={styles.clearAllText}>Clear all</Text>
                </SpringPressable>
              )}

              <View style={styles.addRow}>
                <TextInput
                  style={common.input}
                  placeholder="e.g. chicken thighs, rice, half an onion"
                  placeholderTextColor={colors.inkMuted}
                  value={inputText}
                  onChangeText={setInputText}
                  onSubmitEditing={submitText}
                  returnKeyType="done"
                  maxLength={120}
                  accessibilityLabel="Add pantry item"
                />
                <GradientPressable onPress={submitText} haptic={null} disabled={pantryBusy} style={styles.addBtn}>
                  <Text style={[styles.addBtnText, { color: colors.onGradient }]}>Add</Text>
                </GradientPressable>
              </View>

              <SpringPressable onPress={handlePickPhoto} haptic={null} disabled={photoLoading} style={[common.ghostButton, { marginTop: 12 }]}>
                {photoLoading
                  ? <ActivityIndicator color={colors.ink} />
                  : (
                    <>
                      <Feather name="camera" size={16} color={colors.ink} />
                      <Text style={common.ghostButtonText}>Snap a photo of your shelf</Text>
                    </>
                  )}
              </SpringPressable>

              {pantryLoading ? (
                <ActivityIndicator style={{ marginTop: 14 }} color={colors.primary} />
              ) : (
                <>
                  <View style={styles.tags}>
                    {pantry.map((item) => (
                      <View key={item.id} style={styles.tag}>
                        <View style={styles.tagDot} />
                        <Text style={styles.tagText}>{item.name}</Text>
                        <SpringPressable
                          onPress={() => handleRemove(item.id)}
                          haptic={null}
                          disabled={pantryBusy}
                          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                          style={styles.tagRemoveHit}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${item.name}`}
                        >
                          <Feather name="x" size={13} color={colors.inkMuted} />
                        </SpringPressable>
                      </View>
                    ))}
                  </View>
                  {pantry.length === 0 && <Text style={styles.emptyNote}>Nothing added yet — start typing above.</Text>}
                </>
              )}
              {!!pantryError && (
                <View style={common.errorBox}><Text style={common.errorText}>{pantryError}</Text></View>
              )}
              {!!photoError && (
                <View style={common.errorBox}><Text style={common.errorText}>{photoError}</Text></View>
              )}
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(colors) { return StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  headerIcon: {
    width: 30, height: 30, borderRadius: 10, borderCurve: 'continuous',
    backgroundColor: `${colors.carbs}22`, alignItems: 'center', justifyContent: 'center',
  },
  countPill: {
    flexDirection: 'row', alignItems: 'baseline', gap: 5,
    backgroundColor: colors.surfaceAlt, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12, marginTop: 4,
  },
  countPillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.protein, marginBottom: 1 },
  countPillText: { fontFamily: FONTS.displaySemiBold, fontSize: 15, color: colors.ink },
  countPillLabel: { fontFamily: FONTS.bodyBold, fontSize: 9, letterSpacing: 0.5, color: colors.inkMuted },

  clearAllRow: { alignSelf: 'flex-end', marginBottom: 10 },
  clearAllText: { fontFamily: FONTS.bodyBold, fontSize: 12.5, color: colors.destructive },

  addRow: { flexDirection: 'row', gap: 8 },
  addBtn: { paddingHorizontal: 20, minHeight: 48, justifyContent: 'center' },
  addBtnText: { fontFamily: FONTS.bodyBold, fontSize: 15 },

  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  tag: {
    flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: colors.surfaceAlt,
    borderRadius: 999, paddingVertical: 8, paddingHorizontal: 13,
  },
  tagDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  tagText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: colors.ink },
  tagRemoveHit: { minWidth: 20, minHeight: 20, alignItems: 'center', justifyContent: 'center' },
  emptyNote: { fontFamily: FONTS.bodyRegular, fontSize: 13, color: colors.inkMuted, marginTop: 14 },
}); }
