import React, { useCallback, useMemo, useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { usePantry } from '../../context/PantryContext';
import { SpringPressable } from '../../components/SpringPressable';
import { Skeleton } from '../../components/Skeleton';
import { parseLocalDate } from '../../lib/mealLogs';
import { getMealPlansForWeek } from '../../lib/mealPlans';
import { getShoppingListForWeek, generateShoppingList, toggleShoppingListItem } from '../../lib/shoppingList';

export function ShoppingListScreen({ navigation, route }) {
  const { weekStartDate } = route.params;
  const { userId } = useAuth();
  const { pantry } = usePantry();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [hasGeneratedBefore, setHasGeneratedBefore] = useState(true);

  const fetchList = useCallback(async () => {
    setLoading(true);
    const { data } = await getShoppingListForWeek(weekStartDate);
    setItems(data);
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStartDate]);

  useFocusEffect(
    useCallback(() => {
      fetchList();
    }, [fetchList]),
  );

  const handleGenerate = async () => {
    Haptics.selectionAsync();
    setGenerating(true);
    setError('');
    const { data: plans, error: plansError } = await getMealPlansForWeek(parseLocalDate(weekStartDate));
    if (plansError) {
      setGenerating(false);
      setError("Couldn't load your meal plan. Check your connection and try again.");
      return;
    }
    const {
      data,
      error: genError,
      empty,
    } = await generateShoppingList({
      userId,
      weekStartDate,
      plans,
      pantry: pantry.map((p) => p.name),
    });
    setGenerating(false);
    if (genError) {
      setError(
        genError === 'timeout'
          ? 'This is taking longer than expected — try again.'
          : genError === 'overloaded'
            ? 'The list builder is briefly overloaded — try again in a moment.'
            : "Couldn't generate a shopping list. Try again.",
      );
      return;
    }
    if (empty) {
      setHasGeneratedBefore(false);
      setItems([]);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setHasGeneratedBefore(true);
    setItems(data);
  };

  const handleToggle = async (item) => {
    Haptics.selectionAsync();
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)));
    const { error: toggleError } = await toggleShoppingListItem(item.id, !item.checked);
    if (toggleError) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, checked: item.checked } : i)));
      setError("Couldn't save that check — check your connection and try again.");
    }
  };

  const uncheckedCount = items.filter((i) => !i.checked).length;

  return (
    <SafeAreaView style={common.safe}>
      <ScrollView contentContainerStyle={common.wrap}>
        <View style={[common.header, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <SpringPressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityLabel="Back">
            <Feather name="chevron-left" size={24} color={colors.ink} />
          </SpringPressable>
          <View style={{ flex: 1 }}>
            <Text style={common.eyebrow}>SHOPPING LIST</Text>
            <Text style={[common.h1, { marginTop: 0 }]}>This week</Text>
          </View>
        </View>

        <SpringPressable
          haptic={null}
          onPress={handleGenerate}
          disabled={generating}
          style={[styles.generateBtn, generating && { opacity: 0.6 }]}
        >
          {generating ? (
            <ActivityIndicator color={colors.onFill} />
          ) : (
            <>
              <Feather name="refresh-cw" size={16} color={colors.onFill} />
              <Text style={styles.generateBtnText}>{items.length ? 'Refresh list' : 'Generate list'}</Text>
            </>
          )}
        </SpringPressable>
        {items.length > 0 && (
          <Text style={[common.tagline, { textAlign: 'center', marginTop: 8 }]}>
            Regenerating may reset some checked items.
          </Text>
        )}

        {!!error && (
          <View style={common.errorBox}>
            <Text style={common.errorText}>{error}</Text>
          </View>
        )}

        {loading ? (
          <View style={[common.card, { marginTop: 20, paddingVertical: 4 }]}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={styles.itemRow}>
                <Skeleton width={22} height={22} radius={7} />
                <Skeleton width={`${50 + (i % 3) * 15}%`} height={13} />
              </View>
            ))}
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyPanel}>
            <Feather name="shopping-bag" size={22} color={colors.inkMuted} />
            <Text style={styles.emptyTitle}>No list yet</Text>
            <Text style={[common.tagline, { textAlign: 'center', marginTop: 0 }]}>
              {hasGeneratedBefore
                ? "Generate one from this week's planned recipes."
                : "This week doesn't have any generated recipes planned yet — assign some from Plan my week, then come back to build a list."}
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: 20 }}>
            <Text style={common.filterTitle}>
              {uncheckedCount} of {items.length} left
            </Text>
            <View style={[common.card, { marginTop: 8, paddingVertical: 4 }]}>
              {items.map((item) => (
                <SpringPressable
                  key={item.id}
                  haptic={null}
                  onPress={() => handleToggle(item)}
                  style={styles.itemRow}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: item.checked }}
                  accessibilityLabel={item.item_name}
                >
                  <View style={[styles.checkbox, item.checked && styles.checkboxActive]}>
                    {!!item.checked && <Feather name="check" size={13} color={colors.onFill} />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.itemName, item.checked && styles.itemNameChecked]}>{item.item_name}</Text>
                    {!!item.item_note && <Text style={styles.itemNote}>{item.item_note}</Text>}
                  </View>
                </SpringPressable>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    generateBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: colors.success,
      borderRadius: 999,
      borderCurve: 'continuous',
      minHeight: 48,
    },
    generateBtnText: { fontFamily: FONTS.bodyBold, fontSize: 14, color: colors.onFill },

    itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6 },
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
      marginTop: 20,
    },
    emptyTitle: { fontFamily: FONTS.displayExtraBold, fontSize: 17, color: colors.ink, letterSpacing: -0.3 },
    checkbox: {
      width: 22,
      height: 22,
      borderWidth: 1.5,
      borderColor: colors.hairline,
      borderRadius: 7,
      borderCurve: 'continuous',
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxActive: { backgroundColor: colors.success, borderColor: colors.success },
    itemName: { fontFamily: FONTS.bodySemiBold, fontSize: 14.5, color: colors.ink },
    itemNameChecked: { color: colors.inkMuted, textDecorationLine: 'line-through' },
    itemNote: { fontFamily: FONTS.bodyRegular, fontSize: 11.5, color: colors.inkMuted, marginTop: 1 },
  });
}
