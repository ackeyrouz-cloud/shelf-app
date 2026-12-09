import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  Switch,
  StyleSheet,
  Linking,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { SPACE } from '../../theme/layout';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useProfile } from '../../context/ProfileContext';
import { supabase } from '../../lib/supabase';
import { ChipRow } from '../../components/ChipRow';
import { FilterBlock } from '../../components/FilterBlock';
import { SpringPressable } from '../../components/SpringPressable';
import { WellbeingNote } from '../../components/WellbeingNote';
import { devHandle } from '../../navigation/devLinking';
import { getNotificationPermissionStatus, requestNotificationPermission, syncSundayRecap } from '../../lib/notifications';

const UNIT_SYSTEM_OPTIONS = [
  { v: 'metric', label: 'Metric' },
  { v: 'imperial', label: 'Imperial' },
];

function SettingsRow({ colors, styles, icon, iconColor, label, sublabel, onPress, destructive = false }) {
  const resolvedIconColor = iconColor || colors.primary;
  return (
    <SpringPressable onPress={onPress} style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: `${destructive ? colors.destructive : resolvedIconColor}22` }]}>
        <Feather name={icon} size={18} color={destructive ? colors.destructive : resolvedIconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, destructive && { color: colors.destructive }]}>{label}</Text>
        {!!sublabel && <Text style={styles.rowSublabel}>{sublabel}</Text>}
      </View>
      <Feather name="chevron-right" size={18} color={colors.inkMuted} />
    </SpringPressable>
  );
}

export function SettingsScreen({ navigation }) {
  const { signOut, userId } = useAuth();
  const { profile, setProfile } = useProfile();
  const { colors, isDark, toggleMode } = useTheme();
  const common = useCommonStyles();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const unitSystem = profile?.unit_system ?? 'metric';
  const [notifPermission, setNotifPermission] = useState(null); // 'granted' | 'denied' | 'undetermined' | null (loading)
  const [notifBusy, setNotifBusy] = useState(false);

  // Dev builds only: scroll for screenshots (Settings › About is below the fold).
  const scrollRef = useRef(null);
  useEffect(() => {
    if (!devHandle) return undefined;
    devHandle.preview.scrollSettings = (y) =>
      y == null ? scrollRef.current?.scrollToEnd({ animated: false }) : scrollRef.current?.scrollTo({ y, animated: false });
    return () => {
      delete devHandle.preview.scrollSettings;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getNotificationPermissionStatus().then((status) => {
      if (!cancelled) setNotifPermission(status);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleTheme = () => {
    Haptics.selectionAsync();
    toggleMode();
  };

  const handleUnitSystemChange = async (next) => {
    if (next === unitSystem) return;
    setProfile({ ...profile, unit_system: next }); // optimistic — Settings is a low-stakes write, no loading gate needed
    const { error } = await supabase.from('profiles').update({ unit_system: next }).eq('id', userId);
    if (error) {
      setProfile({ ...profile, unit_system: unitSystem }); // revert on failure
    }
  };

  // Rewards preferences: optimistic, rolled back (and said so) if the save fails.
  const saveRewardsPref = async (field, next) => {
    Haptics.selectionAsync();
    const previous = profile?.[field];
    setProfile({ ...profile, [field]: next });
    const { error } = await supabase
      .from('profiles')
      .update({ [field]: next })
      .eq('id', userId);
    if (error) {
      setProfile({ ...profile, [field]: previous });
      Alert.alert("Couldn't save that", 'Check your connection and try again.');
      return;
    }
    syncSundayRecap({ ...profile, [field]: next }); // the Sunday note follows these
  };
  const hideRewards = !!profile?.hide_rewards;
  const recapOn = profile?.recap_enabled !== false;

  const saveNotificationsPref = async (next) => {
    const previous = !!profile?.notifications_enabled;
    setProfile({ ...profile, notifications_enabled: next });
    const { error } = await supabase.from('profiles').update({ notifications_enabled: next }).eq('id', userId);
    if (error) {
      setProfile({ ...profile, notifications_enabled: previous });
      Alert.alert("Couldn't save that", 'Check your connection and try again.');
      return;
    }
    syncSundayRecap({ ...profile, notifications_enabled: next });
  };

  // Notifications preference on: if OS permission isn't granted yet, ask for
  // it first — a saved "on" preference the OS is silently blocking would be
  // misleading. Denied-at-OS-level is reflected via notifPermission, not
  // treated as an error. Off: only clears our own DB flag — there's no API
  // to programmatically revoke OS permission, same as any other app.
  const handleToggleNotifications = async (next) => {
    Haptics.selectionAsync();
    setNotifBusy(true);
    if (next) {
      let status = notifPermission;
      if (status !== 'granted') {
        status = await requestNotificationPermission();
        setNotifPermission(status);
      }
      if (status === 'granted') {
        await saveNotificationsPref(true);
      }
    } else {
      await saveNotificationsPref(false);
    }
    setNotifBusy(false);
  };

  const notificationsOn = !!profile?.notifications_enabled && notifPermission === 'granted';

  return (
    <SafeAreaView style={common.safe}>
      <ScrollView ref={scrollRef} contentContainerStyle={common.wrap}>
        <View style={[common.header, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <SpringPressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityLabel="Back">
            <Feather name="chevron-left" size={24} color={colors.ink} />
          </SpringPressable>
          <Text style={[common.h1, { marginTop: 0 }]}>Settings</Text>
        </View>

        <Text style={common.filterTitle}>Preferences</Text>
        <View style={[common.card, { paddingVertical: 4, marginBottom: 24 }]}>
          <View style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: `${colors.premium}22` }]}>
              <Feather name={isDark ? 'moon' : 'sun'} size={18} color={colors.premium} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Dark Mode</Text>
              <Text style={styles.rowSublabel}>{isDark ? 'On' : 'Off'}</Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={handleToggleTheme}
              trackColor={{ false: colors.hairline, true: colors.premium }}
              thumbColor={colors.surface}
              accessibilityLabel="Toggle dark mode"
            />
          </View>

          <View style={[styles.row, { alignItems: 'flex-start', paddingTop: 14 }]}>
            <View style={[styles.rowIcon, { backgroundColor: `${colors.carbs}22` }]}>
              <Feather name="sliders" size={18} color={colors.accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <FilterBlock title="Units">
                <ChipRow options={UNIT_SYSTEM_OPTIONS} value={unitSystem} onChange={handleUnitSystemChange} />
              </FilterBlock>
              <Text style={[styles.rowSublabel, { marginTop: 8 }]}>
                {unitSystem === 'imperial' ? 'lb · in · fl oz' : 'kg · cm · ml'}
              </Text>
            </View>
          </View>

          <View style={[styles.row, { paddingTop: 14 }]}>
            <View style={[styles.rowIcon, { backgroundColor: `${colors.water}22` }]}>
              <Feather name="bell" size={18} color={colors.water} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Notifications</Text>
              <Text style={styles.rowSublabel}>
                {notifPermission === 'denied' && !notificationsOn
                  ? 'Blocked — enable in device Settings'
                  : notificationsOn
                    ? 'On'
                    : 'Off'}
              </Text>
            </View>
            {notifPermission === null ? (
              <ActivityIndicator color={colors.water} />
            ) : notifPermission === 'denied' && !notificationsOn ? (
              <SpringPressable onPress={() => Linking.openSettings()} hitSlop={10}>
                <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 12.5, color: colors.ink }}>Open Settings</Text>
              </SpringPressable>
            ) : (
              <Switch
                value={notificationsOn}
                onValueChange={handleToggleNotifications}
                disabled={notifBusy}
                trackColor={{ false: colors.hairline, true: colors.water }}
                thumbColor={colors.surface}
                accessibilityLabel="Toggle notifications"
              />
            )}
          </View>
        </View>

        <Text style={common.filterTitle}>Rewards</Text>
        <View style={[common.card, { paddingVertical: 4 }]}>
          <View style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: colors.chip }]}>
              <Feather name="eye-off" size={18} color={colors.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Hide streaks and rewards</Text>
              <Text style={styles.rowSublabel}>Logging works the same. Nothing is deleted.</Text>
            </View>
            <Switch
              value={hideRewards}
              onValueChange={(next) => saveRewardsPref('hide_rewards', next)}
              trackColor={{ false: colors.hairline, true: colors.solid }}
              thumbColor={colors.surface}
              accessibilityLabel="Hide streaks and rewards"
            />
          </View>
          <View style={styles.row}>
            <View style={[styles.rowIcon, { backgroundColor: colors.chip }]}>
              <Feather name="calendar" size={18} color={colors.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Sunday recap</Text>
              <Text style={styles.rowSublabel}>
                {hideRewards
                  ? 'Hidden with rewards'
                  : notificationsOn
                    ? 'In the app, with one note on Sunday evenings'
                    : 'A look back at your week, in the app'}
              </Text>
            </View>
            <Switch
              value={recapOn && !hideRewards}
              disabled={hideRewards}
              onValueChange={(next) => saveRewardsPref('recap_enabled', next)}
              trackColor={{ false: colors.hairline, true: colors.solid }}
              thumbColor={colors.surface}
              accessibilityLabel="Sunday recap"
            />
          </View>
        </View>

        <Text style={common.filterTitle}>Account</Text>
        <View style={[common.card, { paddingVertical: 4 }]}>
          <SettingsRow
            colors={colors}
            styles={styles}
            icon="target"
            label="Recalculate Targets"
            sublabel="Update your stats and daily goals"
            onPress={() => navigation.navigate('EditTargets')}
          />
          <SettingsRow
            colors={colors}
            styles={styles}
            icon="coffee"
            iconColor={colors.ink}
            label="Diet and allergies"
            sublabel="Recipes follow these everywhere"
            onPress={() => navigation.navigate('EditTargets', { screen: 'Diet' })}
          />
          <SettingsRow
            colors={colors}
            styles={styles}
            icon="lock"
            iconColor={colors.accentText}
            label="Change Password"
            onPress={() => navigation.navigate('ChangePassword')}
          />
        </View>

        <View style={{ marginTop: 24 }}>
          <Text style={common.filterTitle}>About</Text>
          <View style={[common.card, { paddingVertical: 4 }]}>
            <SettingsRow
              colors={colors}
              styles={styles}
              icon="shield"
              iconColor={colors.success}
              label="Privacy & Data"
              sublabel="What we collect and how deletion works"
              onPress={() => navigation.navigate('PrivacyInfo')}
            />
            <SettingsRow
              colors={colors}
              styles={styles}
              icon="book-open"
              iconColor={colors.ink}
              label="How Shelf calculates"
              sublabel="The research behind your targets"
              onPress={() => navigation.navigate('HowShelfCalculates')}
            />
            <View style={{ paddingVertical: SPACE.m }}>
              <WellbeingNote />
            </View>
          </View>
        </View>

        <View style={{ marginTop: 24 }}>
          <View style={[common.card, { paddingVertical: 4 }]}>
            <SettingsRow colors={colors} styles={styles} icon="log-out" label="Sign Out" onPress={() => signOut()} />
          </View>
        </View>

        <View style={{ marginTop: 24 }}>
          <Text style={common.filterTitle}>Danger Zone</Text>
          <View style={[common.card, { paddingVertical: 4 }]}>
            <SettingsRow
              colors={colors}
              styles={styles}
              icon="trash-2"
              label="Delete Account"
              sublabel="Permanently delete your account and all data"
              destructive
              onPress={() => navigation.navigate('DeleteAccount')}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      borderCurve: 'continuous',
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowLabel: { fontFamily: FONTS.bodyBold, fontSize: 15, color: colors.ink },
    rowSublabel: { fontFamily: FONTS.bodyRegular, fontSize: 12, color: colors.inkMuted, marginTop: 2 },
  });
}
