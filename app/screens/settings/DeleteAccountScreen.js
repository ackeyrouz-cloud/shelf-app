import React, { useState } from 'react';
import { SafeAreaView, ScrollView, View, Text, TextInput, ActivityIndicator, Platform } from 'react-native';
import { KeyboardAvoider } from '../../components/KeyboardAvoider';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import { FONTS } from '../../theme/fonts';
import { useTheme, useCommonStyles } from '../../context/ThemeContext';
import { SpringPressable } from '../../components/SpringPressable';
import { useAuth } from '../../context/AuthContext';
import { deleteAccount } from '../../lib/account';

const CONFIRM_PHRASE = 'DELETE';

// Deliberately more friction than a native two-button Alert: the delete
// action stays disabled until the exact phrase is typed, the same pattern
// GitHub uses for repo deletion — appropriate given this permanently
// destroys real data (profile, pantry, meal logs) with no undo.
export function DeleteAccountScreen({ navigation }) {
  const { signOut } = useAuth();
  const { colors } = useTheme();
  const common = useCommonStyles();
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const canDelete = confirmText.trim() === CONFIRM_PHRASE;

  const handleDelete = async () => {
    if (!canDelete || deleting) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setError('');
    setDeleting(true);
    try {
      await deleteAccount();
      await signOut();
      // No further navigation needed — signOut clears the session, and
      // RootNavigator's own gate switches to the Auth screen automatically.
    } catch (e) {
      setDeleting(false);
      setError(e.message || 'Something went wrong. Check your connection and try again.');
    }
  };

  return (
    <SafeAreaView style={common.safe}>
      <KeyboardAvoider behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={common.wrap} keyboardShouldPersistTaps="handled">
          <View style={[common.header, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <SpringPressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityLabel="Back">
              <Feather name="chevron-left" size={24} color={colors.ink} />
            </SpringPressable>
            <Text style={[common.h1, { marginTop: 0, fontSize: 26 }]}>Delete Account</Text>
          </View>

          <View style={[common.card, { marginTop: 20, borderColor: `${colors.destructive}40`, borderWidth: 1.5 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <Feather name="alert-triangle" size={20} color={colors.destructive} />
              <Text style={[common.filterTitle, { color: colors.destructive, marginBottom: 0 }]}>
                This cannot be undone
              </Text>
            </View>
            <Text style={common.tagline}>
              Deleting your account permanently removes your profile, pantry, and every logged meal. There is no way to
              recover this data afterward.
            </Text>
          </View>

          <View style={[common.card, { marginTop: 16 }]}>
            <Text style={common.filterTitle}>Type {CONFIRM_PHRASE} to confirm</Text>
            <TextInput
              style={common.input}
              placeholder={CONFIRM_PHRASE}
              placeholderTextColor={colors.inkMuted}
              value={confirmText}
              onChangeText={setConfirmText}
              autoCapitalize="characters"
              autoCorrect={false}
              accessibilityLabel={`Type ${CONFIRM_PHRASE} to confirm account deletion`}
            />
          </View>

          <SpringPressable
            onPress={handleDelete}
            haptic={null}
            disabled={!canDelete || deleting}
            style={{
              marginTop: 24,
              borderRadius: 999,
              minHeight: 52,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.destructive,
              opacity: canDelete && !deleting ? 1 : 0.4,
            }}
          >
            <Text style={{ fontFamily: FONTS.displayExtraBold, fontSize: 16, color: colors.onDestructive }}>
              {deleting ? 'Deleting…' : 'Permanently Delete My Account'}
            </Text>
          </SpringPressable>

          {deleting && <ActivityIndicator style={{ marginTop: 16 }} color={colors.destructive} />}
          {!!error && (
            <View style={common.errorBox}>
              <Text style={common.errorText}>{error}</Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
