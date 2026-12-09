import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { JarShelf } from '../../components/shelf/JarShelf';
import { getKitchenDayCounts } from '../../lib/kitchenDays';
import { jarsFrom, kitchenDayTotal, nextUnlock, unlockedItems } from '../../lib/shelf';
import { localDateString } from '../../lib/mealLogs';
import { useProfile } from '../../context/ProfileContext';
import { devHandle } from '../../navigation/devLinking';
import { countByDay } from '../../lib/shelf';
import {
  ScrollView,
  View,
  Text,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Alert,
  RefreshControl,
} from 'react-native';
import { KeyboardAvoider } from '../../components/KeyboardAvoider';
import { SafeAreaView } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import { Icon } from '../../components/Icon';
import Animated, { FadeInUp } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { TYPE } from '../../theme/layout';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { usePantry } from '../../context/PantryContext';
import { GradientPressable } from '../../components/GradientPressable';
import { SpringPressable } from '../../components/SpringPressable';
import { PantryTag } from '../../components/PantryTag';
import { Skeleton } from '../../components/Skeleton';

// A first-run nudge, not a "real" suggestion engine — just a few things
// almost every kitchen has, so a brand-new, empty pantry has something
// to tap instead of staring at a blank input. Each one calls the exact
// same addFromText() the main input already uses.
const STARTER_SUGGESTIONS = ['eggs', 'milk', 'rice', 'olive oil', 'onion'];

export function ShelfScreen() {
  // The jar shelf: derived from meal logs, refreshed whenever the tab shows
  // (cached until a meal log changes, so usually free).
  const { profile } = useProfile();
  const hideRewards = !!profile?.hide_rewards;
  const [shelf, setShelf] = useState(null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      getKitchenDayCounts().then(({ counts, error }) => {
        if (!live || error) return; // Keep what's shown rather than a wrong shelf.
        setShelf({ jars: jarsFrom(counts), total: kitchenDayTotal(counts) });
      });
      return () => {
        live = false;
      };
    }, []),
  );
  // Dev builds only: a sample shelf for screenshots (on screen only, no writes).
  useEffect(() => {
    if (!devHandle) return undefined;
    devHandle.preview.shelf = (dates) => {
      const counts = countByDay(dates);
      setShelf({ jars: jarsFrom(counts), total: kitchenDayTotal(counts) });
    };
    return () => {
      delete devHandle.preview.shelf;
    };
  }, []);
  const {
    pantry,
    pantryLoading,
    pantryBusy,
    pantryError,
    photoLoading,
    photoError,
    lastAddedIds,
    addFromText,
    removeItem,
    clearAll,
    pickPhoto,
    reloadPantry,
  } = usePantry();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [inputText, setInputText] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRefresh = async () => {
    setRefreshing(true);
    await reloadPantry();
    setRefreshing(false);
    setRefreshKey((k) => k + 1);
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

  // No haptic fired here — PantryTag's own gesture (swipe-flick or the ×)
  // already fires one on removal, whichever path got used.
  const handleRemove = (id) => removeItem(id);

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
    <SafeAreaView style={common.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoider behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={common.tabScreenWrap}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          <View style={common.header}>
            <View style={styles.headerRow}>
              <View style={styles.headerIcon}>
                <Icon name="fridge" size={22} color={colors.accentText} />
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
            <Text style={common.tagline}>
              Tell it what's in your fridge and pantry. It finds recipes that need the least extra shopping.
            </Text>
          </View>

          {!hideRewards && shelf && (
            <JarShelf
              jars={shelf.jars}
              total={shelf.total}
              unlocked={unlockedItems(shelf.total)}
              next={nextUnlock(shelf.total)}
              today={localDateString()}
            />
          )}

          <Animated.View key={refreshKey} entering={FadeInUp.duration(320)}>
            <View style={common.card}>
              {pantry.length > 0 && !pantryLoading && (
                <SpringPressable
                  onPress={handleClearAll}
                  haptic={null}
                  disabled={pantryBusy}
                  style={styles.clearAllRow}
                >
                  <Text style={styles.clearAllText}>Clear all</Text>
                </SpringPressable>
              )}

              <View style={styles.addRow}>
                <TextInput
                  style={common.input}
                  placeholder="e.g. chicken, rice, onion"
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

              <SpringPressable
                onPress={handlePickPhoto}
                haptic={null}
                disabled={photoLoading}
                style={[common.ghostButton, { marginTop: 12 }]}
              >
                {photoLoading ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <>
                    <Feather name="camera" size={16} color={colors.ink} />
                    <Text style={common.ghostButtonText}>Snap a photo of your shelf</Text>
                  </>
                )}
              </SpringPressable>

              {pantryLoading ? (
                <View style={styles.tags}>
                  {[72, 96, 64, 108, 80].map((w, i) => (
                    <Skeleton key={i} width={w} height={32} radius={999} />
                  ))}
                </View>
              ) : (
                <>
                  <View style={styles.tags}>
                    {pantry.map((item) => {
                      // Staggered by this item's own position within the
                      // most recent add batch — not its position in the
                      // whole pantry list, so appending one item to an
                      // already-long shelf never waits on a long-stale
                      // delay. -1 (not in the batch) means an item already
                      // on screen at load — it just appears, no drop.
                      const batchIndex = lastAddedIds.indexOf(item.id);
                      return (
                        <PantryTag
                          key={item.id}
                          name={item.name}
                          disabled={pantryBusy}
                          onRemove={() => handleRemove(item.id)}
                          drop={batchIndex >= 0}
                          dropDelay={batchIndex >= 0 ? batchIndex * 70 : 0}
                        />
                      );
                    })}
                  </View>
                  {pantry.length > 0 && (
                    <Text style={styles.swipeHint}>Flick an item away to remove it, or tap its ×.</Text>
                  )}
                  {pantry.length === 0 && (
                    <Animated.View entering={FadeInUp.duration(360)} style={styles.emptyPanel}>
                      <Feather name="shopping-bag" size={22} color={colors.inkMuted} />
                      <Text style={styles.emptyTitle}>Your shelf is empty</Text>
                      <Text style={styles.emptyNote}>Start typing above, snap a photo, or try one of these:</Text>
                      <View style={styles.suggestRow}>
                        {STARTER_SUGGESTIONS.map((name, i) => (
                          <Animated.View key={name} entering={FadeInUp.delay(80 + i * 60).duration(300)}>
                            <SpringPressable
                              onPress={() => addFromText(name)}
                              disabled={pantryBusy}
                              style={styles.suggestChip}
                              accessibilityLabel={`Add ${name}`}
                            >
                              <Feather name="plus" size={12} color={colors.ink} />
                              <Text style={styles.suggestChipText}>{name}</Text>
                            </SpringPressable>
                          </Animated.View>
                        ))}
                      </View>
                    </Animated.View>
                  )}
                </>
              )}
              {!!pantryError && (
                <View style={common.errorBox}>
                  <Text style={common.errorText}>{pantryError}</Text>
                </View>
              )}
              {!!photoError && (
                <View style={common.errorBox}>
                  <Text style={common.errorText}>{photoError}</Text>
                </View>
              )}
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
    headerIcon: {
      width: 30,
      height: 30,
      borderRadius: 10,
      borderCurve: 'continuous',
      backgroundColor: `${colors.primary}22`,
      alignItems: 'center',
      justifyContent: 'center',
    },
    countPill: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 5,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 999,
      paddingVertical: 6,
      paddingHorizontal: 12,
      marginTop: 4,
    },
    countPillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginBottom: 1 },
    countPillText: { fontFamily: FONTS.displaySemiBold, fontSize: 15, color: colors.ink },
    countPillLabel: { fontFamily: FONTS.bodyBold, fontSize: 9, letterSpacing: 0.5, color: colors.inkMuted },

    clearAllRow: { alignSelf: 'flex-end', marginBottom: 10 },
    // Neutral on purpose: the destructive color belongs to the confirmation.
    clearAllText: { fontFamily: FONTS.bodyBold, fontSize: TYPE.small, color: colors.inkSecondary },

    addRow: { flexDirection: 'row', gap: 8 },
    addBtn: { paddingHorizontal: 20, minHeight: 48, justifyContent: 'center' },
    addBtnText: { fontFamily: FONTS.bodyBold, fontSize: 15 },

    tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
    swipeHint: {
      fontFamily: FONTS.bodyRegular,
      fontSize: 11.5,
      color: colors.inkMuted,
      marginTop: 10,
      textAlign: 'center',
    },
    emptyNote: {
      fontFamily: FONTS.bodyRegular,
      fontSize: 13,
      color: colors.inkMuted,
      marginTop: 6,
      lineHeight: 19,
      textAlign: 'center',
    },
    emptyPanel: {
      alignItems: 'center',
      gap: 8,
      backgroundColor: colors.surfaceSoft,
      borderRadius: 18,
      borderCurve: 'continuous',
      borderWidth: 1,
      borderColor: colors.hairline,
      paddingVertical: 28,
      paddingHorizontal: 20,
      marginTop: 16,
    },
    emptyTitle: { fontFamily: FONTS.displayExtraBold, fontSize: 17, color: colors.ink, letterSpacing: -0.3 },
    suggestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 6 },
    suggestChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.bg,
      borderWidth: 1.5,
      borderColor: colors.hairline,
      borderRadius: 999,
      paddingVertical: 8,
      paddingHorizontal: 13,
    },
    suggestChipText: { fontFamily: FONTS.bodyBold, fontSize: 12.5, color: colors.ink },
  });
}
